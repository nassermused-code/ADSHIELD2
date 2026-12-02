-- =========================================================
-- Green Travel — customer service center, ticket servicing, CRM profiles,
-- staff shifts, multi-currency and the customer app
-- =========================================================

-- ---------- Customer profiles (CRM) ----------
create table if not exists public.customer_profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null default '',
  phone text not null default '',
  name text not null default '',
  birthdate date,
  nationality text not null default '',
  passport_no text not null default '',
  passport_expiry date,
  preferences jsonb not null default '{}'::jsonb,   -- seat, meal, airlines, notes
  loyalty jsonb not null default '[]'::jsonb,       -- [{airline, number, tier}]
  family jsonb not null default '[]'::jsonb,        -- [{name, relation, birthdate, passport_no, passport_expiry}]
  tags text[] not null default '{}',
  lang text not null default '',
  notes text not null default '',                   -- internal, never shown to the customer
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists customer_profiles_email on public.customer_profiles (lower(email)) where email <> '';
create index if not exists customer_profiles_phone on public.customer_profiles (regexp_replace(phone, '\D', '', 'g')) where phone <> '';
alter table public.customer_profiles enable row level security;
create policy cp_read on public.customer_profiles for select using (public.has_perm('customers') or public.has_perm('support'));
create policy cp_ins on public.customer_profiles for insert with check (public.has_perm('customers') or public.has_perm('support'));
create policy cp_upd on public.customer_profiles for update using (public.has_perm('customers') or public.has_perm('support')) with check (public.is_staff());
create policy cp_del on public.customer_profiles for delete using (public.is_owner());

