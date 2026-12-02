/* =========================================================
   جرين ترافيل Green Travel — Interactions
   عدّل بيانات التواصل من الكائن CONFIG أدناه فقط.
   ========================================================= */
const CONFIG = {
  // أرقام الهاتف وواتساب (كل رقم يستقبل المكالمات ورسائل واتساب)
  // intl: الرقم بالصيغة الدولية بدون + أو مسافات — display: طريقة عرضه
  numbers: [
    { intl: "17089632552", display: "+1 (708) 963-2552" },
    { intl: "17089402929", display: "+1 (708) 940-2929" },
    { intl: "13312133768", display: "+1 (331) 213-3768" },
    { intl: "17089532244", display: "+1 (708) 953-2244" },
  ],
  email: "info@greentravel.us",
  // اختياري: رابط يستقبل طلبات "احجز الآن" (مثل Formspree أو نموذج Netlify). إن تُرك فارغاً تُرسل الطلبات عبر واتساب.
  bookingEndpoint: "",
};

const AIRPORTS = [
  // الخليج والشرق الأوسط
  "الرياض (RUH)", "جدة (JED)", "الدمام (DMM)", "المدينة المنورة (MED)", "أبها (AHB)", "الطائف (TIF)", "تبوك (TUU)", "القصيم (ELQ)", "حائل (HAS)", "جازان (GIZ)", "العُلا (ULH)", "نيوم (NUM)",
  "دبي (DXB)", "أبوظبي (AUH)", "الشارقة (SHJ)", "الدوحة (DOH)", "الكويت (KWI)", "البحرين (BAH)", "مسقط (MCT)", "صلالة (SLL)",
  "عمّان (AMM)", "بيروت (BEY)", "القاهرة (CAI)", "الإسكندرية (HBE)", "شرم الشيخ (SSH)", "الغردقة (HRG)", "بغداد (BGW)", "أربيل (EBL)", "الخرطوم (KRT)", "الدار البيضاء (CMN)", "مراكش (RAK)", "تونس (TUN)", "الجزائر (ALG)",
  // أوروبا وتركيا
  "إسطنبول (IST)", "إسطنبول صبيحة (SAW)", "أنطاليا (AYT)", "طرابزون (TZX)", "لندن (LHR)", "مانشستر (MAN)", "باريس (CDG)", "نيس (NCE)", "فرانكفورت (FRA)", "ميونخ (MUC)", "أمستردام (AMS)", "روما (FCO)", "ميلانو (MXP)", "مدريد (MAD)", "برشلونة (BCN)", "فيينا (VIE)", "زيورخ (ZRH)", "جنيف (GVA)", "تبليسي (TBS)", "باكو (GYD)", "سراييفو (SJJ)",
  // آسيا
  "كوالالمبور (KUL)", "جاكرتا (CGK)", "دنباسار - بالي (DPS)", "بانكوك (BKK)", "بوكيت (HKT)", "سنغافورة (SIN)", "ماليه (MLE)", "طوكيو (HND)", "سيول (ICN)", "كولومبو (CMB)", "دلهي (DEL)", "مومباي (BOM)", "إسلام آباد (ISB)", "كراتشي (KHI)", "مانيلا (MNL)",
  // الأمريكتان وأستراليا وأفريقيا
  "نيويورك (JFK)", "واشنطن (IAD)", "لوس أنجلوس (LAX)", "شيكاغو (ORD)", "هيوستن (IAH)", "تورونتو (YYZ)", "مونتريال (YUL)", "سيدني (SYD)", "ملبورن (MEL)", "جوهانسبرغ (JNB)", "نيروبي (NBO)", "زنجبار (ZNZ)", "أديس أبابا (ADD)",
];

