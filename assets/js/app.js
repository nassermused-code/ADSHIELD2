/* =========================================================
   Green Travel — customer app (app.html, installable on the phone)
   The customer signs in with a one-time code sent to the email they booked
   with (no password). The database returns only bookings made with that
   email (customer_portal), never our costs, notes or other customers.
   - My trips: itinerary, e-ticket numbers, printable itinerary, payments
   - Requests: change, cancellation, refund, name correction (the team quotes, a manager approves)
   - Messages: write to the team, see their replies
   - Schedule changes from the airline: accept or ask for options
   - Profile: passport, preferences, loyalty numbers, family members
   ========================================================= */
(() => {
  const SUPABASE_URL = "https://qlhtjnhuhkaapzufxvzd.supabase.co";
  const SUPABASE_KEY = "sb_publishable_PrkHG8g2bQBZvjDXNLsL_Q_gP1H09Wg";
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, storageKey: "gt-cust-auth", autoRefreshToken: true, detectSessionInUrl: true } });
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const T4 = (ar, en, es, fr) => window.T(ar, en, es, fr);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = (iso) => (iso ? new Date(String(iso).slice(0, 10) + "T12:00:00").toLocaleDateString(I18N.locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "—");
  const fmtTime = (iso) => (iso ? new Date(iso).toLocaleString(I18N.locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
  const money = (n, cur = "USD", rate = 1) => `<span dir="ltr">${new Intl.NumberFormat("en-US", { style: "currency", currency: cur || "USD", maximumFractionDigits: 0 }).format((+n || 0) * (cur && cur !== "USD" ? rate || 1 : 1))}</span>`;
  const daysTo = (iso) => Math.round((new Date(String(iso).slice(0, 10) + "T12:00:00") - new Date(new Date().toISOString().slice(0, 10) + "T12:00:00")) / 864e5);
  let tt;
  const toast = (m) => { const t = $("#caToast"); t.textContent = m; t.classList.add("is-visible"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("is-visible"), 3200); };
  const fail = (e) => toast(String((e && e.message) || e).replace(/^.*?: /, ""));

  const ST = () => ({ new: T4("قيد التجهيز", "Being prepared", "En preparación", "En préparation"), quoted: T4("عرض سعر", "Quote sent", "Cotización enviada", "Devis envoyé"), confirmed: T4("مؤكد، التذكرة لم تصدر بعد", "Confirmed, ticket not issued yet", "Confirmada, boleto aún no emitido", "Confirmée, billet pas encore émis"), ticketed: T4("التذكرة صادرة", "Ticket issued", "Boleto emitido", "Billet émis"), cancelled: T4("ملغي", "Cancelled", "Cancelada", "Annulée"), refunded: T4("مسترد", "Refunded", "Reembolsada", "Remboursée") });
  const KIND = () => ({ exchange: T4("تغيير الموعد أو المسار", "Change dates or route", "Cambiar fechas o ruta", "Changer de dates ou d'itinéraire"), cancel: T4("إلغاء الحجز", "Cancel the booking", "Cancelar la reserva", "Annuler la réservation"), refund: T4("استرداد المبلغ", "Refund", "Reembolso", "Remboursement"), name_change: T4("تصحيح اسم", "Name correction", "Corrección de nombre", "Correction de nom"), other: T4("طلب آخر", "Something else", "Otra solicitud", "Autre demande"), void: "Void", reissue: T4("إعادة إصدار", "Reissue", "Reemisión", "Réémission") });
  const RST = () => ({ requested: T4("استلمنا طلبك", "Received", "Recibida", "Reçue"), quoted: T4("بانتظار موافقتك على السعر", "Waiting for your approval", "Esperando tu aprobación", "En attente de votre accord"), approved: T4("معتمد، قيد التنفيذ", "Approved, in progress", "Aprobada, en proceso", "Approuvée, en cours"), rejected: T4("غير ممكن", "Not possible", "No es posible", "Impossible"), done: T4("تم", "Done", "Hecho", "Terminé"), cancelled: T4("ملغى", "Cancelled", "Cancelada", "Annulée") });
  const CABIN = () => ({ economy: T4("سياحية", "Economy", "Turista", "Économique"), premium: T4("سياحية ممتازة", "Premium economy", "Turista premium", "Premium éco"), business: T4("رجال أعمال", "Business", "Ejecutiva", "Affaires"), first: T4("أولى", "First", "Primera", "Première") });

  let data = null;
  const load = async () => { const { data: d, error } = await sb.rpc("customer_portal"); if (error) throw error; data = d; return d; };

  /* ---------- Sign in with a code ---------- */
  function showLogin(msg) {
    $("#caLogin").hidden = false; $("#caApp").hidden = true; $("#caTabs").hidden = true; $("#caOut").hidden = true;
    if (msg) $("#caLoginMsg").textContent = msg;
  }
  function initLogin() {
    const ef = $("#caEmailForm"), cf = $("#caCodeForm");
    let email = "";
    ef.addEventListener("submit", async (e) => {
      e.preventDefault();
      email = ef.email.value.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) return ef.email.focus();
      const b = ef.querySelector("[type=submit]"); b.disabled = true; $("#caLoginMsg").textContent = "";
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } });
      b.disabled = false;
      if (error) return ($("#caLoginMsg").textContent = /rate|seconds/i.test(error.message) ? T4("انتظر قليلاً قبل طلب رمز جديد.", "Please wait a little before asking for a new code.", "Espera un poco antes de pedir otro código.", "Patientez un peu avant de demander un nouveau code.") : error.message);
      ef.hidden = true; cf.hidden = false;
      $("#caSent").textContent = T4(`أرسلنا رمزاً إلى ${email}. اكتبه هنا، أو اضغط الرابط في الرسالة.`, `We sent a code to ${email}. Type it here, or tap the link in the email.`, `Enviamos un código a ${email}. Escríbelo aquí o toca el enlace del correo.`, `Nous avons envoyé un code à ${email}. Saisissez-le ici ou touchez le lien de l'e-mail.`);
      cf.code.focus();
    });
    cf.addEventListener("submit", async (e) => {
      e.preventDefault();
      const token = cf.code.value.replace(/\s/g, "");
      if (token.length < 6) return cf.code.focus();
      const b = cf.querySelector("[type=submit]"); b.disabled = true;
      const { error } = await sb.auth.verifyOtp({ email, token, type: "email" });
      b.disabled = false;
      if (error) return ($("#caLoginMsg").textContent = T4("الرمز غير صحيح أو انتهت مدته.", "Wrong or expired code.", "Código incorrecto o vencido.", "Code incorrect ou expiré."));
      start();
    });
    $("#caBack").addEventListener("click", () => { cf.hidden = true; ef.hidden = false; ef.email.focus(); });
    $("#caOut").addEventListener("click", async () => { await sb.auth.signOut(); data = null; ef.hidden = false; cf.hidden = true; showLogin(""); });
  }

  /* ---------- App ---------- */
  async function start() {
    try { await load(); } catch (e) { await sb.auth.signOut(); return showLogin(T4("سجّل الدخول بالرمز المرسل إلى بريدك.", "Sign in with the code sent to your email.", "Inicia sesión con el código enviado a tu correo.", "Connectez-vous avec le code envoyé par e-mail.")); }
    $("#caLogin").hidden = true; $("#caApp").hidden = false; $("#caTabs").hidden = false; $("#caOut").hidden = false;
    route();
    clearInterval(start.t); start.t = setInterval(async () => { if (document.hidden) return; try { await load(); route(true); } catch (e) {} }, 30000);
  }
  function route(quiet) {
    if (!data) return;
    const tab = (location.hash.replace("#", "").split("/")[0]) || "trips";
    $$("#caTabs a").forEach((a) => a.classList.toggle("is-active", a.dataset.tab === tab));
    alerts();
    const v = $("#caView");
    if (quiet && v.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; // don't wipe what the customer is typing
    ({ trips, requests, messages, profile }[tab] || trips)(v);
  }
  window.addEventListener("hashchange", () => route());

  // Airline schedule changes waiting for the customer's answer
  function alerts() {
    const list = (data.changes || []).filter((c) => ["new", "notified"].includes(c.status));
    $("#caAlerts").innerHTML = list.map((c) => `<section class="ca-alert" role="alert"><b>✈ ${T4("تغيير في موعد رحلتك", "Your flight schedule changed", "Cambio en el horario de tu vuelo", "Changement d'horaire de votre vol")} · <span dir="ltr">${esc(c.booking_id)}</span></b>
      <p dir="auto">${esc(c.summary)}</p>
      ${(c.new_segments || []).length ? `<ul>${c.new_segments.map((s) => `<li dir="ltr">${esc(s.flight)} ${esc(s.from)} → ${esc(s.to)} · ${esc(s.date)} ${esc(s.dep || "")}${s.arr ? "–" + esc(s.arr) : ""}</li>`).join("")}</ul>` : ""}
      <div class="ca-row"><button type="button" class="btn btn--primary btn--sm" data-acc="${c.id}">${T4("أوافق على الموعد الجديد", "I accept the new time", "Acepto el nuevo horario", "J'accepte le nouvel horaire")}</button><button type="button" class="btn btn--ghost btn--sm" data-rej="${c.id}">${T4("لا يناسبني، أريد بدائل", "It doesn't suit me, I want options", "No me conviene, quiero opciones", "Cela ne me convient pas, je veux des options")}</button></div></section>`).join("");
    $$("[data-acc]").forEach((b) => b.addEventListener("click", () => answer(b.dataset.acc, true)));
    $$("[data-rej]").forEach((b) => b.addEventListener("click", () => answer(b.dataset.rej, false)));
  }
  async function answer(id, ok) {
    const note = ok ? "" : prompt(T4("ما الموعد أو البديل الذي يناسبك؟", "What time or option would suit you?", "¿Qué horario u opción te conviene?", "Quel horaire ou quelle option vous conviendrait ?")) || "";
    try { await sb.rpc("customer_answer_change", { p_id: id, p_accept: ok, p_note: note }).then(({ error }) => { if (error) throw error; }); await load(); route(); toast(T4("شكراً، وصل ردك لفريقنا.", "Thank you, our team has your answer.", "Gracias, nuestro equipo recibió tu respuesta.", "Merci, notre équipe a reçu votre réponse.")); } catch (e) { fail(e); }
  }

  function trips(v) {
    const list = data.bookings || [];
    const upcoming = list.filter((b) => b.depart && daysTo(b.ret || b.depart) >= 0 && !["cancelled", "refunded"].includes(b.status));
    const past = list.filter((b) => !upcoming.includes(b));
    const card = (b) => {
      const due = Math.max(0, (+b.sell || 0) - (+b.paid || 0));
      const d = b.depart ? daysTo(b.depart) : null;
      return `<article class="ca-card ca-trip">
        <header><div><small dir="ltr">${esc(b.id)}${b.pnr ? " · PNR " + esc(b.pnr) : ""}</small><h3 dir="ltr">${esc(b.route)}</h3><small>${esc(b.airline || "")} · ${CABIN()[b.cabin] || ""}</small></div>
          <span class="pill pill--${b.status}">${ST()[b.status] || b.status}</span></header>
        ${d != null && d >= 0 && d <= 30 && !["cancelled", "refunded"].includes(b.status) ? `<p class="ca-count">${d === 0 ? T4("رحلتك اليوم", "Your flight is today", "Tu vuelo es hoy", "Votre vol est aujourd'hui") : T4(`باقي ${d} يوم على رحلتك`, `${d} days to go`, `Faltan ${d} días`, `Plus que ${d} jours`)}</p>` : ""}
        <ol class="ca-segs">${(b.segments && b.segments.length ? b.segments : [{ from: (b.route || "").split("→")[0], to: (b.route || "").split("→")[1], date: b.depart }]).map((s) => `<li dir="ltr"><b>${esc(s.from || "")} → ${esc(s.to || "")}</b> <span>${esc(s.flight || "")}</span><small>${fmtDate(s.date)} ${esc(s.dep || "")}${s.arr ? " – " + esc(s.arr) : ""}</small></li>`).join("")}</ol>
        <dl class="ca-dl"><div><dt>${T4("المسافرون", "Travelers", "Pasajeros", "Voyageurs")}</dt><dd>${(b.travelers || []).map(esc).join("<br>") || "—"}</dd></div>
          <div><dt>${T4("التذاكر", "E-tickets", "Boletos", "Billets")}</dt><dd dir="ltr">${(b.tickets || []).map(esc).join("<br>") || "—"}</dd></div>
          ${b.baggage ? `<div><dt>${T4("الأمتعة", "Baggage", "Equipaje", "Bagages")}</dt><dd>${esc(b.baggage)}</dd></div>` : ""}
          <div><dt>${T4("المبلغ", "Total", "Total", "Total")}</dt><dd>${money(b.sell)}${b.currency && b.currency !== "USD" ? ` <small>(${money(b.sell, b.currency, b.fx_rate)})</small>` : ""}${due ? `<br><small class="neg">${T4("المتبقي", "Balance due", "Saldo pendiente", "Reste à payer")} ${money(due)}</small>` : ""}</dd></div></dl>
        <div class="ca-row">
          <button type="button" class="btn btn--ghost btn--sm" data-print="${esc(b.id)}">${T4("طباعة / حفظ خط الرحلة", "Print / save itinerary", "Imprimir / guardar itinerario", "Imprimer / enregistrer l'itinéraire")}</button>
          ${!["cancelled", "refunded"].includes(b.status) ? `<a class="btn btn--ghost btn--sm" href="#requests/${esc(b.id)}">${T4("تغيير أو إلغاء", "Change or cancel", "Cambiar o cancelar", "Modifier ou annuler")}</a>` : ""}
          <a class="btn btn--ghost btn--sm" href="#messages/${esc(b.id)}">${T4("راسلنا", "Message us", "Escríbenos", "Nous écrire")}</a>
        </div></article>`;
    };
    v.innerHTML = `<h2 class="ca-h">${T4("رحلاتي القادمة", "Upcoming trips", "Próximos viajes", "Voyages à venir")}</h2>
      ${upcoming.length ? upcoming.map(card).join("") : `<p class="ca-card muted">${T4("لا توجد رحلات قادمة على هذا البريد.", "No upcoming trips for this email.", "No hay viajes próximos con este correo.", "Aucun voyage à venir pour cet e-mail.")} <a href="index.html#search">${T4("احجز رحلة", "Book a flight", "Reserva un vuelo", "Réserver un vol")}</a></p>`}
      ${past.length ? `<details class="ca-past"><summary>${T4("رحلات سابقة وملغاة", "Past and cancelled trips", "Viajes anteriores y cancelados", "Voyages passés et annulés")} (${past.length})</summary>${past.map(card).join("")}</details>` : ""}`;
    $$("[data-print]", v).forEach((b) => b.addEventListener("click", () => printTrip(data.bookings.find((x) => x.id === b.dataset.print))));
  }

  function printTrip(b) {
    const w = window.open("", "_blank");
    if (!w) return toast(T4("اسمح بالنوافذ المنبثقة للطباعة.", "Allow pop-ups to print.", "Permite ventanas emergentes para imprimir.", "Autorisez les fenêtres pour imprimer."));
    const segs = (b.segments || []).map((s) => `<tr><td>${esc(s.flight)}</td><td>${esc(s.from)} → ${esc(s.to)}${s.via ? ` (via ${esc(s.via)})` : ""}</td><td>${esc(s.date)}</td><td>${esc(s.dep || "")}${s.arr ? " – " + esc(s.arr) : ""}</td></tr>`).join("");
    w.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Itinerary ${esc(b.id)}</title><style>body{font-family:Arial,sans-serif;color:#10231a;margin:32px}h1{font-size:20px;margin:0}table{width:100%;border-collapse:collapse;margin:12px 0}td,th{border-bottom:1px solid #dde6df;padding:8px;text-align:left;font-size:14px}.top{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0b3d1f;padding-bottom:12px;margin-bottom:16px}small{color:#5a6b60}</style></head><body>
      <div class="top"><div><h1>Green Travel</h1><small>World Services dba Green Travel · +1 (708) 963-2552 · info@greentravel.us</small></div><div style="text-align:right"><b>ITINERARY</b><br><small>${esc(b.id)}${b.pnr ? " · PNR " + esc(b.pnr) : ""}</small></div></div>
      <p><b>${esc(b.route)}</b> · ${esc(b.airline || "")} · ${esc((CABIN()[b.cabin]) || "")}</p>
      <table><tr><th>Flight</th><th>Route</th><th>Date</th><th>Time</th></tr>${segs || `<tr><td colspan="4">${esc(b.depart)}${b.ret ? " / " + esc(b.ret) : ""}</td></tr>`}</table>
      <table><tr><th>Passenger</th><th>E-ticket</th></tr>${(b.travelers || []).map((t, i) => `<tr><td>${esc(t)}</td><td>${esc((b.tickets || [])[i] || "—")}</td></tr>`).join("")}</table>
      ${b.baggage ? `<p>Baggage: ${esc(b.baggage)}</p>` : ""}<p><small>Times are local. The booking follows the airline's fare rules. Check in online 24 hours before departure.</small></p>
      <script>window.onload=()=>setTimeout(()=>print(),200)<\/script></body></html>`);
    w.document.close();
  }

  function requests(v) {
    const pre = location.hash.split("/")[1] || "";
    const open = (data.bookings || []).filter((b) => !["cancelled", "refunded"].includes(b.status));
    const list = data.requests || [];
    v.innerHTML = `<h2 class="ca-h">${T4("طلب تغيير أو إلغاء أو استرداد", "Ask for a change, cancellation or refund", "Solicitar un cambio, cancelación o reembolso", "Demander une modification, une annulation ou un remboursement")}</h2>
      ${open.length ? `<form class="ca-card ca-form" id="rqF" novalidate>
        <label class="fl"><span>${T4("الحجز", "Booking", "Reserva", "Réservation")}</span><select name="booking">${open.map((b) => `<option value="${esc(b.id)}" ${b.id === pre ? "selected" : ""}>${esc(b.id)} · ${esc(b.route)} · ${fmtDate(b.depart)}</option>`).join("")}</select></label>
        <label class="fl"><span>${T4("ماذا تريد؟", "What do you need?", "¿Qué necesitas?", "De quoi avez-vous besoin ?")}</span><select name="kind">${["exchange", "cancel", "refund", "name_change", "other"].map((k) => `<option value="${k}">${KIND()[k]}</option>`).join("")}</select></label>
        <label class="fl"><span>${T4("التفاصيل (التواريخ الجديدة، السبب…)", "Details (new dates, reason…)", "Detalles (nuevas fechas, motivo…)", "Détails (nouvelles dates, motif…)")}</span><textarea name="reason" rows="3" required maxlength="2000" dir="auto"></textarea></label>
        <p class="muted small">${T4("نراجع شروط شركة الطيران ونرسل لك فرق السعر والرسوم أو مبلغ الاسترداد لتوافق عليه قبل أي تنفيذ. لا يُخصم أي مبلغ دون موافقتك.", "We check the airline's fare rules and send you the fare difference and fees, or the refund amount, for your approval before anything is done. Nothing is charged without your OK.", "Revisamos las reglas de la tarifa y te enviamos la diferencia y los cargos, o el monto a reembolsar, para que lo apruebes antes de hacer nada. No se cobra nada sin tu aprobación.", "Nous vérifions les règles tarifaires de la compagnie et vous envoyons la différence et les frais, ou le montant du remboursement, pour accord avant toute action. Rien n'est facturé sans votre accord.")}</p>
        <button type="submit" class="btn btn--primary">${T4("إرسال الطلب", "Send request", "Enviar solicitud", "Envoyer la demande")}</button></form>` : ""}
      <h2 class="ca-h">${T4("طلباتي", "My requests", "Mis solicitudes", "Mes demandes")}</h2>
      ${list.length ? list.map((r) => `<article class="ca-card ca-req"><header><b>${KIND()[r.kind] || r.kind}</b><span class="pill pill--${{ requested: "new", quoted: "quoted", approved: "confirmed", rejected: "cancelled", done: "ticketed", cancelled: "cancelled" }[r.status]}">${RST()[r.status]}</span></header>
        <small dir="ltr">${esc(r.id)} · ${esc(r.booking_id)} · ${fmtTime(r.created_at)}</small>${r.reason ? `<p dir="auto">${esc(r.reason)}</p>` : ""}
        ${["quoted", "approved", "done"].includes(r.status) ? `<p class="ca-quote">${["exchange", "reissue", "name_change"].includes(r.kind) ? `${T4("المطلوب دفعه", "To pay", "A pagar", "À payer")}: <b>${money(Math.max(0, +r.fare_diff) + +r.penalty + +r.fee)}</b>` : +r.refund_amount ? `${T4("المبلغ المسترد", "Refund", "Reembolso", "Remboursement")}: <b>${money(r.refund_amount)}</b>` : ""}</p>` : ""}
        ${r.status === "quoted" ? `<a class="btn btn--primary btn--sm" href="#messages/${esc(r.booking_id)}">${T4("أوافق / لدي سؤال", "I approve / I have a question", "Apruebo / tengo una pregunta", "J'accepte / j'ai une question")}</a>` : ""}</article>`).join("") : `<p class="ca-card muted">${T4("لا توجد طلبات.", "No requests yet.", "Aún no hay solicitudes.", "Aucune demande.")}</p>`}`;
    const f = $("#rqF");
    if (f) f.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (f.reason.value.trim().length < 3) return f.reason.focus();
      const b = f.querySelector("[type=submit]"); b.disabled = true;
      const { error } = await sb.rpc("customer_request_service", { p_booking: f.booking.value, p_kind: f.kind.value, p_reason: f.reason.value.trim() });
      b.disabled = false;
      if (error) return fail(error);
      toast(T4("وصل طلبك، وسنرد عليك قريباً.", "We received your request and will reply soon.", "Recibimos tu solicitud y te responderemos pronto.", "Nous avons reçu votre demande et vous répondrons bientôt."));
      await load(); location.hash = "requests"; route();
    });
  }

  function messages(v) {
    const pre = location.hash.split("/")[1] || "";
    const cases = data.cases || [];
    v.innerHTML = `<h2 class="ca-h">${T4("رسائلي مع فريقنا", "My messages with our team", "Mis mensajes con el equipo", "Mes messages avec l'équipe")}</h2>
      <form class="ca-card ca-form" id="msgNew" novalidate>
        <label class="fl"><span>${T4("رسالة جديدة", "New message", "Nuevo mensaje", "Nouveau message")}</span><textarea name="body" rows="3" required maxlength="4000" dir="auto"></textarea></label>
        ${(data.bookings || []).length ? `<label class="fl"><span>${T4("عن الحجز (اختياري)", "About booking (optional)", "Sobre la reserva (opcional)", "Concernant la réservation (facultatif)")}</span><select name="booking"><option value="">—</option>${data.bookings.map((b) => `<option value="${esc(b.id)}" ${b.id === pre ? "selected" : ""}>${esc(b.id)} · ${esc(b.route)}</option>`).join("")}</select></label>` : ""}
        <button type="submit" class="btn btn--primary">${T4("إرسال", "Send", "Enviar", "Envoyer")}</button></form>
      ${cases.map((c) => `<article class="ca-card ca-case"><header><b dir="auto">${esc(c.subject || c.id)}</b><small>${fmtTime(c.last_message_at)}</small></header>
        <ol class="ca-thread">${(c.messages || []).map((m) => `<li class="gt-msg gt-msg--${m.dir === "in" ? "me" : "them"}"><div dir="auto">${esc(m.body)}</div><small>${m.dir === "in" ? T4("أنت", "You", "Tú", "Vous") : m.dir === "ai" ? T4("المساعد", "Assistant", "Asistente", "Assistant") : esc(m.author || "Green Travel")} · ${fmtTime(m.at)}</small></li>`).join("")}</ol>
        ${c.status !== "closed" ? `<form class="ca-reply" data-case="${esc(c.id)}" novalidate><textarea name="body" rows="1" dir="auto" maxlength="4000" aria-label="${T4("ردك", "Your reply", "Tu respuesta", "Votre réponse")}" placeholder="${T4("اكتب ردك…", "Write a reply…", "Escribe una respuesta…", "Écrivez une réponse…")}"></textarea><button type="submit" class="btn btn--primary btn--sm">${T4("رد", "Reply", "Responder", "Répondre")}</button></form>` : ""}</article>`).join("")}`;
    $("#msgNew").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, body = f.body.value.trim();
      if (body.length < 2) return f.body.focus();
      const btn = f.querySelector("[type=submit]"); btn.disabled = true;
      const { error } = await sb.rpc("customer_open_case", { p: { body, booking_id: f.booking ? f.booking.value : "", lang: I18N.lang } });
      btn.disabled = false;
      if (error) return fail(error);
      toast(T4("وصلت رسالتك، وسنرد هنا قريباً.", "Message sent; we'll reply here soon.", "Mensaje enviado; responderemos aquí pronto.", "Message envoyé ; nous répondrons ici bientôt."));
      await load(); route();
    });
    $$(".ca-reply", v).forEach((f) => f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const body = f.body.value.trim();
      if (!body) return;
      const { error } = await sb.rpc("customer_reply", { p_case: f.dataset.case, p_body: body });
      if (error) return fail(error);
      await load(); route();
    }));
  }

  function profile(v) {
    const p = data.profile || {};
    const pr = p.preferences || {};
    const fam = (f = {}) => `<div class="ca-sub" data-fam><input name="name" value="${esc(f.name || "")}" placeholder="${T4("الاسم كما في الجواز", "Name as on passport", "Nombre como en el pasaporte", "Nom comme sur le passeport")}" aria-label="name"><input name="relation" value="${esc(f.relation || "")}" placeholder="${T4("الصلة", "Relation", "Parentesco", "Lien")}" aria-label="relation"><input name="birthdate" type="date" value="${esc(f.birthdate || "")}" aria-label="birth date"><input name="passport_no" dir="ltr" value="${esc(f.passport_no || "")}" placeholder="${T4("رقم الجواز", "Passport no.", "N.º de pasaporte", "N° de passeport")}" aria-label="passport"><input name="passport_expiry" type="date" value="${esc(f.passport_expiry || "")}" aria-label="passport expiry"></div>`;
    const loy = (l = {}) => `<div class="ca-sub" data-loy><input name="airline" dir="ltr" value="${esc(l.airline || "")}" placeholder="${T4("شركة الطيران", "Airline", "Aerolínea", "Compagnie")}" aria-label="airline"><input name="number" dir="ltr" value="${esc(l.number || "")}" placeholder="${T4("رقم العضوية", "Member number", "Número de socio", "N° de membre")}" aria-label="number"></div>`;
    const inp = (n, l, val, type = "text", dir = "") => `<label class="fl"><span>${l}</span><input name="${n}" type="${type}" ${dir ? `dir="${dir}"` : ""} value="${esc(val || "")}"></label>`;
    v.innerHTML = `<h2 class="ca-h">${T4("ملفي", "My profile", "Mi perfil", "Mon profil")}</h2>
      <form class="ca-card ca-form" id="pfF" novalidate>
        <p class="muted small">${T4("نستخدم هذه البيانات لتسريع حجوزاتك القادمة فقط.", "We use these details only to make your next bookings faster.", "Solo usamos estos datos para agilizar tus próximas reservas.", "Ces informations servent uniquement à accélérer vos prochaines réservations.")} <span dir="ltr">${esc(data.email)}</span></p>
        <div class="ca-grid">${inp("name", T4("الاسم", "Name", "Nombre", "Nom"), p.name)}${inp("phone", T4("الهاتف / واتساب", "Phone / WhatsApp", "Teléfono / WhatsApp", "Téléphone / WhatsApp"), p.phone, "tel", "ltr")}${inp("birthdate", T4("تاريخ الميلاد", "Birth date", "Fecha de nacimiento", "Date de naissance"), p.birthdate, "date")}${inp("nationality", T4("الجنسية", "Nationality", "Nacionalidad", "Nationalité"), p.nationality)}${inp("passport_no", T4("رقم الجواز", "Passport no.", "N.º de pasaporte", "N° de passeport"), p.passport_no, "text", "ltr")}${inp("passport_expiry", T4("انتهاء الجواز", "Passport expiry", "Vencimiento del pasaporte", "Expiration du passeport"), p.passport_expiry, "date")}${inp("seat", T4("المقعد المفضل", "Seat preference", "Asiento preferido", "Siège préféré"), pr.seat)}${inp("meal", T4("الوجبة", "Meal", "Comida", "Repas"), pr.meal)}</div>
        <fieldset><legend>${T4("برامج الولاء", "Frequent flyer numbers", "Programas de viajero frecuente", "Programmes de fidélité")}</legend><div id="pfLoy">${((p.loyalty || []).length ? p.loyalty : [{}]).map(loy).join("")}</div><button type="button" class="btn btn--ghost btn--sm" id="pfLoyAdd">+</button></fieldset>
        <fieldset><legend>${T4("أفراد العائلة الذين يسافرون معك", "Family members who travel with you", "Familiares que viajan contigo", "Membres de la famille qui voyagent avec vous")}</legend><div id="pfFam">${((p.family || []).length ? p.family : [{}]).map(fam).join("")}</div><button type="button" class="btn btn--ghost btn--sm" id="pfFamAdd">+</button></fieldset>
        <button type="submit" class="btn btn--primary">${T4("حفظ", "Save", "Guardar", "Enregistrer")}</button></form>
      <p class="ca-card muted small">${T4("لتثبيت التطبيق على جوالك: افتح قائمة المتصفح واختر «إضافة إلى الشاشة الرئيسية».", "To install the app on your phone: open the browser menu and choose “Add to Home Screen”.", "Para instalar la app en tu teléfono: abre el menú del navegador y elige «Añadir a la pantalla de inicio».", "Pour installer l'app sur votre téléphone : ouvrez le menu du navigateur et choisissez « Ajouter à l'écran d'accueil ».")}</p>`;
    $("#pfLoyAdd").addEventListener("click", () => $("#pfLoy").insertAdjacentHTML("beforeend", loy()));
    $("#pfFamAdd").addEventListener("click", () => $("#pfFam").insertAdjacentHTML("beforeend", fam()));
    $("#pfF").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, d = Object.fromEntries(new FormData(f));
      const rows = (s) => $$(s, f).map((r) => Object.fromEntries($$("input", r).map((i) => [i.name, i.value.trim()]))).filter((x) => Object.values(x).some(Boolean));
      const payload = { name: d.name, phone: d.phone, birthdate: d.birthdate, nationality: d.nationality, passport_no: d.passport_no, passport_expiry: d.passport_expiry, lang: I18N.lang,
        preferences: Object.assign({}, pr, { seat: d.seat, meal: d.meal }), loyalty: rows("[data-loy]"), family: rows("[data-fam]") };
      const btn = f.querySelector("[type=submit]"); btn.disabled = true;
      const { error } = await sb.rpc("customer_save_profile", { p: payload });
      btn.disabled = false;
      if (error) return fail(error);
      toast(T4("تم الحفظ", "Saved", "Guardado", "Enregistré"));
      await load();
    });
  }

  /* ---------- Boot ---------- */
  document.addEventListener("DOMContentLoaded", async () => {
    initLogin();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
    const { data: { session } } = await sb.auth.getSession();
    if (session) start(); else showLogin("");
    sb.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_IN" && !data) start(); });
  });
})();