-- ---------- Support cases (one inbox for every channel) ----------
create sequence if not exists public.case_seq start 1001;
create table if not exists public.support_cases (
  id text primary key default ('CS-' || nextval('public.case_seq')),
  channel text not null default 'phone' check (channel in ('chat','whatsapp','email','phone','sms','app','walkin')),
  subject text not null default '',
  status text not null default 'open' check (status in ('open','pending','resolved','closed')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  assigned_to uuid references public.profiles(id) on delete set null,
  customer_name text not null default '',
  customer_phone text not null default '',
  customer_email text not null default '',
  booking_id text references public.bookings(id) on delete set null,
  lang text not null default '',
  token uuid not null default gen_random_uuid(),     -- secret for the website chat
  ai_on boolean not null default true,               -- the AI assistant may answer this case
  escalated boolean not null default false,          -- the AI asked for a person
  sla_due timestamptz,
  first_response_at timestamptz,
  resolved_at timestamptz,
  last_message_at timestamptz not null default now(),
  unread int not null default 0,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_cases_status on public.support_cases (status, last_message_at desc);
create index if not exists support_cases_phone on public.support_cases (customer_phone);
alter table public.support_cases enable row level security;
create policy sc_read on public.support_cases for select using (public.has_perm('support') or (assigned_to = (select auth.uid()) and public.is_staff()));
create policy sc_ins on public.support_cases for insert with check (public.has_perm('support'));
create policy sc_upd on public.support_cases for update using (public.has_perm('support') or (assigned_to = (select auth.uid()) and public.is_staff())) with check (public.is_staff());
create policy sc_del on public.support_cases for delete using (public.is_owner());

create table if not exists public.case_messages (
  id uuid primary key default gen_random_uuid(),
  case_id text not null references public.support_cases(id) on delete cascade,
  dir text not null check (dir in ('in','out','note','ai','system')),
  author uuid,
  author_name text not null default '',
  body text not null default '' check (length(body) <= 8000),
  channel text not null default '',
  status text not null default 'sent' check (status in ('sent','failed','queued','received')),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists case_messages_case on public.case_messages (case_id, created_at);
alter table public.case_messages enable row level security;
create policy cm_read on public.case_messages for select using (exists (select 1 from public.support_cases c where c.id = case_id));
-- Staff write internal notes directly; replies to customers go through the "support" function (it sends them)
create policy cm_ins on public.case_messages for insert with check (dir = 'note' and author = (select auth.uid()) and public.is_staff() and exists (select 1 from public.support_cases c where c.id = case_id));
create policy cm_del on public.case_messages for delete using (public.is_owner());

-- Response deadline by priority, and case bookkeeping on every message
create or replace function public.case_sla() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.priority <> old.priority then
    new.sla_due := coalesce(case when tg_op = 'UPDATE' then null else new.sla_due end,
      new.created_at + case new.priority when 'urgent' then interval '1 hour' when 'high' then interval '4 hours' when 'low' then interval '72 hours' else interval '24 hours' end);
  end if;
  if tg_op = 'UPDATE' then
    if new.status in ('resolved','closed') and old.status not in ('resolved','closed') then new.resolved_at := now(); end if;
    if new.status in ('open','pending') then new.resolved_at := null; end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists case_sla on public.support_cases;
create trigger case_sla before insert or update on public.support_cases for each row execute function public.case_sla();

create or replace function public.case_message_after() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.support_cases c set
    last_message_at = new.created_at,
    first_response_at = case when new.dir in ('out','ai') and c.first_response_at is null then new.created_at else c.first_response_at end,
    unread = case when new.dir = 'in' then c.unread + 1 when new.dir = 'out' then 0 else c.unread end,
    status = case when new.dir = 'in' and c.status in ('resolved','closed','pending') then 'open' else c.status end
  where c.id = new.case_id;
  return new;
end $$;
drop trigger if exists case_message_after on public.case_messages;
create trigger case_message_after after insert on public.case_messages for each row execute function public.case_message_after();

-- ---------- Ticket servicing: void, refund, exchange, reissue, cancel, name change ----------
create sequence if not exists public.sr_seq start 1001;
create table if not exists public.service_requests (
  id text primary key default ('SR-' || nextval('public.sr_seq')),
  booking_id text not null references public.bookings(id) on delete cascade,
  case_id text references public.support_cases(id) on delete set null,
  kind text not null check (kind in ('void','refund','exchange','reissue','cancel','name_change','other')),
  status text not null default 'requested' check (status in ('requested','quoted','approved','rejected','done','cancelled')),
  via text not null default 'office' check (via in ('office','customer','ai')),
  reason text not null default '',
  old_fare numeric(12,2) not null default 0,
  new_fare numeric(12,2) not null default 0,
  fare_diff numeric(12,2) generated always as (new_fare - old_fare) stored,
  penalty numeric(12,2) not null default 0 check (penalty >= 0),
  fee numeric(12,2) not null default 0 check (fee >= 0),
  refund_amount numeric(12,2) not null default 0 check (refund_amount >= 0),
  refund_method text not null default 'card' check (refund_method in ('card','cash','bank','zelle','check')),
  new_tickets text[] not null default '{}',
  new_segments jsonb,
  new_depart date,
  new_ret date,
  new_travelers text[],
  approved_by uuid, approved_at timestamptz,
  done_by uuid, done_at timestamptz,
  history jsonb not null default '[]'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists service_requests_booking on public.service_requests (booking_id);
alter table public.service_requests enable row level security;
create policy sr_read on public.service_requests for select using ((public.has_perm('servicing') or public.has_perm('support') or public.is_owner()) and exists (select 1 from public.bookings b where b.id = booking_id));
create policy sr_ins on public.service_requests for insert with check (public.has_perm('servicing') and exists (select 1 from public.bookings b where b.id = booking_id));
create policy sr_upd on public.service_requests for update using (public.has_perm('servicing')) with check (public.is_staff());
create policy sr_del on public.service_requests for delete using (public.is_owner());

-- Approvals and completion follow the rules; every change is written to the history
create or replace function public.service_guard() returns trigger language plpgsql security definer set search_path = '' as $$
declare who text := coalesce((select name from public.profiles where id = auth.uid()), case when auth.uid() is null then 'system' else '' end);
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.created_by := auth.uid(); new.status := 'requested'; new.approved_by := null; new.approved_at := null; new.done_by := null; new.done_at := null; end if;
    new.history := jsonb_build_array(jsonb_build_object('at', now(), 'by', who, 'status', new.status, 'note', left(new.reason, 300)));
    return new;
  end if;
  if new.booking_id <> old.booking_id or new.kind <> old.kind or new.created_by is distinct from old.created_by then
    raise exception 'The booking and type of a service request cannot change';
  end if;
  if auth.uid() is not null and new.status <> old.status then
    if new.status in ('approved','rejected') and not public.has_perm('servicing_approve') then raise exception 'Only an approver can approve or reject'; end if;
    if new.status = 'done' and coalesce(current_setting('gt.svc_complete', true), '') <> new.id then raise exception 'Use service_complete() to complete a request'; end if;
    if old.status in ('done','rejected','cancelled') then raise exception 'This request is closed'; end if;
  end if;
  -- Money cannot change once approved (except by the approver)
  if auth.uid() is not null and old.status = 'approved' and not public.has_perm('servicing_approve')
     and (new.new_fare <> old.new_fare or new.old_fare <> old.old_fare or new.penalty <> old.penalty or new.fee <> old.fee or new.refund_amount <> old.refund_amount) then
    raise exception 'The amounts were approved; ask an approver to change them';
  end if;
  if new.status = 'approved' and old.status <> 'approved' then new.approved_by := auth.uid(); new.approved_at := now(); end if;
  if new.status <> old.status then
    new.history := old.history || jsonb_build_array(jsonb_build_object('at', now(), 'by', who, 'status', new.status));
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists service_guard on public.service_requests;
create trigger service_guard before insert or update on public.service_requests for each row execute function public.service_guard();

-- Complete an approved request: applies it to the booking (and records the refund)
create or replace function public.service_complete(p_id text, p_tickets text[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests; b public.bookings; uid uuid := auth.uid();
begin
  select * into r from public.service_requests where id = p_id for update;
  if r.id is null then raise exception 'Request not found'; end if;
  if not public.has_perm('servicing') then raise exception 'No permission'; end if;
  if r.status <> 'approved' then raise exception 'The request must be approved first'; end if;
  select * into b from public.bookings where id = r.booking_id for update;
  if r.kind in ('void','cancel') then
    if not public.has_perm('bookings_cancel') then raise exception 'No permission to cancel'; end if;
    update public.bookings set status = 'cancelled' where id = b.id;
  elsif r.kind = 'refund' then
    if not public.has_perm('bookings_cancel') then raise exception 'No permission to refund'; end if;
    update public.bookings set status = 'refunded' where id = b.id;
  elsif r.kind in ('exchange','reissue') then
    if not public.has_perm('bookings_issue') then raise exception 'No permission to reissue tickets'; end if;
    update public.bookings set
      tickets = case when coalesce(array_length(coalesce(p_tickets, r.new_tickets), 1), 0) > 0 then coalesce(p_tickets, r.new_tickets) else tickets end,
      segments = coalesce(r.new_segments, segments),
      depart = coalesce(r.new_depart, depart),
      ret = coalesce(r.new_ret, ret),
      sell = sell + greatest(r.fare_diff, 0) + r.penalty + r.fee
    where id = b.id;
  elsif r.kind = 'name_change' then
    if not public.has_perm('bookings_issue') then raise exception 'No permission'; end if;
    update public.bookings set travelers = coalesce(r.new_travelers, travelers), sell = sell + r.penalty + r.fee,
      tickets = case when coalesce(array_length(coalesce(p_tickets, r.new_tickets), 1), 0) > 0 then coalesce(p_tickets, r.new_tickets) else tickets end
    where id = b.id;
  end if;
  if r.kind in ('void','refund','cancel') and r.refund_amount > 0 then
    insert into public.payments (date, dir, amount, method, booking_id, partner_id, company_id, ref, note, created_by)
    values (current_date, 'refund', r.refund_amount, r.refund_method, b.id, b.partner_id, b.company_id, r.id, 'Refund · ' || r.kind || ' · ' || r.id, uid);
  end if;
  perform set_config('gt.svc_complete', r.id, true);
  update public.service_requests set status = 'done', done_by = uid, done_at = now(),
    new_tickets = coalesce(p_tickets, new_tickets)
  where id = r.id;
  return jsonb_build_object('ok', true, 'id', r.id);
end $$;

-- ---------- Airline schedule changes ----------
create table if not exists public.schedule_changes (
  id uuid primary key default gen_random_uuid(),
  booking_id text not null references public.bookings(id) on delete cascade,
  source text not null default 'manual',
  summary text not null default '',
  old_segments jsonb,
  new_segments jsonb,
  status text not null default 'new' check (status in ('new','notified','accepted','rejected','closed')),
  notified_at timestamptz,
  notified_via text[] not null default '{}',
  customer_answer text not null default '',
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists schedule_changes_booking on public.schedule_changes (booking_id);
alter table public.schedule_changes enable row level security;
create policy chg_read on public.schedule_changes for select using (public.is_staff() and exists (select 1 from public.bookings b where b.id = booking_id));
create policy chg_ins on public.schedule_changes for insert with check ((public.has_perm('bookings_issue') or public.has_perm('support')) and exists (select 1 from public.bookings b where b.id = booking_id));
create policy chg_upd on public.schedule_changes for update using (public.has_perm('bookings_issue') or public.has_perm('support')) with check (public.is_staff());
create policy chg_del on public.schedule_changes for delete using (public.is_owner());

-- ---------- Staff shifts and availability ----------
create table if not exists public.staff_shifts (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  start_time time,
  end_time time,
  kind text not null default 'shift' check (kind in ('shift','leave','off','training')),
  note text not null default '',
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists staff_shifts_day on public.staff_shifts (day);
alter table public.staff_shifts enable row level security;
create policy sh_read on public.staff_shifts for select using (public.is_staff());
create policy sh_write on public.staff_shifts for all using (public.is_owner()) with check (public.is_owner());

alter table public.profiles add column if not exists availability text not null default 'offline';
do $$ begin
  alter table public.profiles add constraint profiles_availability_check check (availability in ('online','busy','away','offline'));
exception when duplicate_object then null; end $$;
create or replace function public.set_availability(p text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'No permission'; end if;
  if p not in ('online','busy','away','offline') then raise exception 'Bad value'; end if;
  update public.profiles set availability = p where id = auth.uid();
end $$;

-- ---------- Multi-currency (the ledger stays in US dollars) ----------
-- fx_rate = units of the customer's currency per 1 US dollar
alter table public.bookings add column if not exists currency text not null default 'USD';
alter table public.bookings add column if not exists fx_rate numeric(14,6) not null default 1;
alter table public.payments add column if not exists currency text not null default 'USD';
alter table public.payments add column if not exists fx_rate numeric(14,6) not null default 1;
alter table public.payments add column if not exists amount_fx numeric(14,2);
do $$ begin
  alter table public.bookings add constraint bookings_fx_check check (fx_rate > 0 and currency ~ '^[A-Z]{3}$');
  alter table public.payments add constraint payments_fx_check check (fx_rate > 0 and currency ~ '^[A-Z]{3}$');
exception when duplicate_object then null; end $$;

-- Staff need "create" rights to change the currency of a booking
create or replace function public.bookings_currency_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_owner() and (new.currency <> old.currency or new.fx_rate <> old.fx_rate) and not public.has_perm('bookings_create') then
    raise exception 'No permission to change the currency';
  end if;
  return new;
end $$;
drop trigger if exists bookings_currency_guard on public.bookings;
create trigger bookings_currency_guard before update on public.bookings for each row execute function public.bookings_currency_guard();

-- ---------- Customer app (customers sign in with a one-time code sent to their email) ----------
-- The verified email of a customer who signed in with an emailed code (never a password)
create or replace function public.cust_email() returns text language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) a where a->>'method' in ('otp','magiclink','email/signup'))
    then nullif(lower(auth.jwt()->>'email'), '') end
$$;

create or replace function public.customer_portal() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e text := public.cust_email();
begin
  if e is null then raise exception 'Sign in with the code sent to your email'; end if;
  return jsonb_build_object(
    'email', e,
    'profile', (select to_jsonb(p) - 'notes' - 'tags' from public.customer_profiles p where lower(p.email) = e),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'status', b.status, 'route', b.route, 'airline', b.airline, 'cabin', b.cabin,
        'depart', b.depart, 'ret', b.ret, 'pax', b.pax, 'travelers', b.travelers, 'pnr', b.pnr, 'tickets', b.tickets, 'segments', b.segments,
        'baggage', b.baggage, 'sell', b.sell, 'currency', b.currency, 'fx_rate', b.fx_rate, 'created', b.created, 'ticketed_at', b.ticketed_at,
        'paid', coalesce((select sum(amount) from public.payments p where p.booking_id = b.id and p.dir = 'in'), 0),
        'refunded', coalesce((select sum(amount) from public.payments p where p.booking_id = b.id and p.dir = 'refund'), 0)) order by b.depart desc nulls last)
      from public.bookings b where lower(b.customer->>'email') = e and b.partner_id is null), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'booking_id', r.booking_id, 'kind', r.kind, 'status', r.status, 'reason', r.reason,
        'fare_diff', r.fare_diff, 'penalty', r.penalty, 'fee', r.fee, 'refund_amount', r.refund_amount, 'created_at', r.created_at) order by r.created_at desc)
      from public.service_requests r join public.bookings b on b.id = r.booking_id where lower(b.customer->>'email') = e and b.partner_id is null), '[]'::jsonb),
    'cases', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'subject', c.subject, 'status', c.status, 'booking_id', c.booking_id, 'created_at', c.created_at, 'last_message_at', c.last_message_at,
        'messages', coalesce((select jsonb_agg(jsonb_build_object('dir', m.dir, 'body', m.body, 'author', case when m.dir = 'in' then '' else m.author_name end, 'at', m.created_at) order by m.created_at)
          from public.case_messages m where m.case_id = c.id and m.dir in ('in','out','ai')), '[]'::jsonb)) order by c.last_message_at desc)
      from public.support_cases c where lower(c.customer_email) = e), '[]'::jsonb),
    'changes', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'booking_id', s.booking_id, 'summary', s.summary, 'new_segments', s.new_segments, 'status', s.status, 'created_at', s.created_at) order by s.created_at desc)
      from public.schedule_changes s join public.bookings b on b.id = s.booking_id where lower(b.customer->>'email') = e and b.partner_id is null and s.status <> 'closed'), '[]'::jsonb)
  );