const $ = (s, ctx = document) => ctx.querySelector(s);
const $$ = (s, ctx = document) => [...ctx.querySelectorAll(s)];
const waLink = (text, intl = CONFIG.numbers[0].intl) => `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
const waIcon = '<svg class="i"><use href="#i-whatsapp"/></svg>';
const waButtons = (text) =>
  CONFIG.numbers
    .map((n) => `<a class="wa-num" href="${waLink(text, n.intl)}" target="_blank" rel="noopener">${waIcon}<span dir="ltr">${n.display}</span></a>`)
    .join("");
// Email option shown next to WhatsApp/phone; opens the visitor's mail app with the request pre-filled
const mailLink = (subject, body) => `mailto:${CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
const mailBlock = (id, subject, body) =>
  `<div class="mail-opt" id="${id}"><p class="call-list__t">${T("أو راسلنا على البريد الإلكتروني", "Or email us")}</p>
    <a class="mail-btn" href="${mailLink(subject, body)}"><svg class="i"><use href="#i-mail"/></svg><span dir="ltr">${CONFIG.email}</span></a></div>`;
const putMail = (afterEl, id, subject, body) => {
  const old = document.getElementById(id);
  if (old) old.remove();
  const anchor = afterEl.parentNode.querySelector("#modalCallList") || afterEl;
  anchor.insertAdjacentHTML("afterend", mailBlock(id, subject, body));
};
const toArabicDate = (v) => {
  if (!v) return "";
  const d = new Date(v.length === 7 ? v + "-01" : v);
  if (isNaN(d)) return v;
  const opts = v.length === 7 ? { year: "numeric", month: "long" } : { weekday: "short", day: "numeric", month: "long", year: "numeric" };
  return d.toLocaleDateString(I18N.locale, opts);
};

document.documentElement.classList.remove("no-js");

/* ---------- Config injection ---------- */
function applyConfig() {
  const first = CONFIG.numbers[0];
  $$('[data-config="phone"]').forEach((el) => (el.textContent = first.display));
  $$('[data-config="phone-link"]').forEach((el) => (el.href = `tel:+${first.intl}`));
  $$('[data-config="email"]').forEach((el) => (el.textContent = CONFIG.email));
  $$('[data-config="email-link"]').forEach((el) => (el.href = `mailto:${CONFIG.email}`));

  // Contact section: every number can be called or messaged on WhatsApp
  const list = $("#numbersList");
  if (list) {
    list.innerHTML = CONFIG.numbers
      .map(
        (n) => `<div class="num-row"><a class="num-row__tel" href="tel:+${n.intl}" dir="ltr">${n.display}</a>
          <span class="num-row__actions"><a class="chip-btn" href="tel:+${n.intl}" aria-label="${T("اتصال", "Call")} ${n.display}"><svg class="i"><use href="#i-phone"/></svg>${T("اتصال", "Call")}</a>
          <a class="chip-btn chip-btn--wa" href="${waLink(T("مرحباً، أرغب في حجز رحلة", "Hello, I'd like to book a trip"), n.intl)}" target="_blank" rel="noopener" aria-label="WhatsApp ${n.display}">${waIcon}${T("واتساب", "WhatsApp")}</a></span></div>`
      )
      .join("");
  }

  // Any other WhatsApp button opens a picker with all numbers
  $$("[data-whatsapp]").forEach((el) => {
    el.href = waLink(el.dataset.whatsapp);
    el.addEventListener("click", (e) => {
      e.preventDefault();
      openWaPicker(el.dataset.whatsapp);
    });
  });
  $("#year").textContent = new Date().getFullYear();
}

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("is-visible"), 3200);
}

/* ---------- Header / nav ---------- */
function initHeader() {
  const header = $("#header");
  const toTop = $("#toTop");
  const burger = $("#burger");
  const nav = $("#nav");

  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle("is-scrolled", y > 10);
    toTop.classList.toggle("is-visible", y > 700);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  toTop.addEventListener("click", () => window.scrollTo({ top: 0 }));

  const closeNav = () => {
    nav.classList.remove("is-open");
    burger.setAttribute("aria-expanded", "false");
    burger.setAttribute("aria-label", T("فتح القائمة", "Open menu"));
  };
  burger.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? T("إغلاق القائمة", "Close menu") : T("فتح القائمة", "Open menu"));
  });
  $$("a", nav).forEach((a) => a.addEventListener("click", closeNav));
  document.addEventListener("keydown", (e) => e.key === "Escape" && closeNav());

  // Active section highlight
  const links = $$(".nav ul a");
  const sections = links.map((a) => $(a.getAttribute("href"))).filter(Boolean);
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          links.forEach((l) => l.classList.toggle("is-active", l.getAttribute("href") === "#" + en.target.id));
        }
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  sections.forEach((s) => spy.observe(s));
}

