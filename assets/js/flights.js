/* =========================================================
   Green Travel — airport autocomplete + flight results
   - Autocomplete over every airport with scheduled service (assets/data/airports.json)
   - Results view with estimated fares, filters and sorting.
     Fares are estimates computed in the browser (distance, cabin, dates, passengers);
     the agent confirms the final price before ticketing.
   ========================================================= */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- Arabic city names for common airports ---------- */
  const AR = {};
  (typeof AIRPORTS !== "undefined" ? AIRPORTS : []).forEach((s) => {
    const m = s.match(/^(.*) \(([A-Z]{3})\)$/);
    if (m) AR[m[2]] = m[1];
  });
  Object.assign(AR, {
    ORD: "شيكاغو أوهير", MDW: "شيكاغو ميدواي", DTW: "ديترويت", JFK: "نيويورك", LGA: "نيويورك لاغوارديا", EWR: "نيوارك",
    IAD: "واشنطن دالاس", DCA: "واشنطن ريغان", BWI: "بالتيمور", LAX: "لوس أنجلوس", SFO: "سان فرانسيسكو", SJC: "سان خوسيه",
    SAN: "سان دييغو", SEA: "سياتل", IAH: "هيوستن", HOU: "هيوستن هوبي", DFW: "دالاس", DAL: "دالاس لوف فيلد", MIA: "ميامي",
    FLL: "فورت لودرديل", MCO: "أورلاندو", TPA: "تامبا", ATL: "أتلانتا", BOS: "بوسطن", PHL: "فيلادلفيا", CLT: "شارلوت",
    DEN: "دنفر", LAS: "لاس فيغاس", PHX: "فينيكس", MSP: "مينيابوليس", STL: "سانت لويس", MKE: "ميلووكي", IND: "إنديانابوليس",
    CLE: "كليفلاند", CMH: "كولومبوس", PIT: "بيتسبرغ", BNA: "ناشفيل", AUS: "أوستن", SAT: "سان أنطونيو", SLC: "سولت ليك سيتي",
    PDX: "بورتلاند", HNL: "هونولولو", YVR: "فانكوفر", YYC: "كالغاري", YOW: "أوتاوا", MEX: "مكسيكو سيتي", CUN: "كانكون",
    GRU: "ساو باولو", EZE: "بوينس آيرس", BOG: "بوغوتا", LIM: "ليما",
    SAH: "صنعاء", ADE: "عدن", BEN: "بنغازي", MJI: "طرابلس", DAM: "دمشق", ALP: "حلب", BSR: "البصرة", NJF: "النجف",
    ISU: "السليمانية", NKC: "نواكشوط", PZU: "بورتسودان", LXR: "الأقصر", ASW: "أسوان", YNB: "ينبع", ORN: "وهران",
    CZL: "قسنطينة", AGA: "أغادير", FEZ: "فاس", TNG: "طنجة", DJE: "جربة", HBE: "الإسكندرية", SPX: "سفنكس", RKT: "رأس الخيمة",
    DWC: "دبي آل مكتوم", KHI: "كراتشي", LHE: "لاهور", DAC: "دكا", KTM: "كاتماندو", HKG: "هونغ كونغ", PEK: "بكين",
    PKX: "بكين داشينغ", PVG: "شنغهاي", CAN: "قوانغتشو", NRT: "طوكيو ناريتا", KIX: "أوساكا", LGW: "لندن غاتويك",
    STN: "لندن ستانستد", ORY: "باريس أورلي", BRU: "بروكسل", CPH: "كوبنهاغن", ARN: "ستوكهولم", OSL: "أوسلو", HEL: "هلسنكي",
    DUB: "دبلن", LIS: "لشبونة", ATH: "أثينا", PRG: "براغ", BUD: "بودابست", WAW: "وارسو", BER: "برلين", DUS: "دوسلدورف",
    HAM: "هامبورغ", SVO: "موسكو", ESB: "أنقرة", ADB: "إزمير", BJV: "بودروم", DLM: "دالامان", JNB: "جوهانسبرغ", CPT: "كيب تاون",
    LOS: "لاغوس", ACC: "أكرا", DKR: "داكار", MBA: "مومباسا", DAR: "دار السلام", EBB: "عنتيبي", MRU: "موريشيوس", SEZ: "سيشل",
    AKL: "أوكلاند", BNE: "بريزبن", PER: "بيرث", CEB: "سيبو", SGN: "هو تشي منه", HAN: "هانوي", PNH: "بنوم بنه",
    MLE: "ماليه", CMB: "كولومبو", BLR: "بنغالور", HYD: "حيدر أباد", MAA: "تشيناي", COK: "كوتشي", TRV: "تريفاندروم",
  });

  /* ---------- Text helpers ---------- */
  const norm = (s) =>
    String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[ً-ْـ]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let regionAr, regionEn;
  try { regionAr = new Intl.DisplayNames(["ar"], { type: "region" }); regionEn = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) {}
  const countryAr = (cc) => { try { return regionAr ? regionAr.of(cc) : cc; } catch (e) { return cc; } };
  const countryEn = (cc) => { try { return regionEn ? regionEn.of(cc) : cc; } catch (e) { return cc; } };

  /* ---------- Airport data ---------- */
  let DB = null, BY = {}, loading = null;
  function loadAirports() {
    if (DB) return Promise.resolve(DB);
    if (!loading) {
      loading = fetch("assets/data/airports.json")
        .then((r) => { if (!r.ok) throw new Error("airports"); return r.json(); })
        .then((rows) => {
          DB = rows.map(([code, name, city, cc, lat, lon, rank, cont]) => {
            const ar = AR[code] || "";
            const car = countryAr(cc), cen = countryEn(cc);
            return { code, name, city, cc, lat, lon, rank, cont, ar, car, cen,
              kCode: code.toLowerCase(), kAr: norm(ar), kCity: norm(city), kCountry: norm(car) + " " + norm(cen), kAll: norm([name, city, ar, car, cen].join(" ")) };
          });
          DB.forEach((a) => (BY[a.code] = a));
          return DB;
        })
        .catch((e) => { loading = null; throw e; });
    }
    return loading;
  }
  const EN = !!(window.I18N && I18N.en);
  const cname = (a) => (EN ? a.city || a.name : a.ar || a.city || a.name);
  const country = (a) => (EN ? a.cen : a.car);
  const label = (a) => `${cname(a)} (${a.code})`;
  const POPULAR = ["ORD", "JFK", "DTW", "IAD", "LAX", "IAH", "DFW", "DXB", "DOH", "IST", "CAI", "AMM", "JED", "RUH", "MED", "LHR", "CDG", "KRT", "BGW", "BEY"];

  // Main international gateways in North America (foreign carriers fly long-haul only to these)
  const NA_GW = new Set(["ORD", "JFK", "EWR", "IAD", "IAH", "LAX", "SFO", "DFW", "ATL", "BOS", "MIA", "SEA", "DTW", "PHL", "MCO", "DEN", "YYZ", "YUL", "YVR", "MEX"]);
  let MAJOR = null;
  const isMajor = (code) => {
    if (!MAJOR) MAJOR = new Set([...POPULAR, ...NA_GW, ...CARRIERS.flatMap((c) => c.hubs), "CAI", "CMN", "TUN", "ALG", "KWI", "BAH", "MCT", "SIN", "HKG", "BKK", "KUL", "DEL", "BOM", "NBO", "ADD", "JNB", "SYD", "GRU", "LGW", "MAN", "FCO", "MAD", "BCN"]);
    return MAJOR.has(code);
  };

  function searchAirports(q) {
    const qn = norm(q).trim();
    if (!qn) return { title: T("وجهات شائعة", "Popular destinations"), list: POPULAR.map((c) => BY[c]).filter(Boolean) };
    const words = qn.split(/\s+/);
    const scored = [];
    for (const a of DB) {
      let s = 0;
      if (a.kCode === qn) s = 1000;
      else if (a.kAr && a.kAr.startsWith(qn)) s = 650;
      else if (a.kCity.startsWith(qn)) s = 560;
      else if (a.kCountry.split(" ").some((w) => w.startsWith(qn)) || a.kCountry.startsWith(qn)) s = 320;
      else if (words.every((w) => a.kAll.includes(w))) s = a.kAll.split(/[\s/,-]+/).some((w) => w.startsWith(words[0])) ? 220 : 120;
      else if (qn.length === 3 && a.kCode.startsWith(qn.slice(0, 2))) s = 0;
      if (s > 0) scored.push([s - a.rank * 45 + (isMajor(a.code) ? 70 : 0), a]);
    }
    scored.sort((x, y) => y[0] - x[0]);
    const list = scored.slice(0, 40).map((x) => x[1]);
    const countryHit = list.length && scored[0][0] < 400 && scored[0][0] >= 230;
    return { title: countryHit ? T(`مطارات ${list[0].car}`, `Airports in ${list[0].cen}`, `Aeropuertos en ${list[0].cen}`, `Aéroports : ${list[0].cen}`) : "", list };
  }

  /* ---------- Autocomplete widget ---------- */
  function attachAutocomplete(input) {
    const field = input.closest(".field");
    const box = document.createElement("div");
    box.className = "ac";
    box.id = input.id + "-ac";
    box.setAttribute("role", "listbox");
    box.hidden = true;
    field.appendChild(box);
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", box.id);
    input.setAttribute("aria-expanded", "false");
    let items = [], active = -1;

    const close = () => { box.hidden = true; input.setAttribute("aria-expanded", "false"); active = -1; };
    const choose = (a) => {
      input.value = label(a);
      input.dataset.code = a.code;
      close();
      field.classList.remove("is-invalid");
      input.dispatchEvent(new CustomEvent("airport-chosen", { bubbles: true }));
    };
    const render = () => {
      const { title, list } = searchAirports(input.value);
      items = list;
      active = list.length ? 0 : -1;
      if (!list.length) {
        box.innerHTML = `<p class="ac__empty">${T("لم نجد مطاراً بهذا الاسم. جرّب اسم المدينة أو الدولة أو رمز المطار (مثل ORD)، أو اكتب لنا على واتساب ونحجز لك.", "No airport found. Try a city, country or airport code (e.g. ORD), or message us on WhatsApp and we'll book it for you.")}</p>`;
      } else {
        box.innerHTML = (title ? `<p class="ac__title">${esc(title)}</p>` : "") +
          `<ul>${list.map((a, i) => `<li role="option" id="${box.id}-${i}" data-i="${i}" class="${i === 0 ? "is-active" : ""}" aria-selected="${i === 0}">
            <b class="ac__code">${a.code}</b>
            <span class="ac__text"><span class="ac__city">${esc(cname(a))}${!EN && a.ar && a.city ? ` <small dir="ltr">${esc(a.city)}</small>` : ""}</span>
            <small class="ac__sub"><span dir="ltr">${esc(a.name)}</span> · ${esc(country(a))}</small></span>
            ${isMajor(a.code) ? `<span class="ac__tag">${T("رئيسي", "Major")}</span>` : ""}</li>`).join("")}</ul>`;
      }
      box.hidden = false;
      input.setAttribute("aria-expanded", "true");
      input.setAttribute("aria-activedescendant", active >= 0 ? `${box.id}-0` : "");
    };
    const move = (d) => {
      if (!items.length) return;
      const lis = $$("li", box);
      lis[active]?.classList.remove("is-active");
      lis[active]?.setAttribute("aria-selected", "false");
      active = (active + d + items.length) % items.length;
      lis[active].classList.add("is-active");
      lis[active].setAttribute("aria-selected", "true");
      lis[active].scrollIntoView({ block: "nearest" });
      input.setAttribute("aria-activedescendant", lis[active].id);
    };
    const open = () => {
      loadAirports().then(render).catch(() => {
        box.innerHTML = `<p class="ac__empty">${T("تعذّر تحميل قائمة المطارات. اكتب رمز المطار المكوّن من 3 أحرف (مثل ORD).", "Couldn't load the airport list. Type the 3-letter airport code (e.g. ORD).")}</p>`;
        box.hidden = false;
      });
    };
    input.addEventListener("focus", () => { if (!input.dataset.code) open(); });
    input.addEventListener("click", () => { if (box.hidden) open(); });
    input.addEventListener("input", () => { delete input.dataset.code; open(); });
    input.addEventListener("keydown", (e) => {
      if (box.hidden && (e.key === "ArrowDown" || e.key === "ArrowUp")) { open(); return; }
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter" && !box.hidden && active >= 0) { e.preventDefault(); choose(items[active]); }
      else if (e.key === "Escape" && !box.hidden) { e.stopPropagation(); close(); }
      else if (e.key === "Tab" && !box.hidden && active >= 0 && input.value.trim() && !input.dataset.code) choose(items[active]);
    });
    // Choose on a tap, not on the first touch, so a finger can scroll the list on phones.
    let press = null;
    box.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") e.preventDefault(); // keep the input focused for mouse users
      press = { x: e.clientX, y: e.clientY, li: e.target.closest("li[data-i]") };
    });
    box.addEventListener("pointermove", (e) => {
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) press.li = null; // it is a scroll
    });
    box.addEventListener("pointerup", (e) => {
      const p = press; press = null;
      if (p && p.li && p.li === e.target.closest("li[data-i]")) choose(items[+p.li.dataset.i]);
    });
    box.addEventListener("pointercancel", () => { press = null; }); // the browser took the touch for scrolling
    input.addEventListener("blur", () => setTimeout(() => { if (!press && !box.matches(":hover")) close(); }, 150));
    // On phones the input loses focus while the list scrolls: close only on a touch outside the field
    document.addEventListener("pointerdown", (e) => { if (!box.hidden && !field.contains(e.target)) close(); });
  }

  function resolveAirport(input) {
    if (!DB) return null;
    if (input.dataset.code && BY[input.dataset.code]) return BY[input.dataset.code];
    const v = input.value.trim();
    const m = v.match(/\(([A-Za-z]{3})\)\s*$/) || v.match(/^([A-Za-z]{3})$/);
    if (m && BY[m[1].toUpperCase()]) return BY[m[1].toUpperCase()];
    if (v) { const r = searchAirports(v).list; if (r.length === 1 || (r.length && norm(r[0].ar) === norm(v))) return r[0]; }
    return null;
  }

  /* ---------- Fare engine (estimates) ---------- */
  const AIRLINE_EN = {
    EK: "Emirates", QR: "Qatar Airways", EY: "Etihad Airways", TK: "Turkish Airlines", SV: "Saudia", XY: "flynas", FZ: "flydubai",
    MS: "EgyptAir", RJ: "Royal Jordanian", GF: "Gulf Air", WY: "Oman Air", KU: "Kuwait Airways", ME: "Middle East Airlines",
    AT: "Royal Air Maroc", TU: "Tunisair", AH: "Air Algérie", PC: "Pegasus Airlines", LH: "Lufthansa", AF: "Air France", KL: "KLM",
    BA: "British Airways", IB: "Iberia", LX: "SWISS", OS: "Austrian Airlines", AA: "American Airlines", UA: "United Airlines",
    DL: "Delta Air Lines", WN: "Southwest Airlines", AC: "Air Canada", SQ: "Singapore Airlines", CX: "Cathay Pacific", QF: "Qantas",
    AI: "Air India", ET: "Ethiopian Airlines", KQ: "Kenya Airways", PK: "PIA",
  };
  const CARRIERS = [
    ["EK", "طيران الإمارات", "AE", ["DXB"], "#D71921", 1.12, "full"], ["QR", "الخطوط القطرية", "QA", ["DOH"], "#5C0D34", 1.1, "full"],
    ["EY", "الاتحاد للطيران", "AE", ["AUH"], "#BD8B13", 1.05, "full"], ["TK", "الخطوط التركية", "TR", ["IST"], "#C70A0C", 0.98, "full"],
    ["SV", "الخطوط السعودية", "SA", ["JED", "RUH"], "#026938", 1.0, "full"], ["XY", "طيران ناس", "SA", ["RUH", "JED"], "#1B2D5B", 0.7, "low"],
    ["FZ", "فلاي دبي", "AE", ["DXB"], "#1A3D6E", 0.74, "low"], ["MS", "مصر للطيران", "EG", ["CAI"], "#00265D", 0.92, "full"],
    ["RJ", "الملكية الأردنية", "JO", ["AMM"], "#7A1E3B", 0.95, "full"], ["GF", "طيران الخليج", "BH", ["BAH"], "#AE8F4E", 0.96, "full"],
    ["WY", "الطيران العُماني", "OM", ["MCT"], "#8C6E3D", 0.98, "full"], ["KU", "الخطوط الكويتية", "KW", ["KWI"], "#0B4EA2", 0.95, "full"],
    ["ME", "طيران الشرق الأوسط", "LB", ["BEY"], "#00843D", 1.0, "full"], ["AT", "الخطوط الملكية المغربية", "MA", ["CMN"], "#C1272D", 0.93, "full"],
    ["TU", "الخطوط التونسية", "TN", ["TUN"], "#D0021B", 0.9, "full"], ["AH", "الخطوط الجوية الجزائرية", "DZ", ["ALG"], "#D7141A", 0.9, "full"],
    ["PC", "طيران بيغاسوس", "TR", ["SAW"], "#FDC300", 0.68, "low"], ["LH", "لوفتهانزا", "DE", ["FRA", "MUC"], "#05164D", 1.08, "full"],
    ["AF", "الخطوط الفرنسية", "FR", ["CDG"], "#002157", 1.06, "full"], ["KL", "الخطوط الهولندية", "NL", ["AMS"], "#00A1DE", 1.04, "full"],
    ["BA", "الخطوط البريطانية", "GB", ["LHR"], "#2E5C99", 1.1, "full"], ["IB", "إيبيريا", "ES", ["MAD"], "#D7192D", 0.98, "full"],
    ["LX", "الخطوط السويسرية", "CH", ["ZRH"], "#E2001A", 1.1, "full"], ["OS", "الخطوط النمساوية", "AT", ["VIE"], "#E30613", 1.02, "full"],
    ["AA", "الخطوط الأمريكية", "US", ["DFW", "ORD", "MIA", "CLT", "PHL", "JFK"], "#0078D2", 1.0, "full"],
    ["UA", "يونايتد إيرلاينز", "US", ["ORD", "EWR", "IAD", "SFO", "IAH", "DEN"], "#002244", 1.0, "full"],
    ["DL", "دلتا إيرلاينز", "US", ["ATL", "JFK", "DTW", "MSP", "SEA", "LAX"], "#C01933", 1.02, "full"],
    ["WN", "ساوث ويست", "US", [], "#304CB2", 0.78, "low"], ["AC", "طيران كندا", "CA", ["YYZ", "YUL", "YVR"], "#F01428", 1.0, "full"],
    ["SQ", "الخطوط السنغافورية", "SG", ["SIN"], "#F99F1C", 1.12, "full"], ["CX", "كاثي باسيفيك", "HK", ["HKG"], "#006564", 1.08, "full"],
    ["QF", "كانتاس", "AU", ["SYD", "MEL"], "#E40000", 1.08, "full"], ["AI", "طيران الهند", "IN", ["DEL", "BOM"], "#DA0E29", 0.88, "full"],
    ["ET", "الخطوط الإثيوبية", "ET", ["ADD"], "#078930", 0.9, "full"], ["KQ", "الخطوط الكينية", "KE", ["NBO"], "#B5121B", 0.95, "full"],
    ["PK", "الخطوط الباكستانية", "PK", ["KHI", "ISB", "LHE"], "#006A4E", 0.85, "full"],
  ].map(([c, n, cc, hubs, col, tier, type]) => ({ c, n: EN && AIRLINE_EN[c] ? AIRLINE_EN[c] : n, cc, hubs, col, tier, type }));

  // Continents each airline flies to (OurAirports codes: NA, SA, EU, AF, AS, OC)
  const REACH = {
    EK: "NA SA EU AF AS OC", QR: "NA SA EU AF AS OC", EY: "NA EU AF AS OC", TK: "NA SA EU AF AS OC", SV: "NA EU AF AS",
    XY: "EU AF AS", FZ: "EU AF AS", MS: "NA EU AF AS", RJ: "NA EU AF AS", GF: "EU AF AS", WY: "EU AF AS", KU: "NA EU AF AS",
    ME: "EU AF AS", AT: "NA SA EU AF AS", TU: "EU AF AS", AH: "EU AF AS", PC: "EU AF AS",
    LH: "NA SA EU AF AS OC", AF: "NA SA EU AF AS OC", KL: "NA SA EU AF AS", BA: "NA SA EU AF AS OC", IB: "NA SA EU AF AS",
    LX: "NA SA EU AF AS", OS: "NA EU AF AS", AA: "NA SA EU AS OC", UA: "NA SA EU AS OC AF", DL: "NA SA EU AS OC AF", WN: "NA",
    AC: "NA SA EU AS OC", SQ: "NA EU AS OC", CX: "NA EU AS OC", QF: "NA EU AS OC", AI: "NA EU AS OC", ET: "NA SA EU AF AS", KQ: "EU AF AS", PK: "EU AS",
  };
  const homeCont = (cr) => (BY[cr.hubs[0]] || {}).cont;
  function carrierServes(cr, a) {
    const hc = homeCont(cr);
    if (a.cont === hc || a.cc === cr.cc) return true;
    if (!(REACH[cr.c] || "").includes(a.cont)) return false;
    if (a.rank !== 0) return false;
    if (a.cont === "NA" && !NA_GW.has(a.code)) return false;
    return true;
  }

  const R = 6371;
  const rad = (x) => (x * Math.PI) / 180;
  const dist = (a, b) => {
    const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rnd = (seed) => { let t = seed >>> 0; return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };
  const tz = (a) => Math.round(a.lon / 15);
  const legMinutes = (km) => Math.round((km / 830) * 60 + 32);
  const baseFare = (km) => (km < 3000 ? 45 + 0.1 * km : 345 + 0.068 * (km - 3000));
  const CABIN = { economy: 1, premium: 1.65, business: 3.3, first: 5.4 };
  const CABIN_AR = { economy: T("الدرجة السياحية", "Economy"), premium: T("السياحية الممتازة", "Premium economy"), business: T("درجة رجال الأعمال", "Business"), first: T("الدرجة الأولى", "First") };

  function routeOptions(o, d) {
    const km = dist(o, d);
    const domestic = o.cc === d.cc;
    const small = o.rank >= 2 || d.rank >= 2;
    const out = [];
    for (const cr of CARRIERS) {
      if (cr.type === "low" && km > 5200) continue;
      if (cr.c === "WN" && !(domestic && o.cc === "US")) continue;
      const home = cr.cc === o.cc || cr.cc === d.cc;
      if (domestic && cr.cc !== o.cc) continue;
      if (!domestic && (!carrierServes(cr, o) || !carrierServes(cr, d))) continue;
      const servesEnd = cr.hubs.includes(o.code) || cr.hubs.includes(d.code);
      const directOk = (home || servesEnd) && km < 15800 && (!small || km < 1800) && (domestic || servesEnd || (o.rank === 0 && d.rank === 0 && km < 9000));
      if (directOk && (servesEnd || domestic || home)) out.push({ cr, via: null, km, legs: [km] });
      let best = null;
      for (const hc of cr.hubs) {
        const h = BY[hc];
        if (!h || hc === o.code || hc === d.code) continue;
        const a1 = dist(o, h), a2 = dist(h, d);
        if (a1 < 250 || a2 < 250) continue;
        const ratio = (a1 + a2) / km;
        if (ratio <= (home ? 1.45 : 1.2) && (!best || ratio < best.ratio)) best = { h, a1, a2, ratio };
      }
      if (best && !(directOk && cr.type === "low")) out.push({ cr, via: best.h, km, legs: [best.a1, best.a2] });
    }
    if (!out.length) {
      const generic = { c: "", n: domestic ? T("شركة طيران محلية", "Local airline") : T("شركة طيران شريكة", "Partner airline"), cc: o.cc, hubs: [], col: "#5b6b82", tier: 1, type: "full" };
      out.push({ cr: generic, via: null, km, legs: [km] });
      if (!domestic) {
        const hubs = ["DXB", "DOH", "IST", "FRA", "CDG", "LHR", "AMS"].map((c) => BY[c]).filter(Boolean);
        const h = hubs.sort((x, y) => dist(o, x) + dist(x, d) - (dist(o, y) + dist(y, d)))[0];
        if (h && h.code !== o.code && h.code !== d.code) out.push({ cr: generic, via: h, km, legs: [dist(o, h), dist(h, d)] });
      }
    }
    return out;
  }

  function priceFor(opt, dateIso, cabin, seedKey) {
    const r = rnd(hash(seedKey));
    const days = Math.max(0, Math.round((new Date(dateIso) - new Date(new Date().toDateString())) / 864e5));
    const adv = days < 7 ? 1.38 : days < 21 ? 1.16 : days < 60 ? 1 : 0.94;
    const dow = new Date(dateIso).getDay();
    const wk = dow === 5 || dow === 6 || dow === 0 ? 1.06 : 1;
    const stop = opt.via ? 0.9 : 1.1;
    let p = baseFare(opt.km) * opt.cr.tier * adv * wk * stop * CABIN[cabin] * (0.9 + r() * 0.22);
    return Math.max(39, p);
  }

  const SLOTS = [60, 135, 370, 455, 530, 615, 720, 805, 890, 985, 1080, 1170, 1265, 1350];
  function buildLeg(opt, from, to, dateIso, seedKey) {
    const r = rnd(hash(seedKey + "t"));
    const dep = SLOTS[Math.floor(r() * SLOTS.length)];
    const layover = opt.via ? 70 + Math.floor(r() * 170) : 0;
    const flying = opt.legs.reduce((s, k) => s + legMinutes(k), 0);
    const dur = flying + layover;
    const arrLocal = dep + dur + (tz(to) - tz(from)) * 60;
    return { from, to, via: opt.via, dateIso, dep, arr: ((arrLocal % 1440) + 1440) % 1440, plus: Math.floor(arrLocal / 1440), dur, layover };
  }

  function generate(q, departIso, returnIso) {
    const out = [];
    const optsOut = routeOptions(q.o, q.d);
    const optsRet = returnIso ? routeOptions(q.d, q.o) : null;
    const paxF = q.pax.adults + q.pax.children * 0.78 + q.pax.infants * 0.12;
    optsOut.forEach((opt, idx) => {
      if ((opt.cr.type === "low") && (q.cabin === "business" || q.cabin === "first")) return;
      const reps = opt.via ? 1 : 2;
      for (let k = 0; k < reps; k++) {
        const key = `${q.o.code}-${q.d.code}-${departIso}-${opt.cr.c || "G"}-${opt.via ? opt.via.code : "D"}-${k}`;
        if (k === 1 && rnd(hash(key))() < 0.45) continue;
        let per = priceFor(opt, departIso, q.cabin, key);
        const legOut = buildLeg(opt, q.o, q.d, departIso, key);
        let legRet = null;
        if (optsRet) {
          const back = optsRet.find((x) => x.cr === opt.cr && !!x.via === !!opt.via) || optsRet.find((x) => x.cr === opt.cr) || optsRet[0];
          const rkey = `${q.d.code}-${q.o.code}-${returnIso}-${back.cr.c || "G"}-${back.via ? back.via.code : "D"}-${k}`;
          per = (per + priceFor(back, returnIso, q.cabin, rkey)) * 0.93;
          legRet = buildLeg(back, q.d, q.o, returnIso, rkey);
        }
        per = Math.round(per);
        // Partner portal: everything shown is the partner's price (our cost + partner fee); keep the public fare for reference
        const pub = per;
        if (window.GTB2B && window.GTB2B.active) per = window.GTB2B.price(pub).partner;
        out.push({ id: key, cr: opt.cr, legs: legRet ? [legOut, legRet] : [legOut], stops: opt.via ? 1 : 0, per, pub, total: Math.round(per * paxF), dur: legOut.dur + (legRet ? legRet.dur : 0) });
      }
    });
    return out;
  }

  /* ---------- Formatting ---------- */
  const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const durAr = (m) => T(`${Math.floor(m / 60)}س ${String(m % 60).padStart(2, "0")}د`, `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`, `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`, `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`);
  const dateAr = (iso, opts = { weekday: "short", day: "numeric", month: "short" }) => new Date(iso + "T12:00:00").toLocaleDateString(I18N.locale, opts);
  const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const cityName = cname;

  /* ---------- Live fares from the connected providers (server function "flights") ---------- */
  const stubAirport = (code) => BY[code] || { code, name: code, city: code, ar: "", cc: "", lat: 0, lon: 0, rank: 3 };
  const minsOf = (t) => +t.slice(11, 13) * 60 + +t.slice(14, 16);
  function mapOffer(o, q) {
    if (!o.slices || !o.slices.length) return null;
    const legs = o.slices.map((s) => {
      const a = s.segments[0], z = s.segments[s.segments.length - 1];
      const plus = Math.round((Date.parse(z.arrAt.slice(0, 10)) - Date.parse(a.depAt.slice(0, 10))) / 864e5);
      const lay = s.segments.length > 1 ? Math.max(0, Math.round((Date.parse(s.segments[1].depAt) - Date.parse(s.segments[0].arrAt)) / 6e4)) : 0;
      return { from: stubAirport(a.from), to: stubAirport(z.to), via: s.segments.length > 1 ? stubAirport(s.segments[0].to) : null, stops: s.segments.length - 1,
        dateIso: a.depAt.slice(0, 10), dep: minsOf(a.depAt), arr: minsOf(z.arrAt), plus, dur: s.duration || Math.round((Date.parse(z.arrAt) - Date.parse(a.depAt)) / 6e4), layover: lay,
        flights: s.segments.map((g) => g.flight) };
    });
    const cr = CARRIERS.find((c) => c.c === o.carrier) || { c: o.carrier, n: o.carrierName || o.carrier, cc: "", hubs: [], col: "#5b6b82", tier: 1, type: "full" };
    const paxF = q.pax.adults + q.pax.children * 0.78 + q.pax.infants * 0.12;
    const per = Math.round(o.sell / paxF);
    return { id: "L-" + o.id, offerId: o.id, live: true, canBook: !!o.canBook, provider: o.provider, cr, legs, stops: legs[0].stops, per, pub: per, total: Math.round(o.sell), dur: legs.reduce((s, l) => s + l.dur, 0) };
  }
  async function liveSearch(q) {
    if (!window.GTDB || !window.GTDB.flightsApi) return null;
    try {
      const res = await Promise.race([
        window.GTDB.flightsApi("search", { from: q.o.code, to: q.d.code, depart: q.depart, ret: q.ret, cabin: q.cabin, pax: q.pax }),
        new Promise((r) => setTimeout(() => r(null), 30000)),
      ]);
      return res && res.offers && res.offers.length ? res.offers.map((o) => mapOffer(o, q)).filter(Boolean) : null;
    } catch (e) { return null; }
  }

  // Airline logos live in assets/img/airlines/<IATA code>.webp; a lettered tile is the fallback
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img && img.tagName === "IMG" && img.dataset.logo && img.parentNode) { const box = img.parentNode; box.classList.add("fl__logo--txt"); box.textContent = img.dataset.logo; }
  }, true);
  function logoHtml(cr) {
    if (cr.c) {
      return `<span class="fl__logo" style="--brand:${cr.col}"><img src="assets/img/airlines/${cr.c}.webp" alt="${esc(cr.n)}" width="40" height="40" loading="lazy" data-logo="${cr.c}"></span>`;
    }
    return `<span class="fl__logo fl__logo--txt" style="--brand:${cr.col}">✈</span>`;
  }

  /* ---------- Results view ---------- */
  let state = null;

  function ensureView() {
    let sec = $("#results");
    if (sec) return sec;
    sec = document.createElement("section");
    sec.id = "results";
    sec.className = "results";
    sec.hidden = true;
    sec.innerHTML = `
      <div class="container">
        <div class="res-head">
          <div class="res-head__route" id="resRoute"></div>
          <div class="res-head__actions">
            <button type="button" class="btn btn--ghost btn--sm" id="resEdit"><svg class="i"><use href="#i-search"/></svg>${T("تعديل البحث", "Modify search")}</button>
            <button type="button" class="btn btn--ghost btn--sm res-filter-toggle" id="resFilterToggle" aria-expanded="false" aria-controls="resFilters"><svg class="i"><use href="#i-list"/></svg>${T("الفلاتر", "Filters")}</button>
          </div>
        </div>
        <div class="date-strip" id="resDates" role="tablist" aria-label="${T("تواريخ قريبة", "Nearby dates")}"></div>
        <div class="res-body">
          <aside class="res-filters" id="resFilters" aria-label="${T("الفلاتر", "Filters")}">
            <div class="rf"><h4>${T("عدد التوقفات", "Stops")}</h4><div id="fStops"></div></div>
            <div class="rf"><h4>${T("وقت المغادرة", "Departure time")}</h4><div id="fTimes"></div></div>
            <div class="rf"><h4>${T("السعر الأقصى للفرد", "Max price per person")}</h4><input type="range" id="fPrice" min="0" max="100" step="1"><div class="rf__range"><span id="fPriceMin"></span><b id="fPriceVal"></b></div></div>
            <div class="rf"><h4>${T("شركات الطيران", "Airlines")}</h4><div id="fAir"></div></div>
            <button type="button" class="btn btn--ghost btn--sm btn--block" id="fReset">${T("إعادة ضبط الفلاتر", "Reset filters")}</button>
          </aside>
          <div class="res-main">
            <div class="res-sort" role="tablist" aria-label="${T("ترتيب النتائج", "Sort results")}">
              <button type="button" class="res-sort__btn is-active" data-sort="cheap"><span>${T("الأرخص", "Cheapest")}</span><b id="sCheap" dir="ltr"></b></button>
              <button type="button" class="res-sort__btn" data-sort="fast"><span>${T("الأسرع", "Fastest")}</span><b id="sFast"></b></button>
              <button type="button" class="res-sort__btn" data-sort="best"><span>${T("الأفضل", "Best")}</span><b id="sBest" dir="ltr"></b></button>
            </div>
            <p class="res-count" id="resCount" aria-live="polite"></p>
            <div class="res-list" id="resList"></div>
            <p class="price-note" id="priceNote"><svg class="i"><use href="#i-tag"/></svg><span data-est>${T("الأسعار تقديرية وتتغير حسب التوفر وتاريخ الحجز. يؤكد وكيلنا السعر النهائي قبل إصدار التذكرة.", "Fares are estimates in US dollars and change with availability and booking date. Your agent confirms the final price before ticketing.")}</span></p>
          </div>
        </div>
      </div>`;
    $(".hero").after(sec);

    $("#resEdit", sec).addEventListener("click", () => {
      $("#search").scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => $("#from").focus({ preventScroll: true }), 500);
    });
    $("#resFilterToggle", sec).addEventListener("click", (e) => {
      const open = sec.classList.toggle("filters-open");
      e.currentTarget.setAttribute("aria-expanded", String(open));
    });
    $$(".res-sort__btn", sec).forEach((b) => b.addEventListener("click", () => {
      $$(".res-sort__btn", sec).forEach((x) => x.classList.toggle("is-active", x === b));
      state.sort = b.dataset.sort;
      renderList();
    }));
    $("#fPrice", sec).addEventListener("input", (e) => { state.f.max = +e.target.value; $("#fPriceVal").textContent = usd.format(state.f.max); renderList(); });
    $("#fReset", sec).addEventListener("click", () => { initFilters(); renderList(); });
    sec.addEventListener("change", (e) => {
      const t = e.target;
      if (t.name === "fStop") state.f.stops = $$('input[name="fStop"]:checked', sec).map((x) => +x.value);
      if (t.name === "fTime") state.f.times = $$('input[name="fTime"]:checked', sec).map((x) => +x.value);
      if (t.name === "fAir") state.f.air = $$('input[name="fAir"]:checked', sec).map((x) => x.value);
      renderList();
    });
    $("#resDates", sec).addEventListener("click", (e) => {
      const b = e.target.closest("[data-date]");
      if (!b) return;
      const shift = Math.round((new Date(b.dataset.date) - new Date(state.depart)) / 864e5);
      state.depart = b.dataset.date;
      if (state.ret) state.ret = addDays(state.ret, shift);
      $("#depart").value = state.depart;
      if (state.ret) $("#return").value = state.ret;
      window.GTDate && window.GTDate.refresh();
      run(true);
    });
    $("#resList", sec).addEventListener("click", (e) => {
      const b = e.target.closest("[data-book-flight]");
      if (b) bookOnline(state.results.find((r) => r.id === b.dataset.bookFlight));
      const a = e.target.closest("[data-book-agent]");
      if (a) bookViaAgent(state.results.find((r) => r.id === a.dataset.bookAgent));
      const q = e.target.closest("[data-b2b-quote]");
      if (q && window.GTB2B) {
        const r = state.results.find((x) => x.id === q.dataset.b2bQuote);
        window.GTB2B.openQuote({ r, rows: flightRows(r), state, logo: logoHtml(r.cr), pax: state.pax, paxLabel: $("#paxLabel") ? $("#paxLabel").textContent : "", cabin: CABIN_AR[state.cabin], legs: r.legs.map((l) => ({ iso: l.dateIso, from: l.from.code, to: l.to.code, fromCity: cityName(l.from), toCity: cityName(l.to), dep: hm(l.dep), arr: hm(l.arr), plus: l.plus, date: dateAr(l.dateIso, { weekday: "short", day: "numeric", month: "short", year: "numeric" }), dur: durAr(l.dur), via: l.via ? l.via.code : "" })) });
      }
    });
    return sec;
  }

  const TIME_BUCKETS = [[T("فجراً", "Night"), "00–06", 0, 360], [T("صباحاً", "Morning"), "06–12", 360, 720], [T("ظهراً", "Afternoon"), "12–18", 720, 1080], [T("مساءً", "Evening"), "18–24", 1080, 1440]];
  const airName = (cr) => cr.n;

  function initFilters() {
    const res = state.results;
    const prices = res.map((r) => r.per);
    const min = Math.min(...prices), max = Math.max(...prices);
    state.f = { stops: [0, 1], times: [0, 1, 2, 3], air: [...new Set(res.map((r) => airName(r.cr)))], max };
    const cheapest = (fn) => { const l = res.filter(fn); return l.length ? usd.format(Math.min(...l.map((r) => r.per))) : "—"; };
    $("#fStops").innerHTML = [[0, T("مباشر", "Nonstop")], [1, T("توقف واحد", "1 stop")]].map(([v, t]) => `<label class="rf__opt"><input type="checkbox" name="fStop" value="${v}" checked ${res.some((r) => r.stops === v) ? "" : "disabled"}><span>${t}</span><small>${cheapest((r) => r.stops === v)}</small></label>`).join("");
    $("#fTimes").innerHTML = TIME_BUCKETS.map(([t, h], i) => `<label class="rf__opt"><input type="checkbox" name="fTime" value="${i}" checked><span>${t} <small dir="ltr">${h}</small></span></label>`).join("");
    const airs = [...new Set(res.map((r) => airName(r.cr)))].map((n) => [n, Math.min(...res.filter((r) => airName(r.cr) === n).map((r) => r.per))]).sort((a, b) => a[1] - b[1]);
    $("#fAir").innerHTML = airs.map(([n, p]) => `<label class="rf__opt"><input type="checkbox" name="fAir" value="${esc(n)}" checked><span>${esc(n)}</span><small>${usd.format(p)}</small></label>`).join("");
    const pr = $("#fPrice");
    pr.min = min; pr.max = max; pr.value = max; pr.step = Math.max(1, Math.round((max - min) / 60));
    $("#fPriceMin").textContent = usd.format(min);
    $("#fPriceVal").textContent = usd.format(max);
  }

  function filtered() {
    const f = state.f;
    return state.results.filter((r) => {
      const dep = r.legs[0].dep;
      const bucket = TIME_BUCKETS.findIndex(([, , a, b]) => dep >= a && dep < b);
      return f.stops.includes(r.stops) && f.times.includes(bucket) && f.air.includes(airName(r.cr)) && r.per <= f.max;
    });
  }
  const score = (r, minP, minD) => r.per / minP + (r.dur / minD) * 0.8;

  function legHtml(l, label) {
    const stopTxt = l.via ? `${T("توقف في", "Stop in")} <b dir="ltr">${l.via.code}</b> · ${durAr(l.layover)}` : T("مباشر", "Nonstop");
    return `<div class="leg">
      <span class="leg__tag">${label}<small>${dateAr(l.dateIso)}</small></span>
      <div class="leg__pt"><b dir="ltr">${hm(l.dep)}</b><span dir="ltr">${l.from.code}</span><small>${esc(cityName(l.from))}</small></div>
      <div class="leg__mid"><small>${durAr(l.dur)}</small><div class="leg__line ${l.via ? "has-stop" : ""}"><i></i><svg class="i"><use href="#i-plane"/></svg></div><small class="${l.via ? "is-stop" : "is-direct"}">${stopTxt}</small></div>
      <div class="leg__pt"><b dir="ltr">${hm(l.arr)}${l.plus ? `<sup>+${l.plus}</sup>` : ""}</b><span dir="ltr">${l.to.code}</span><small>${esc(cityName(l.to))}</small></div>
    </div>`;
  }

  function renderList() {
    const list = filtered();
    const all = state.results;
    const minP = Math.min(...all.map((r) => r.per)), minD = Math.min(...all.map((r) => r.dur));
    const sorters = { cheap: (a, b) => a.per - b.per, fast: (a, b) => a.dur - b.dur, best: (a, b) => score(a, minP, minD) - score(b, minP, minD) };
    const byCheap = [...all].sort(sorters.cheap)[0], byFast = [...all].sort(sorters.fast)[0], byBest = [...all].sort(sorters.best)[0];
    $("#sCheap").textContent = usd.format(byCheap.per);
    $("#sFast").textContent = durAr(byFast.legs[0].dur);
    $("#sBest").textContent = usd.format(byBest.per);
    list.sort(sorters[state.sort]);
    const n = state.pax.adults + state.pax.children + state.pax.infants;
    $("#resCount").textContent = list.length ? T(`${list.length} خيار من ${all.length} · الأسعار بالدولار الأمريكي`, `${list.length} of ${all.length} options · prices in US dollars`, `${list.length} de ${all.length} opciones · precios en dólares estadounidenses`, `${list.length} sur ${all.length} options · prix en dollars américains`) : "";
    const b2b = window.GTB2B && window.GTB2B.active;
    $("#resList").innerHTML = list.length
      ? list.map((r, i) => `<article class="fl" style="--d:${Math.min(i, 8) * 60}ms">
          ${r.id === byCheap.id ? `<span class="fl__badge">${T("الأرخص", "Cheapest")}</span>` : r.id === byFast.id ? `<span class="fl__badge fl__badge--fast">${T("الأسرع", "Fastest")}</span>` : ""}
          <div class="fl__air">${logoHtml(r.cr)}<div><b>${esc(r.cr.n)}</b><small>${CABIN_AR[state.cabin]}${r.cr.type === "low" ? T(" · منخفض التكلفة", " · Low-cost") : ""}</small>${r.live ? `<small class="fl__nums" dir="ltr">${esc(r.legs.map((l) => l.flights.join(" · ")).join("  /  "))}</small><span class="fl__live">${T("سعر مباشر", "Live fare")}</span>` : ""}</div></div>
          <div class="fl__legs">${r.legs.map((l, j) => legHtml(l, r.legs.length > 1 ? (j ? T("العودة", "Return") : T("الذهاب", "Depart")) : T("الذهاب", "Depart"))).join("")}</div>
          ${b2b ? b2bPriceHtml(r, n) : `<div class="fl__price"><small>${r.live ? T("السعر للفرد", "Per person") : T("تقديري للفرد", "Est. per person")}</small><b dir="ltr">${usd.format(r.per)}</b><small>${n > 1 ? `${T("الإجمالي", "Total")} <span dir="ltr">${usd.format(r.total)}</span> · ${n} ${T("مسافرين", "travelers")}` : r.legs.length > 1 ? T("ذهاب وعودة", "Round trip") : T("ذهاب فقط", "One way")}</small>
            <button type="button" class="btn btn--accent btn--sm" data-book-flight="${r.id}"><svg class="i"><use href="#i-ticket"/></svg>${T("احجز الآن", "Book now")}</button>
            <button type="button" class="btn btn--agent btn--sm" data-book-agent="${r.id}"><svg class="i"><use href="#i-headset"/></svg>${T("احجز عبر الوكيل", "Book with an agent")}</button></div>`}
        </article>`).join("")
      : `<div class="res-empty"><svg class="i"><use href="#i-search"/></svg><h3>${T("لا توجد نتائج مطابقة للفلاتر", "No flights match your filters")}</h3><p>${T("غيّر الفلاتر أو أعد ضبطها لرؤية كل الخيارات.", "Change or reset the filters to see all options.")}</p></div>`;
  }

  function renderDates() {
    const t = todayIso();
    const days = [];
    for (let k = -3; k <= 3; k++) {
      const dIso = addDays(state.depart, k);
      if (dIso < t) continue;
      const rIso = state.ret ? addDays(state.ret, k) : null;
      if (state.live) { days.push([dIso, dIso === state.depart && state.results.length ? Math.min(...state.results.map((r) => r.per)) : null]); continue; }
      const res = generate(state, dIso, rIso);
      days.push([dIso, res.length ? Math.min(...res.map((r) => r.per)) : null]);
    }
    const low = Math.min(...days.map((d) => d[1] || Infinity));
    $("#resDates").innerHTML = days.map(([dIso, p]) => `<button type="button" role="tab" data-date="${dIso}" class="${dIso === state.depart ? "is-active" : ""} ${p === low ? "is-low" : ""}" aria-selected="${dIso === state.depart}">
        <span>${dateAr(dIso)}</span><b dir="ltr">${p ? usd.format(p) : "—"}</b></button>`).join("");
  }

  function renderHead() {
    const s = state;
    const n = s.pax.adults + s.pax.children + s.pax.infants;
    $("#resRoute").innerHTML = `<h2><span>${esc(cityName(s.o))} <small dir="ltr">${s.o.code}</small></span><svg class="i"><use href="#i-${s.ret ? "swap" : "arrow"}"/></svg><span>${esc(cityName(s.d))} <small dir="ltr">${s.d.code}</small></span></h2>
      <p>${dateAr(s.depart, { weekday: "long", day: "numeric", month: "long" })}${s.ret ? ` – ${dateAr(s.ret, { weekday: "long", day: "numeric", month: "long" })}` : ""} · ${n} ${n === 1 ? T("مسافر", "traveler") : T("مسافرين", "travelers")} · ${CABIN_AR[s.cabin]} · ${s.o.cc === s.d.cc ? T("رحلة داخلية", "Domestic") : T("رحلة دولية", "International")} · <span dir="ltr">${Math.round(dist(s.o, s.d)).toLocaleString("en-US")} km</span></p>`;
  }

  function showLoading() {
    $("#resList").innerHTML = `<div class="res-loading"><div class="res-loading__bar"><svg class="i"><use href="#i-plane"/></svg></div><p>${T("نبحث في رحلات أكثر من 35 شركة طيران…", "Searching flights on 35+ airlines…")}</p></div>` +
      Array.from({ length: 3 }, () => '<div class="fl fl--skel"><i></i><i></i><i></i></div>').join("");
    $("#resCount").textContent = "";
  }

  function run(keepScroll) {
    const sec = ensureView();
    document.body.classList.add("is-results");
    sec.hidden = false;
    if (location.hash !== "#results") history.pushState(null, "", "#results");
    renderHead();
    showLoading();
    if (!keepScroll) setTimeout(() => sec.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    clearTimeout(run.t);
    const token = (run.token = (run.token || 0) + 1);
    run.t = setTimeout(async () => {
      // 1) Live fares from the connected booking providers, when any is set up
      const live = await liveSearch(state);
      if (token !== run.token) return;
      state.live = !!live;
      const b2b = window.GTB2B && window.GTB2B.active && window.GTB2B.prepare;
      if (live) {
        if (b2b) {
          live.forEach((r) => window.GTB2B.price(r.pub));
          await window.GTB2B.prepare();
          live.forEach((r) => { const p = window.GTB2B.price(r.pub).partner; r.total = Math.round((r.total * p) / r.pub); r.per = p; });
        }
        state.results = live;
      const pn = $("#priceNote [data-est]");
      if (pn) pn.textContent = T("أسعار مباشرة من أنظمة الحجز، تشمل الضرائب، ومضمونة عند تأكيد الحجز خلال مدة صلاحية العرض.", "Live fares from the booking systems, taxes included, guaranteed when you confirm within the offer's validity.");
      } else {
        const pn = $("#priceNote [data-est]");
        if (pn) pn.textContent = T("الأسعار تقديرية وتتغير حسب التوفر وتاريخ الحجز. يؤكد وكيلنا السعر النهائي قبل إصدار التذكرة.", "Fares are estimates in US dollars and change with availability and booking date. Your agent confirms the final price before ticketing.");
        // 2) Otherwise estimated fares (partner prices are worked out on the server in one call)
        if (b2b) {
          for (let k = -3; k <= 3; k++) generate(state, addDays(state.depart, k), state.ret ? addDays(state.ret, k) : null);
          await window.GTB2B.prepare();
        }
        state.results = generate(state, state.depart, state.ret);
      }
      state.sort = state.sort || "cheap";
      renderDates();
      initFilters();
      renderList();
    }, 900);
  }

  function exitResults() {
    document.body.classList.remove("is-results");
    const sec = $("#results");
    if (sec) sec.hidden = true;
  }

  /* ---------- Booking: two options ---------- */
  // Partner (B2B) price block: partner cost, suggested selling price and profit
  function b2bPriceHtml(r, n) {
    const p = window.GTB2B.price(r.pub);
    const k = r.total / r.per; // passenger weighting used for totals
    return `<div class="fl__price fl__price--b2b">
      <small>${T("سعرك للفرد", "Your price / person")}</small><b dir="ltr">${usd.format(p.partner)}</b>
      <small>${T("سعر البيع المقترح", "Suggested sell")} <span dir="ltr">${usd.format(p.sell)}</span></small>
      <span class="b2b-profit">${T("ربحك", "Your profit")} <b dir="ltr">${usd.format(p.profit * k)}</b>${n > 1 ? ` · ${n} ${T("مسافرين", "travelers")}` : ""}</span>
      <button type="button" class="btn btn--accent btn--sm" data-b2b-quote="${r.id}"><svg class="i"><use href="#i-ticket"/></svg>${T("إنشاء عرض سعر", "Create quote")}</button>
    </div>`;
  }

  function flightRows(r) {
    const n = state.pax.adults + state.pax.children + state.pax.infants;
    const legTxt = (l) => `${dateAr(l.dateIso, { weekday: "short", day: "numeric", month: "long" })} · ${hm(l.dep)} ${l.from.code} ${T("←", "→")} ${hm(l.arr)}${l.plus ? "(+" + l.plus + ")" : ""} ${l.to.code} · ${l.via ? T("توقف في ", "stop in ") + l.via.code : T("مباشر", "nonstop")}`;
    return [
      [T("المسار", "Route"), `${cityName(state.o)} (${state.o.code}) ${T("←", "→")} ${cityName(state.d)} (${state.d.code})`],
      [T("شركة الطيران", "Airline"), r.cr.n],
      [T("الذهاب", "Outbound"), legTxt(r.legs[0])],
      r.legs[1] ? [T("العودة", "Return"), legTxt(r.legs[1])] : null,
      [T("المسافرون", "Travelers"), $("#paxLabel") ? $("#paxLabel").textContent : String(n)],
      [T("الدرجة", "Cabin"), CABIN_AR[state.cabin]],
      [r.live ? T("السعر", "Fare") : T("السعر التقديري", "Estimated fare"), `${usd.format(r.per)} ${T("للفرد", "per person")}${n > 1 ? ` · ${usd.format(r.total)} ${T("إجمالي", "total")}` : ""}`],
    ].filter(Boolean);
  }

  // Option 2 — talk to an agent: WhatsApp (message pre-filled) or a phone call, on any of the numbers
  function bookViaAgent(r) {
    if (!r || typeof openModal !== "function") return;
    openModal(T("حجز رحلة طيران", "Flight booking"), flightRows(r));
    $("#modalTitle").textContent = T("احجز عبر الوكيل", "Book with an agent");
    const numbers = (typeof CONFIG !== "undefined" && CONFIG.numbers) || [];
    const list = $("#modalWaList");
    list.insertAdjacentHTML("afterend", `<div class="call-list" id="modalCallList"><p class="call-list__t">${T("أو اتصل بالوكيل مباشرة", "Or call an agent directly")}</p>${numbers
      .map((x) => `<a class="call-num" href="tel:+${x.intl}"><svg class="i"><use href="#i-phone"/></svg><span dir="ltr">${x.display}</span></a>`).join("")}</div>`);
    $(".modal__note").textContent = T("تحدث مع وكيلنا على واتساب أو بالهاتف أو البريد الإلكتروني، وسيؤكد لك التوفر والسعر النهائي ويكمل الحجز معك خطوة بخطوة.", "Talk to our agent on WhatsApp, by phone or by email. They'll confirm availability and the final price and complete the booking with you step by step.");
    const mail = $("#modalMail");
    if (mail) $("#modalCallList").after(mail);
  }

  // Option 1 — book online: the customer enters the passengers and contact details, gets a reference
  let bookingModal, currentBooking = null, currentIntl = false;
  function ensureBookingModal() {
    if (bookingModal) return bookingModal;
    bookingModal = document.createElement("div");
    bookingModal.className = "modal";
    bookingModal.id = "bookModal";
    bookingModal.hidden = true;
    bookingModal.innerHTML = `
      <div class="modal__backdrop" data-close></div>
      <div class="modal__dialog modal__dialog--form" role="dialog" aria-modal="true" aria-labelledby="bkTitle">
        <button class="modal__close" data-close aria-label="${T("إغلاق", "Close")}">×</button>
        <div class="bk-step" data-step="form">
          <div class="modal__icon"><svg class="i"><use href="#i-ticket"/></svg></div>
          <h3 id="bkTitle">${T("احجز الآن", "Book now")}</h3>
          <p class="modal__note">${T("أدخل بيانات المسافرين كما في جواز السفر. لا نطلب أي بيانات دفع عبر الموقع.", "Enter traveler details exactly as on the passport. We never ask for payment details on the website.")}</p>
          <div class="bk-flight" id="bkFlight"></div>
          <form id="bkForm" novalidate>
            <div id="bkPax" class="bk-pax"></div>
            <h4 class="bk-h">${T("بيانات التواصل", "Contact details")}</h4>
            <div class="form-row">
              <div class="field"><label for="bkPhone">${T("رقم الجوال (واتساب)", "Mobile (WhatsApp)")}</label><input id="bkPhone" name="phone" type="tel" dir="ltr" autocomplete="tel" placeholder="+1 (000) 000-0000" required></div>
              <div class="field"><label for="bkEmail">${T("البريد الإلكتروني", "Email")}</label><input id="bkEmail" name="email" type="email" dir="ltr" autocomplete="email" placeholder="name@example.com" required></div>
            </div>
            <div class="field"><label for="bkNotes">${T("ملاحظات (اختياري)", "Notes (optional)")}</label><textarea id="bkNotes" name="notes" rows="2" placeholder="${T("وجبة خاصة، كرسي متحرك، مقاعد متجاورة…", "Special meal, wheelchair, seats together…")}"></textarea></div>
            <label class="consent"><input type="checkbox" id="bkConsent" required> ${T("أؤكد صحة البيانات وأوافق على أن يتواصل معي الوكيل لتأكيد السعر وإصدار التذكرة.", "I confirm these details are correct and agree to be contacted by an agent to confirm the price and issue the ticket.")}</label>
            <button type="submit" class="btn btn--accent btn--block"><svg class="i"><use href="#i-check"/></svg>${T("تأكيد طلب الحجز", "Confirm booking request")}</button>
          </form>
        </div>
        <div class="bk-step" data-step="done" hidden>
          <div class="modal__icon modal__icon--wa"><svg class="i"><use href="#i-check"/></svg></div>
          <h3 id="bkDoneTitle"></h3>
          <p class="bk-ref">${T("رقم الطلب", "Request number")} <b id="bkRef" dir="ltr"></b></p>
          <p class="modal__note" id="bkDoneNote"></p>
          <div class="bk-pay" id="bkPay" hidden></div>
          <ul class="bk-policy" id="bkPolicy" hidden></ul>
          <div class="wa-list" id="bkWaList"></div>
          <button type="button" class="btn btn--ghost btn--block" data-close>${T("إغلاق", "Close")}</button>
        </div>
      </div>`;
    document.body.appendChild(bookingModal);
    $$("[data-close]", bookingModal).forEach((el) => el.addEventListener("click", closeBooking));
    bookingModal.addEventListener("keydown", (e) => e.key === "Escape" && closeBooking());
    bookingModal.addEventListener("input", (e) => { const w = e.target.closest(".is-invalid"); w && w.classList.remove("is-invalid"); });
    $("#bkForm", bookingModal).addEventListener("submit", submitBooking);
    return bookingModal;
  }

  // International trips: every traveler gives their passport number, expiry and issuing country, and confirms them
  const tripIsIntl = (r) => r.legs.some((l) => l.from.cc && l.to.cc && l.from.cc !== l.to.cc) || !!(state.o && state.d && state.o.cc && state.d.cc && state.o.cc !== state.d.cc);
  const tripEnd = (r) => r.legs.reduce((m, l) => { const d = l.plus ? addDays(l.dateIso, l.plus) : l.dateIso; return d > m ? d : m; }, "");
  function paxFields(intl, endIso) {
    const groups = [["adults", T("بالغ", "Adult")], ["children", T("طفل", "Child")], ["infants", T("رضيع", "Infant")]];
    let i = 0, html = "";
    groups.forEach(([k, lab]) => {
      for (let j = 1; j <= state.pax[k]; j++) {
        i++;
        html += `<fieldset class="bk-person"><legend>${T("المسافر", "Traveler")} ${i} · ${lab}</legend>
          <div class="form-row form-row--3">
            <div class="field"><label for="bkFirst${i}">${T("الاسم الأول (بالإنجليزية)", "First name")}</label><input id="bkFirst${i}" name="first${i}" dir="ltr" autocomplete="${i === 1 ? "given-name" : "off"}" required></div>
            <div class="field"><label for="bkLast${i}">${T("اسم العائلة (بالإنجليزية)", "Last name")}</label><input id="bkLast${i}" name="last${i}" dir="ltr" autocomplete="${i === 1 ? "family-name" : "off"}" required></div>
            <div class="field"><label for="bkDob${i}">${T("تاريخ الميلاد", "Date of birth")}</label><input id="bkDob${i}" name="dob${i}" type="date" max="${todayIso()}" required></div>
          </div>
          <div class="field field--gender"><label for="bkGender${i}">${T("الجنس", "Gender")}</label><select id="bkGender${i}" name="gender${i}" required><option value="m">${T("ذكر", "Male")}</option><option value="f">${T("أنثى", "Female")}</option></select></div>
          ${intl ? `<div class="form-row form-row--3 bk-passport">
            <div class="field"><label for="bkPpNo${i}">${T("رقم جواز السفر", "Passport number")}</label><input id="bkPpNo${i}" name="ppno${i}" dir="ltr" autocomplete="off" autocapitalize="characters" maxlength="20" required></div>
            <div class="field"><label for="bkPpExp${i}">${T("تاريخ انتهاء الجواز", "Passport expiry date")}</label><input id="bkPpExp${i}" name="ppexp${i}" type="date" min="${endIso}" required></div>
            <div class="field"><label for="bkPpCc${i}">${T("الدولة المُصدِرة للجواز", "Issuing country")}</label><input id="bkPpCc${i}" name="ppcc${i}" autocomplete="${i === 1 ? "country-name" : "off"}" maxlength="60" required></div>
          </div>` : ""}
          <input type="hidden" name="type${i}" value="${lab}"><input type="hidden" name="ptype${i}" value="${k === "adults" ? "adult" : k === "children" ? "child" : "infant"}"></fieldset>`;
      }
    });
    if (intl) html += `<p class="bk-pp-note">${T("رحلة دولية: بيانات الجواز مطلوبة لكل مسافر. كثير من الدول تشترط أن يكون الجواز صالحاً 6 أشهر على الأقل بعد موعد السفر.", "International trip: passport details are required for every traveler. Many countries require the passport to be valid for at least 6 months after travel.")}</p>
      <label class="consent"><input type="checkbox" id="bkPpOk" required> ${T("أؤكد أن أرقام الجوازات وتواريخ انتهائها مطابقة تماماً لجوازات المسافرين.", "I confirm the passport numbers and expiry dates match each traveler's passport exactly.")}</label>`;
    return html;
  }

  function bookOnline(r) {
    if (!r) return;
    const m = ensureBookingModal();
    currentBooking = r;
    $('[data-step="form"]', m).hidden = false;
    $('[data-step="done"]', m).hidden = true;
    $("#bkFlight").innerHTML = `${logoHtml(r.cr)}<div><b>${esc(r.cr.n)}</b><small>${r.legs.map((l) => `<span dir="ltr">${l.from.code} ${hm(l.dep)} → ${l.to.code} ${hm(l.arr)}${l.plus ? "+" + l.plus : ""}</span>`).join(" · ")}</small><small>${dateAr(r.legs[0].dateIso, { day: "numeric", month: "long" })}${r.legs[1] ? " – " + dateAr(r.legs[1].dateIso, { day: "numeric", month: "long" }) : ""} · ${CABIN_AR[state.cabin]}</small></div><strong dir="ltr">${usd.format(r.total)}</strong>`;
    currentIntl = tripIsIntl(r);
    $("#bkPax").innerHTML = paxFields(currentIntl, tripEnd(r));
    $("#bkForm").reset();
    bookingModal.lastFocus = document.activeElement;
    m.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(() => $("#bkFirst1") && $("#bkFirst1").focus(), 50);
  }

  function closeBooking() {
    if (!bookingModal || bookingModal.hidden) return;
    bookingModal.hidden = true;
    document.body.style.overflow = "";
    bookingModal.lastFocus && bookingModal.lastFocus.focus({ preventScroll: true });
  }

  async function submitBooking(e) {
    e.preventDefault();
    const form = e.target;
    if (typeof validate === "function" && !validate(form)) { toast(T("يرجى إكمال الحقول المطلوبة", "Please complete the required fields")); return; }
    const d = Object.fromEntries(new FormData(form));
    const r = currentBooking;
    const passports = [];
    if (currentIntl) {
      const end = tripEnd(r);
      for (const k of Object.keys(d).filter((x) => /^first\d+$/.test(x))) {
        const i = k.slice(5), no = String(d["ppno" + i] || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(), exp = d["ppexp" + i] || "";
        const bad = (id, msg) => { const el = $("#" + id); if (el) { el.closest(".field").classList.add("is-invalid"); el.focus(); } toast(msg); };
        if (!/^[A-Z0-9]{5,20}$/.test(no)) return bad("bkPpNo" + i, T(`رقم جواز المسافر ${i} غير صحيح.`, `Traveler ${i}: the passport number looks wrong.`, `Pasajero ${i}: el número de pasaporte parece incorrecto.`, `Voyageur ${i} : le numéro de passeport semble incorrect.`));
        if (!exp || exp < end) return bad("bkPpExp" + i, T(`جواز المسافر ${i} ينتهي قبل نهاية الرحلة، ويجب تجديده قبل الحجز.`, `Traveler ${i}: the passport expires before the trip ends. It must be renewed first.`, `Pasajero ${i}: el pasaporte vence antes de que termine el viaje. Debe renovarse primero.`, `Voyageur ${i} : le passeport expire avant la fin du voyage. Il doit d'abord être renouvelé.`));
        passports.push({ name: `${d[k]} ${d["last" + i]}`.trim().toUpperCase(), number: no, expiry: exp, country: String(d["ppcc" + i] || "").trim() });
      }
    }
    const people = Object.keys(d).filter((k) => /^first\d+$/.test(k)).map((k) => {
      const i = k.slice(5);
      return `${i}. ${d["first" + i]} ${d["last" + i]} (${d["type" + i]}${T("، ", ", ")}${d["dob" + i]})`;
    });
    // Live fare: book the seat with the provider right here (hold → PNR); the booking lands in the back office
    if (r.live && r.canBook && window.GTDB && window.GTDB.flightsApi) {
      const btnL = $('button[type="submit"]', form);
      btnL.disabled = true;
      const passengers = Object.keys(d).filter((k) => /^first\d+$/.test(k)).map((k) => { const i = k.slice(5); return { given: d["first" + i], family: d["last" + i], dob: d["dob" + i], gender: d["gender" + i], type: d["ptype" + i], passport: passports[+i - 1] || null }; });
      let res = null;
      try { res = await window.GTDB.flightsApi("book", { offerId: r.offerId, passengers, contact: { email: d.email, phone: d.phone }, notes: d.notes || "" }); } catch (err) { res = { error: err.message }; }
      btnL.disabled = false;
      if (res && res.ok) { liveDone(res, r, d); return; }
      toast(res && res.error === "offer_expired" ? T("انتهت صلاحية هذا السعر، أرسلنا طلبك للفريق ليؤكد لك أفضل سعر.", "This fare has expired; your request went to our team to confirm the best price.") : T("لم يتأكد المقعد تلقائياً، أرسلنا طلبك للفريق لتأكيده.", "The seat couldn't be confirmed automatically; your request went to our team."));
    }
    // Record the request in the shared system so it appears in the back office; its number is the reference
    let ref = "GT-" + todayIso().slice(2).replace(/-/g, "") + "-" + String(hash(r.id + Date.now()) % 9000 + 1000);
    if (window.GTDB && window.GTDB.websiteBooking) {
      const names = Object.keys(d).filter((k) => /^first\d+$/.test(k)).map((k) => `${d[k]} ${d["last" + k.slice(5)]}`.trim());
      const btn0 = $('button[type="submit"]', form);
      btn0.disabled = true;
      try {
        ref = await window.GTDB.websiteBooking({
          customer: { name: names[0] || "", phone: d.phone, email: d.email },
          route: `${state.o.code} → ${state.d.code}`, airline: r.cr.n, cabin: state.cabin,
          depart: r.legs[0].dateIso, ret: r.legs[1] ? r.legs[1].dateIso : "", pax: names.length || 1, travelers: names,
          sell: r.total, notes: [people.join("\n"), d.notes].filter(Boolean).join("\n\n"), passports,
          segments: r.legs.map((l) => ({ from: l.from.code, to: l.to.code, date: l.dateIso, dep: hm(l.dep), arr: hm(l.arr), arrDate: l.plus ? addDays(l.dateIso, l.plus) : l.dateIso, via: l.via ? l.via.code : "" })),
        });
      } catch (err) { console.warn("booking not saved online", err); }
      btn0.disabled = false;
    }
    const rows = flightRows(r);
    const msg = T(`طلب حجز جديد عبر الموقع — رقم ${ref}\n`, `New booking request from the website — ref ${ref}\n`, `Nueva solicitud de reserva desde el sitio web — ref. ${ref}\n`, `Nouvelle demande de réservation depuis le site — réf. ${ref}\n`) + rows.map(([k, v]) => `• ${k}: ${v}`).join("\n") +
      T(`\n\nالمسافرون:\n${people.join("\n")}\n\nالجوال: ${d.phone}\nالبريد: ${d.email}${d.notes ? `\nملاحظات: ${d.notes}` : ""}`, `\n\nTravelers:\n${people.join("\n")}\n\nMobile: ${d.phone}\nEmail: ${d.email}${d.notes ? `\nNotes: ${d.notes}` : ""}`, `\n\nPasajeros:\n${people.join("\n")}\n\nCelular: ${d.phone}\nCorreo: ${d.email}${d.notes ? `\nNotas: ${d.notes}` : ""}`, `\n\nVoyageurs :\n${people.join("\n")}\n\nMobile : ${d.phone}\nE-mail : ${d.email}${d.notes ? `\nRemarques : ${d.notes}` : ""}`);

    // If a form endpoint is configured (e.g. Formspree or a Netlify form), send the request there as well
    const endpoint = typeof CONFIG !== "undefined" && CONFIG.bookingEndpoint;
    let sent = false;
    const btn = $('button[type="submit"]', form);
    if (endpoint) {
      btn.disabled = true;
      try {
        const res = await fetch(endpoint, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ ref, message: msg, phone: d.phone, email: d.email }) });
        sent = res.ok;
      } catch (err) { sent = false; }
      btn.disabled = false;
    }
    $(".bk-ref", bookingModal).innerHTML = `${T("رقم الطلب", "Request number")} <b id="bkRef" dir="ltr">${esc(ref)}</b>`;
    $("#bkDoneTitle").textContent = sent ? T("تم إرسال طلب حجزك", "Your booking request was sent") : T("طلبك جاهز، أرسله للوكيل", "Your request is ready, send it to an agent");
    $("#bkDoneNote").textContent = sent
      ? T("وصل طلبك إلى فريقنا. سيتواصل معك الوكيل قريباً لتأكيد السعر النهائي وطريقة الدفع ثم إصدار التذكرة.", "Our team has your request. An agent will contact you shortly to confirm the final price and payment, then issue your ticket.")
      : T("خطوة أخيرة: أرسل الطلب إلى وكيلنا على واتساب أو البريد الإلكتروني بضغطة واحدة (التفاصيل جاهزة في الرسالة)، وسيؤكد لك السعر النهائي ويصدر التذكرة.", "Last step: send the request to our agent on WhatsApp or by email with one tap (the details are already in the message). They'll confirm the final price and issue your ticket.");
    $("#bkWaList").innerHTML = typeof waButtons === "function" ? waButtons(msg) : "";
    if (typeof putMail === "function") putMail($("#bkWaList"), "bkMail", T(`طلب حجز ${ref}`, `Booking request ${ref}`, `Solicitud de reserva ${ref}`, `Demande de réservation ${ref}`) + " — Green Travel", msg);
    $('[data-step="form"]', bookingModal).hidden = true;
    $('[data-step="done"]', bookingModal).hidden = false;
    $(".modal__dialog", bookingModal).scrollTop = 0;
  }

  function liveDone(res, r, d) {
    const until = res.expires ? new Date(res.expires).toLocaleString(I18N.locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "";
    const msg = T(`حجز مؤكد عبر الموقع — رقم الحجز (PNR) ${res.pnr || "—"} · المرجع ${res.id}\n`, `Booking confirmed on the website — PNR ${res.pnr || "—"} · ref ${res.id}\n`, `Reserva confirmada en el sitio web — PNR ${res.pnr || "—"} · ref. ${res.id}\n`, `Réservation confirmée sur le site — PNR ${res.pnr || "—"} · réf. ${res.id}\n`) + flightRows(r).map(([k, v]) => `• ${k}: ${v}`).join("\n") + `\n${T("الجوال", "Mobile")}: ${d.phone} · ${d.email}`;
    $(".bk-ref", bookingModal).innerHTML = `${T("رقم الحجز (PNR)", "Booking reference (PNR)")} <b id="bkRef" dir="ltr">${esc(res.pnr || res.id)}</b>`;
    $("#bkDoneTitle").textContent = T("تم حجز مقعدك", "Your seat is booked");
    $("#bkDoneNote").textContent = T(`رقم حجزك لدى شركة الطيران هو ${res.pnr || ""}، والسعر محجوز لك${until ? " حتى " + until : ""}. سيتواصل معك فريقنا لإتمام الدفع، ثم نصدر التذكرة ونرسلها إلى بريدك.`, `Your airline booking reference is ${res.pnr || ""} and the fare is held for you${until ? " until " + until : ""}. Our team will contact you to complete payment, then we issue the ticket and email it to you.`, `Tu código de reserva de la aerolínea es ${res.pnr || ""} y la tarifa está reservada para ti${until ? " hasta el " + until : ""}. Nuestro equipo te contactará para completar el pago; luego emitiremos el boleto y te lo enviaremos por correo electrónico.`, `Votre référence de réservation auprès de la compagnie est ${res.pnr || ""} et le tarif est garanti pour vous${until ? " jusqu'au " + until : ""}. Notre équipe vous contactera pour finaliser le paiement, puis nous émettrons le billet et vous l'enverrons par e-mail.`);
    $("#bkWaList").innerHTML = typeof waButtons === "function" ? waButtons(msg) : "";
    if (typeof putMail === "function") putMail($("#bkWaList"), "bkMail", `PNR ${res.pnr || res.id} — Green Travel`, msg);
    const pol = $("#bkPolicy");
    pol.hidden = !(res.policy && res.policy.length);
    pol.innerHTML = (res.policy || []).map((p) => `<li>${esc(T(p[0], p[1]))}</li>`).join("") + `<li><a href="#manage">${T("إدارة حجزي: إلغاء أو تعديل أو طباعة", "Manage my booking: cancel, change or print")}</a></li>`;
    $('[data-step="form"]', bookingModal).hidden = true;
    $('[data-step="done"]', bookingModal).hidden = false;
    $(".modal__dialog", bookingModal).scrollTop = 0;
    startPay(res, d.email);
  }

  // Pay online inside this page (Stripe embedded checkout). After payment the server issues the ticket and emails it.
  function loadScript(src) { return new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  async function startPay(res, email) {
    const box = $("#bkPay");
    let r = null;
    try { r = await window.GTDB.flightsApi("checkout", { bookingId: res.id, email }); } catch (e) { r = null; }
    if (!r || !r.ok) { box.hidden = true; return; }   // online payment not set up yet: the team collects payment
    $("#bkDoneNote").textContent = T(`رقم حجزك لدى شركة الطيران هو ${res.pnr || ""}. ادفع الآن بأمان لإصدار تذكرتك فوراً، وستصلك على بريدك الإلكتروني.`, `Your airline booking reference is ${res.pnr || ""}. Pay securely now to have your ticket issued instantly and emailed to you.`, `Tu código de reserva de la aerolínea es ${res.pnr || ""}. Paga ahora de forma segura para que tu boleto se emita al instante y te llegue por correo electrónico.`, `Votre référence de réservation auprès de la compagnie est ${res.pnr || ""}. Payez maintenant en toute sécurité pour que votre billet soit émis immédiatement et envoyé par e-mail.`);
    box.hidden = false;
    box.innerHTML = `<h4>${T("الدفع الآمن", "Secure payment")} · <span dir="ltr">${usd.format(r.amount)}</span></h4><div id="bkPayMount" class="bk-pay__mount"><p class="muted">${T("جارٍ تحميل نموذج الدفع…", "Loading the payment form…")}</p></div>`;
    try {
      await loadScript("https://js.stripe.com/v3/");
      const stripe = window.Stripe(r.publishableKey);
      const co = await stripe.initEmbeddedCheckout({ clientSecret: r.clientSecret, onComplete: () => { try { co.destroy(); } catch (e) {} paidWait(res, email); } });
      $("#bkPayMount").innerHTML = "";
      co.mount("#bkPayMount");
    } catch (e) { box.innerHTML = `<p class="muted">${T("تعذّر تحميل نموذج الدفع. سيتواصل معك فريقنا لإتمام الدفع.", "Couldn't load the payment form. Our team will contact you to complete payment.")}</p>`; }
  }
  async function paidWait(res, email) {
    const box = $("#bkPay");
    box.innerHTML = `<div class="bk-paid"><svg class="i"><use href="#i-check"/></svg><div><b>${T("تم استلام الدفع", "Payment received")}</b><p>${T("جارٍ إصدار تذكرتك…", "Issuing your ticket…")}</p></div></div>`;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      let s = null;
      try { s = await window.GTDB.flightsApi("pay_status", { bookingId: res.id, email }); } catch (e) {}
      if (s && s.status === "ticketed") {
        box.innerHTML = `<div class="bk-paid"><svg class="i"><use href="#i-ticket"/></svg><div><b>${T("تم إصدار تذكرتك", "Your ticket is issued")}</b><p>${T("أرقام التذاكر", "Ticket numbers")}: <span dir="ltr">${esc((s.tickets || []).join(", "))}</span></p><p>${T("أرسلنا التذكرة إلى بريدك. رحلة سعيدة!", "We emailed your ticket. Have a great trip!")}</p></div></div>`;
        $("#bkDoneTitle").textContent = T("تم إصدار تذكرتك", "Your ticket is issued");
        return;
      }
    }
    box.querySelector("p").textContent = T("استلمنا الدفع، وستصلك التذكرة على بريدك خلال دقائق.", "Payment received; your ticket will arrive by email within minutes.");
  }

  /* ---------- Public API ---------- */
  const dayCache = {};
  window.GTFlights = {
    // Cheapest estimated one-way fare per person for each day in [fromIso, toIso], for the route in the form
    dayPrices(fromIso, toIso) {
      if (!DB) return null;
      const o = resolveAirport($("#from")), d = resolveAirport($("#to"));
      if (!o || !d || o.code === d.code) return null;
      const cabin = ($('select[name="cabin"]') || {}).value || "economy";
      const q = { o, d, cabin, pax: { adults: 1, children: 0, infants: 0 } };
      const out = {};
      for (let iso = fromIso; iso <= toIso; iso = addDays(iso, 1)) {
        const key = `${o.code}-${d.code}-${cabin}-${iso}`;
        if (!(key in dayCache)) {
          const res = generate(q, iso, null);
          dayCache[key] = res.length ? Math.min(...res.map((r) => r.per)) : null;
        }
        out[iso] = dayCache[key];
      }
      return out;
    },
    search(d, pax) {
      const fromEl = $("#from"), toEl = $("#to");
      if (!DB) {
        loadAirports().then(() => window.GTFlights.search(d, pax)).catch(() => toast && toast(T("تعذّر تحميل قائمة المطارات، حاول مجدداً", "Couldn't load the airport list, please try again")));
        return true;
      }
      const o = resolveAirport(fromEl), dd = resolveAirport(toEl);
      fromEl.closest(".field").classList.toggle("is-invalid", !o);
      toEl.closest(".field").classList.toggle("is-invalid", !dd);
      if (!o || !dd) { (o ? toEl : fromEl).focus(); toast(T("اختر مطار المغادرة والوصول من القائمة", "Choose the origin and destination airports from the list")); return true; }
      if (o.code === dd.code) { toast(T("مطار المغادرة والوصول متطابقان", "Origin and destination are the same")); return true; }
      fromEl.value = label(o); fromEl.dataset.code = o.code;
      toEl.value = label(dd); toEl.dataset.code = dd.code;
      const ret = d.trip === "round" && d.return ? d.return : null;
      state = { o, d: dd, depart: d.depart, ret, cabin: d.cabin || "economy", pax: { ...pax }, sort: state ? state.sort : "cheap" };
      run(false);
      return true;
    },
    exit: exitResults,
  };

  /* ---------- Home origin, sample fares and popular routes ---------- */
  const HOME = "ORD"; // Chicago O'Hare — the agency's home airport
  function setAirport(sel, code) {
    const el = $(sel);
    if (!el) return;
    const a = BY[code];
    if (a) { el.value = label(a); el.dataset.code = a.code; }
    else { el.value = code; delete el.dataset.code; }
    el.closest(".field").classList.remove("is-invalid");
  }
  window.GTFlights.setAirport = (sel, code) => (DB ? setAirport(sel, code) : loadAirports().then(() => setAirport(sel, code)).catch(() => setAirport(sel, code)));

  // Lowest estimated round-trip economy fare per person from Chicago, ~30 days out, for every [data-fare]
  function fillFares() {
    const o = BY[HOME];
    if (!o) return;
    const dep = addDays(todayIso(), 30), ret = addDays(todayIso(), 44);
    $$("[data-fare]").forEach((el) => {
      const d = BY[el.dataset.fare];
      if (!d) return;
      const res = generate({ o, d, cabin: "economy", pax: { adults: 1, children: 0, infants: 0 } }, dep, ret);
      if (res.length) el.textContent = usd.format(Math.min(...res.map((r) => r.per)));
    });
  }

  function searchRoute(code) {
    const form = $('.search__panel[data-panel="flights"]');
    $('.search__tab[data-tab="flights"]') && $('.search__tab[data-tab="flights"]').click();
    setAirport("#from", HOME);
    setAirport("#to", code);
    const round = $('input[name="trip"][value="round"]');
    if (round && !round.checked) { round.checked = true; round.dispatchEvent(new Event("change", { bubbles: true })); }
    const dep = $("#depart"), ret = $("#return");
    if (!dep.value || dep.value < todayIso()) dep.value = addDays(todayIso(), 30);
    if (!ret.value || ret.value < dep.value) ret.value = addDays(dep.value, 14);
    dep.dispatchEvent(new Event("change", { bubbles: true }));
    window.GTDate && window.GTDate.refresh();
    form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit", { cancelable: true }));
  }

  /* ---------- Boot ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    ["#from", "#to"].forEach((s) => $(s) && attachAutocomplete($(s)));
    $$("[data-route]").forEach((b) => b.addEventListener("click", () => {
      loadAirports().then(() => searchRoute(b.dataset.route)).catch(() => toast(T("تعذّر تحميل قائمة المطارات، حاول مجدداً", "Couldn't load the airport list, please try again")));
    }));
    // Load the airport list, pre-fill Chicago as the origin and price the sample routes
    const warm = () => loadAirports().then(() => {
      const from = $("#from");
      if (from && !from.value.trim() && document.activeElement !== from) setAirport("#from", HOME);
      fillFares();
    }).catch(() => {});
    "requestIdleCallback" in window ? requestIdleCallback(warm, { timeout: 1500 }) : setTimeout(warm, 800);
    window.addEventListener("hashchange", () => { if (location.hash !== "#results") exitResults(); });
    window.addEventListener("popstate", () => { if (location.hash !== "#results") exitResults(); });
  });
})();