end $$;

create or replace function public.customer_save_profile(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare e text := public.cust_email();
begin
  if e is null then raise exception 'Sign in with the code sent to your email'; end if;
  if length(p::text) > 20000 then raise exception 'Too much data'; end if;
  insert into public.customer_profiles (email, name, phone, birthdate, nationality, passport_no, passport_expiry, preferences, loyalty, family, lang)
  values (e, left(coalesce(p->>'name', ''), 120), left(coalesce(p->>'phone', ''), 40), nullif(p->>'birthdate', '')::date, left(coalesce(p->>'nationality', ''), 60),
    left(coalesce(p->>'passport_no', ''), 30), nullif(p->>'passport_expiry', '')::date, coalesce(p->'preferences', '{}'::jsonb), coalesce(p->'loyalty', '[]'::jsonb), coalesce(p->'family', '[]'::jsonb), left(coalesce(p->>'lang', ''), 5))
  on conflict (lower(email)) where email <> '' do update set name = excluded.name, phone = excluded.phone, birthdate = excluded.birthdate, nationality = excluded.nationality,
    passport_no = excluded.passport_no, passport_expiry = excluded.passport_expiry, preferences = excluded.preferences, loyalty = excluded.loyalty, family = excluded.family, lang = excluded.lang, updated_at = now();
end $$;

-- A customer may not flood the inbox
create or replace function public.cust_rate_ok(e text) returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.support_cases where lower(customer_email) = e and created_at > now() - interval '1 day') < 8
$$;