/* ---------- Search widget ---------- */
function initSearch() {
  // Tabs
  const tabs = $$(".search__tab");
  const panels = $$(".search__panel");
  const openTab = (name) => {
    tabs.forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", String(on));
    });
    panels.forEach((p) => p.classList.toggle("is-active", p.dataset.panel === name));
  };
  tabs.forEach((t) => t.addEventListener("click", () => openTab(t.dataset.tab)));
  $$("[data-open-tab]").forEach((a) => a.addEventListener("click", () => openTab(a.dataset.openTab)));

  // Dates: min today, return >= depart
  const today = new Date();
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const todayIso = iso(today);
  $$('input[type="date"]').forEach((i) => (i.min = todayIso));
  const linkDates = (a, b) => {
    if (!a || !b) return;
    a.addEventListener("change", () => {
      b.min = a.value || todayIso;
      if (b.value && b.value < a.value) b.value = a.value;
    });
  };
  linkDates($("#depart"), $("#return"));
  linkDates($("#hin"), $("#hout"));

  // Trip type
  const returnField = $("#returnField");
  $$('input[name="trip"]').forEach((r) =>
    r.addEventListener("change", () => {
      const oneway = r.value === "oneway" && r.checked;
      returnField.classList.toggle("is-disabled", oneway);
      $("#return").disabled = oneway;
      if (r.value === "multi" && r.checked) toast(T("للوجهات المتعددة أدخل الوجهة الأولى وسيكمل معك المستشار باقي المسارات", "For multi-city trips, enter the first leg and your advisor will arrange the rest"));
    })
  );

  // Swap
  $("#swap").addEventListener("click", () => {
    const f = $("#from"), t = $("#to");
    [f.value, t.value] = [t.value, f.value];
    [f.dataset.code, t.dataset.code] = [t.dataset.code || "", f.dataset.code || ""];
    if (!f.dataset.code) delete f.dataset.code;
    if (!t.dataset.code) delete t.dataset.code;
  });

  // Passengers
  const paxBtn = $("#paxBtn"), panel = $("#paxPanel");
  const pax = { adults: 1, children: 0, infants: 0 };
  const renderPax = () => {
    const parts = [`${pax.adults} ${pax.adults === 1 ? T("بالغ", "adult") : T("بالغين", "adults")}`];
    if (pax.children) parts.push(`${pax.children} ${pax.children === 1 ? T("طفل", "child") : T("أطفال", "children")}`);
    if (pax.infants) parts.push(`${pax.infants} ${pax.infants === 1 ? T("رضيع", "infant") : T("رضّع", "infants")}`);
    $("#paxLabel").textContent = parts.join(T("، ", ", "));
    $$(".pax__row", panel).forEach((row) => {
      const type = row.dataset.type;
      $("output", row).textContent = pax[type];
      const total = pax.adults + pax.children;
      $('[data-op="-"]', row).disabled = type === "adults" ? pax.adults <= 1 : pax[type] <= 0;
      $('[data-op="+"]', row).disabled = type === "infants" ? pax.infants >= pax.adults : total >= 9;
    });
  };
  const togglePax = (open) => {
    panel.hidden = !open;
    paxBtn.setAttribute("aria-expanded", String(open));
  };
  paxBtn.addEventListener("click", () => togglePax(panel.hidden));
  $("#paxDone").addEventListener("click", () => togglePax(false));
  document.addEventListener("click", (e) => {
    if (!panel.hidden && !e.target.closest(".field--pax")) togglePax(false);
  });
  panel.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-op]");
    if (!btn) return;
    const type = btn.closest(".pax__row").dataset.type;
    pax[type] += btn.dataset.op === "+" ? 1 : -1;
    if (pax.infants > pax.adults) pax.infants = pax.adults;
    renderPax();
  });
  renderPax();

  // Destination cards prefill "to"
  $$(".dest[data-to]").forEach((card) =>
    card.addEventListener("click", () => {
      openTab("flights");
      if (window.GTFlights) window.GTFlights.setAirport("#to", card.dataset.to);
      else { $("#to").value = card.dataset.to; delete $("#to").dataset.code; }
      setTimeout(() => $("#departBtn") && $("#departBtn").focus({ preventScroll: true }), 600);
    })
  );

  // Submit handlers
  const cabinNames = { economy: T("الدرجة السياحية", "Economy"), premium: T("السياحية الممتازة", "Premium economy"), business: T("رجال الأعمال", "Business"), first: T("الدرجة الأولى", "First") };
  const tripNames = { round: T("ذهاب وعودة", "Round trip"), oneway: T("ذهاب فقط", "One way"), multi: T("وجهات متعددة", "Multi-city") };

  panels.forEach((form) =>
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!validate(form)) return toast(T("يرجى تعبئة الحقول المطلوبة", "Please fill in the required fields"));
      const d = Object.fromEntries(new FormData(form));
      let title, rows;
      switch (form.dataset.panel) {
        case "flights":
          if (window.GTFlights) {
            window.GTFlights.search(d, pax);
            return;
          }
          if (d.from && d.from === d.to) return toast(T("مدينة المغادرة والوصول متطابقتان", "Origin and destination are the same"));
          title = T("طلب حجز طيران", "Flight booking request");
          rows = [
            [T("المسار", "Route"), `${d.from} ${T("←", "→")} ${d.to}`],
            [T("نوع الرحلة", "Trip type"), tripNames[d.trip]],
            [T("المغادرة", "Depart"), toArabicDate(d.depart)],
            d.trip !== "oneway" && d.return ? [T("العودة", "Return"), toArabicDate(d.return)] : null,
            [T("المسافرون", "Travelers"), $("#paxLabel").textContent],
            [T("الدرجة", "Cabin"), cabinNames[d.cabin]],
          ];
          break;
        case "hotels":
          title = T("طلب حجز فندق", "Hotel booking request");
          rows = [[T("الوجهة", "Destination"), d.city], [T("الوصول", "Check-in"), toArabicDate(d.checkin)], [T("المغادرة", "Check-out"), toArabicDate(d.checkout)], [T("الغرف", "Rooms"), d.rooms]];
          break;
        case "visa":
          title = T("طلب تأشيرة", "Visa request");
          rows = [[T("الدولة", "Country"), d.country], [T("النوع", "Type"), d.type], [T("الجنسية", "Nationality"), d.nationality], [T("عدد المتقدمين", "Applicants"), d.applicants]];
          break;
      }
      openModal(title, rows.filter(Boolean));
    })
  );
}