create or replace function public.customer_open_case(p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare e text := public.cust_email(); cid text; bk text := nullif(p->>'booking_id', ''); nm text;
begin
  if e is null then raise exception 'Sign in with the code sent to your email'; end if;
  if not public.cust_rate_ok(e) then raise exception 'Too many requests today. Call us or message us on WhatsApp.'; end if;
  if length(coalesce(p->>'body', '')) < 2 then raise exception 'Write your message'; end if;
  if bk is not null and not exists (select 1 from public.bookings b where b.id = bk and lower(b.customer->>'email') = e) then raise exception 'Booking not found'; end if;
  nm := coalesce((select name from public.customer_profiles where lower(email) = e), (select customer->>'name' from public.bookings where lower(customer->>'email') = e order by created_at desc limit 1), '');
  insert into public.support_cases (channel, subject, customer_email, customer_name, customer_phone, booking_id, lang, ai_on)
  values ('app', left(coalesce(nullif(p->>'subject', ''), left(p->>'body', 60)), 160), e, nm,
    coalesce((select phone from public.customer_profiles where lower(email) = e), ''), bk, left(coalesce(p->>'lang', ''), 5), false)
  returning id into cid;
  insert into public.case_messages (case_id, dir, author_name, body, channel, status) values (cid, 'in', nm, left(p->>'body', 4000), 'app', 'received');
  return cid;
end $$;

create or replace function public.customer_reply(p_case text, p_body text) returns void language plpgsql security definer set search_path = '' as $$
declare e text := public.cust_email();
begin
  if e is null then raise exception 'Sign in with the code sent to your email'; end if;
  if length(coalesce(p_body, '')) < 1 then raise exception 'Write your message'; end if;
  if not exists (select 1 from public.support_cases where id = p_case and lower(customer_email) = e) then raise exception 'Not found'; end if;
  if (select count(*) from public.case_messages where case_id = p_case and dir = 'in' and created_at > now() - interval '1 hour') > 30 then raise exception 'Too many messages'; end if;
  insert into public.case_messages (case_id, dir, author_name, body, channel, status) values (p_case, 'in', '', left(p_body, 4000), 'app', 'received');
end $$;

create or replace function public.customer_request_service(p_booking text, p_kind text, p_reason text) returns text language plpgsql security definer set search_path = '' as $$
declare e text := public.cust_email(); b public.bookings; cid text; sid text;
begin
  if e is null then raise exception 'Sign in with the code sent to your email'; end if;
  if p_kind not in ('cancel','refund','exchange','name_change','other') then raise exception 'Bad request type'; end if;
  select * into b from public.bookings where id = p_booking and lower(customer->>'email') = e and partner_id is null;
  if b.id is null then raise exception 'Booking not found'; end if;
  if b.status in ('cancelled','refunded') then raise exception 'This booking is already closed'; end if;
  if exists (select 1 from public.service_requests where booking_id = b.id and status in ('requested','quoted','approved')) then raise exception 'A request for this booking is already open'; end if;
  if not public.cust_rate_ok(e) then raise exception 'Too many requests today'; end if;
  insert into public.support_cases (channel, subject, customer_email, customer_name, customer_phone, booking_id, priority, ai_on)
  values ('app', 'Service request · ' || p_kind || ' · ' || b.id, e, coalesce(b.customer->>'name', ''), coalesce(b.customer->>'phone', ''), b.id, 'high', false) returning id into cid;
  insert into public.case_messages (case_id, dir, author_name, body, channel, status) values (cid, 'in', coalesce(b.customer->>'name', ''), left(coalesce(p_reason, ''), 2000), 'app', 'received');
  insert into public.service_requests (booking_id, case_id, kind, via, reason, old_fare) values (b.id, cid, p_kind, 'customer', left(coalesce(p_reason, ''), 2000), b.sell) returning id into sid;
  return sid;
end $$;

create or replace function public.customer_answer_change(p_id uuid, p_accept boolean, p_note text default '') returns void language plpgsql security definer set search_path = '' as $$
declare e text := public.cust_email(); s public.schedule_changes;
begin
  if e is null then raise exception 'Sign in with the code sent to your email'; end if;
  select sc.* into s from public.schedule_changes sc join public.bookings b on b.id = sc.booking_id where sc.id = p_id and lower(b.customer->>'email') = e;
  if s.id is null then raise exception 'Not found'; end if;
  update public.schedule_changes set status = case when p_accept then 'accepted' else 'rejected' end, customer_answer = left(coalesce(p_note, ''), 1000) where id = p_id;
  if not p_accept then
    insert into public.tasks (title, details, priority, status, booking_id, created)
    values ('Customer rejected the schedule change · ' || s.booking_id, coalesce(p_note, ''), 'high', 'open', s.booking_id, current_date);
  end if;
end $$;

-- ---------- Grants ----------
revoke all on function public.service_complete(text, text[]) from public, anon;
revoke all on function public.set_availability(text) from public, anon;
revoke all on function public.cust_email() from public, anon;
revoke all on function public.cust_rate_ok(text) from public, anon, authenticated;
revoke all on function public.customer_portal() from public, anon;
revoke all on function public.customer_save_profile(jsonb) from public, anon;
revoke all on function public.customer_open_case(jsonb) from public, anon;
revoke all on function public.customer_reply(text, text) from public, anon;
revoke all on function public.customer_request_service(text, text, text) from public, anon;
revoke all on function public.customer_answer_change(uuid, boolean, text) from public, anon;
revoke all on function public.case_message_after() from public, anon, authenticated;
revoke all on function public.service_guard() from public, anon, authenticated;
revoke all on function public.bookings_currency_guard() from public, anon, authenticated;
grant execute on function public.service_complete(text, text[]) to authenticated;
grant execute on function public.set_availability(text) to authenticated;
grant execute on function public.customer_portal() to authenticated;
grant execute on function public.customer_save_profile(jsonb) to authenticated;
grant execute on function public.customer_open_case(jsonb) to authenticated;
grant execute on function public.customer_reply(text, text) to authenticated;
grant execute on function public.customer_request_service(text, text, text) to authenticated;
grant execute on function public.customer_answer_change(uuid, boolean, text) to authenticated;

-- ---------- Live updates in the back office ----------
alter publication supabase_realtime add table public.support_cases, public.case_messages, public.service_requests, public.schedule_changes, public.staff_shifts, public.customer_profiles;

-- Website chat: hashed visitor address for rate limiting
alter table public.support_cases add column if not exists created_by_ip text not null default '';
create index if not exists support_cases_ip on public.support_cases (created_by_ip, created_at) where created_by_ip <> '';

-- Sabre as a search provider (booking finished during certification)
insert into public.booking_providers (code, name, enabled, mode, priority, markup_pct, can_book, can_ticket, notes, auto_ticket)
values ('sabre', 'Sabre (Bargain Finder Max)', false, 'test', 4, 8, false, false, 'Search through your Sabre PCC. Reservation and ticketing are completed during Sabre certification.', false)
on conflict (code) do nothing;