/* ---------- Validation ---------- */
function validate(form) {
  let ok = true;
  $$("[required]", form).forEach((el) => {
    const wrap = el.closest(".field") || el.closest(".consent");
    let valid = el.type === "checkbox" ? el.checked : el.value.trim() !== "";
    if (valid && el.type === "email" && el.value) valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value);
    if (valid && el.type === "tel") valid = /^[+\d\s()-]{7,}$/.test(el.value);
    wrap && wrap.classList.toggle("is-invalid", !valid);
    if (!valid && ok) el.focus();
    ok = ok && valid;
  });
  return ok;
}
document.addEventListener("input", (e) => {
  const wrap = e.target.closest(".is-invalid");
  if (wrap) wrap.classList.remove("is-invalid");
});

/* ---------- Modal ---------- */
let lastFocus;
function openModal(title, rows) {
  const modal = $("#modal");
  lastFocus = document.activeElement;
  $("#modalTitle").textContent = title;
  $("#modalSummary").innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${escapeHtml(v || "—")}</dd>`).join("");
  const msg = T(`مرحباً، أرغب في ${title}:\n`, `Hello, I'd like to make a ${title.toLowerCase()}:\n`, `Hola, me gustaría hacer una ${title.toLowerCase()}:\n`, `Bonjour, je souhaite faire une ${title.toLowerCase()} :\n`) + rows.map(([k, v]) => `• ${k}: ${v}`).join("\n");
  $("#modalWaList").innerHTML = waButtons(msg);
  // Reset extras that "book via agent" may have added on a previous opening
  const extra = $("#modalCallList");
  if (extra) extra.remove();
  const note = $("#modal .modal__note");
  note.dataset.default = note.dataset.default || note.textContent;
  note.textContent = note.dataset.default;
  putMail($("#modalWaList"), "modalMail", `${title} — Green Travel`, msg);
  $("#modalForm").onclick = () => {
    $("#cMsg").value = rows.map(([k, v]) => `${k}: ${v}`).join("\n");
  };
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  $(".modal__close", modal).focus();
}
function closeModal() {
  $("#modal").hidden = true;
  document.body.style.overflow = "";
  lastFocus && lastFocus.focus({ preventScroll: true });
}
/* ---------- WhatsApp number picker ---------- */
let pickerFocus;
function openWaPicker(text) {
  const p = $("#waPicker");
  pickerFocus = document.activeElement;
  $("#waPickerList").innerHTML = waButtons(text);
  putMail($("#waPickerList"), "pickerMail", T("استفسار", "Inquiry") + " — Green Travel", text);
  p.hidden = false;
  document.body.style.overflow = "hidden";
  $(".wa-num", p).focus();
}
function closeWaPicker() {
  $("#waPicker").hidden = true;
  if ($("#modal").hidden) document.body.style.overflow = "";
  pickerFocus && pickerFocus.focus({ preventScroll: true });
}
function initModal() {
  $$("#modal [data-close]").forEach((el) => el.addEventListener("click", closeModal));
  $$("#waPicker [data-close]").forEach((el) => el.addEventListener("click", closeWaPicker));
  $("#waPickerList").addEventListener("click", (e) => e.target.closest(".wa-num") && setTimeout(closeWaPicker, 300));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!$("#waPicker").hidden) return closeWaPicker();
    if (!$("#modal").hidden) closeModal();
  });

  // "Book" buttons on offers
  $$("[data-book]").forEach((btn) =>
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const card = btn.closest(".offer");
      const price = card ? $(".price b", card)?.textContent + " " + ($(".price span", card)?.textContent || "") : "";
      openModal(T("حجز عرض", "Booking request"), [[T("العرض", "Offer"), btn.dataset.book], price ? [T("السعر", "Price"), price.trim()] : null].filter(Boolean));
    })
  );
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ---------- Offers filter ---------- */
function initFilters() {
  const chips = $$(".chip");
  const offers = $$(".offer");
  chips.forEach((chip) =>
    chip.addEventListener("click", () => {
      chips.forEach((c) => c.classList.toggle("is-active", c === chip));
      const f = chip.dataset.filter;
      offers.forEach((o) => {
        const show = f === "all" || o.dataset.cat.split(" ").includes(f);
        o.classList.toggle("is-hidden", !show);
        if (show) o.classList.add("is-in");
      });
    })
  );
}

/* ---------- Destinations slider ---------- */
function initSlider() {
  const track = $("#destTrack");
  const step = () => track.querySelector(".dest").getBoundingClientRect().width + 20;
  // In RTL, "next" visually moves toward the left (negative scrollLeft)
  $$("[data-slide]").forEach((b) =>
    b.addEventListener("click", () => {
      const dir = (b.dataset.slide === "next" ? -1 : 1) * (I18N.en ? -1 : 1);
      track.scrollBy({ left: dir * step(), behavior: "smooth" });
    })
  );
}

/* ---------- Counters ---------- */
function initCounters() {
  const fmt = new Intl.NumberFormat("en-US");
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        const target = +el.dataset.count;
        const start = performance.now();
        const dur = 1600;
        const tick = (now) => {
          const p = Math.min((now - start) / dur, 1);
          el.textContent = fmt.format(Math.round(target * (1 - Math.pow(1 - p, 3))));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        io.unobserve(el);
      }),
    { threshold: 0.5 }
  );
  $$("[data-count]").forEach((el) => io.observe(el));
}

/* ---------- Reveal ---------- */
function initReveal() {
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add("is-in");
          io.unobserve(en.target);
        }
      }),
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  $$(".reveal").forEach((el, i) => {
    el.style.transitionDelay = `${(i % 4) * 70}ms`;
    io.observe(el);
  });
}

/* ---------- Marquee duplicate for seamless loop ---------- */
function initMarquee() {
  const track = $(".marquee__track");
  track.innerHTML += track.innerHTML;
  [...track.children].slice(track.children.length / 2).forEach((s) => s.setAttribute("aria-hidden", "true"));
}

/* ---------- Contact & newsletter ---------- */
function initForms() {
  const form = $("#contactForm");
  const status = $(".form-status", form);
  const summary = () => {
    const d = Object.fromEntries(new FormData(form));
    return T(`مرحباً، أنا ${d.name}\nالجوال: ${d.phone}${d.email ? `\nالبريد: ${d.email}` : ""}\nالخدمة: ${d.service}\n${d.message || ""}`, `Hello, my name is ${d.name}\nMobile: ${d.phone}${d.email ? `\nEmail: ${d.email}` : ""}\nService: ${d.service}\n${d.message || ""}`, `Hola, mi nombre es ${d.name}\nCelular: ${d.phone}${d.email ? `\nCorreo: ${d.email}` : ""}\nServicio: ${d.service}\n${d.message || ""}`, `Bonjour, je m'appelle ${d.name}\nMobile : ${d.phone}${d.email ? `\nE-mail : ${d.email}` : ""}\nService : ${d.service}\n${d.message || ""}`).trim();
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.className = "form-status";
    if (!validate(form)) {
      status.textContent = T("يرجى التحقق من الحقول المطلوبة.", "Please check the required fields.");
      status.classList.add("err");
      return;
    }
    const btn = $('button[type="submit"]', form);
    btn.disabled = true;
    btn.textContent = T("جارٍ الإرسال…", "Sending…");
    // ربط النموذج بخدمة استقبال (Formspree/Netlify Forms/خادمكم) عبر data-endpoint على الوسم <form>
    const endpoint = form.dataset.endpoint;
    try {
      if (endpoint) {
        const res = await fetch(endpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error();
      } else {
        await new Promise((r) => setTimeout(r, 700));
      }
      status.textContent = T("تم استلام طلبك بنجاح! سيتواصل معك مستشار السفر قريباً.", "Request received! A travel advisor will contact you shortly.");
      status.classList.add("ok");
      form.reset();
    } catch {
      status.textContent = T("تعذر الإرسال، يرجى المحاولة مجدداً أو التواصل عبر واتساب.", "Couldn't send. Please try again or contact us on WhatsApp.");
      status.classList.add("err");
    } finally {
      btn.disabled = false;
      btn.textContent = T("إرسال الطلب", "Send request");
    }
  });

  $("#sendWa").addEventListener("click", () => {
    const name = $("#cName"), phone = $("#cPhone");
    if (!name.value.trim() || !phone.value.trim()) {
      validate(form);
      return toast(T("أدخل اسمك ورقم جوالك أولاً", "Enter your name and mobile number first"));
    }
    openWaPicker(summary());
  });

  $("#newsletter").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("#nlEmail");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value)) {
      input.focus();
      return toast(T("يرجى إدخال بريد إلكتروني صحيح", "Please enter a valid email address"));
    }
    input.value = "";
    toast(T("شكراً لاشتراكك! ستصلك أحدث العروض قريباً", "Thanks for subscribing! Our latest deals are on the way"));
  });
}

/* ---------- Boot ---------- */
document.addEventListener("DOMContentLoaded", () => {
  // Each part is optional so the same script also runs on pages that only have some sections (e.g. b2b.html)
  [applyConfig, initHeader, initSearch, initModal, initFilters, initSlider, initCounters, initReveal, initMarquee, initForms].forEach((fn) => {
    try { fn(); } catch (e) { /* section not on this page */ }
  });
});
