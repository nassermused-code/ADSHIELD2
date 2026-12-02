/* =========================================================
   Green Travel — languages: Arabic, English, Spanish, French
   - Arabic is the source language of the HTML pages.
   - English comes from assets/js/i18n-en.js (Arabic → English) and T("ar", "en") calls in the scripts.
   - Spanish and French (public website and customer app only) come from assets/js/i18n-es.js and
     assets/js/i18n-fr.js, keyed by the English text, or from T("ar", "en", "es", "fr") calls.
     A page that does not load those files (back office, B2B, AI office) shows English instead.
   - English opens by default; the visitor's choice is kept in localStorage ("gt-lang") and can be
     forced with ?lang=en|ar|es|fr.
   Loaded before the other scripts so they can use T() and I18N.locale.
   ========================================================= */
(() => {
  const KEY = "gt-lang";
  const ALL = ["en", "ar", "es", "fr"];
  const NAMES = { en: "English", ar: "عربي", es: "Español", fr: "Français" };
  const LOCALE = { en: "en-US", ar: "ar", es: "es-US", fr: "fr-FR" };
  const DICT = { es: window.I18N_ES, fr: window.I18N_FR };
  const multi = !!(DICT.es || DICT.fr); // this page offers Spanish and French
  let chosen = "en";
  try {
    const q = new URLSearchParams(location.search).get("lang");
    if (ALL.includes(q)) { chosen = q; localStorage.setItem(KEY, q); }
    else { const s = localStorage.getItem(KEY); if (ALL.includes(s)) chosen = s; }
  } catch (e) {}
  const lang = (chosen === "es" || chosen === "fr") && !DICT[chosen] ? "en" : chosen;
  // I18N.en = "not Arabic" (left-to-right, English wording where no Spanish/French exists)
  const en = lang !== "ar";
  const X = DICT[lang] || null; // English → Spanish/French

  window.I18N = { lang, en, multi, locale: LOCALE[lang] };
  window.T = (ar, eng, es, fr) => {
    if (lang === "ar") return ar;
    if (lang === "es") return es || (X && X[eng]) || eng;
    if (lang === "fr") return fr || (X && X[eng]) || eng;
    return eng;
  };

  const root = document.documentElement;
  root.lang = lang;
  root.dir = en ? "ltr" : "rtl";

  function translatePage() {
    const dict = window.I18N_EN || {};
    const AR = /[؀-ۿ]/;
    const key = (s) => s.replace(/\s+/g, " ").trim();
    const tr = (s) => { const e = dict[key(s)]; return e && X ? X[e] || e : e; };
    const trEn = (s) => (X ? X[key(s)] : null); // English text written directly in the HTML
    const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) || !n.nodeValue.trim() ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      const v = AR.test(n.nodeValue) ? tr(n.nodeValue) : trEn(n.nodeValue);
      if (v) {
        const lead = n.nodeValue.match(/^\s*/)[0], trail = n.nodeValue.match(/\s*$/)[0];
        n.nodeValue = lead + v + trail;
      }
    });
    ["placeholder", "aria-label", "alt", "title", "data-whatsapp", "data-book", "content"].forEach((attr) => {
      document.querySelectorAll(`[${attr}]`).forEach((el) => {
        const val = el.getAttribute(attr);
        if (!val) return;
        const v = AR.test(val) ? tr(val) : trEn(val);
        if (v) el.setAttribute(attr, v);
      });
    });
    const t = AR.test(document.title) ? tr(document.title) : trEn(document.title);
    if (t) document.title = t;
    const og = document.querySelector('meta[property="og:locale"]');
    if (og) og.setAttribute("content", { en: "en_US", es: "es_US", fr: "fr_FR" }[lang] || "en_US");
  }

  function go(next) {
    try { localStorage.setItem(KEY, next); } catch (e) {}
    try {
      const url = new URL(location.href);
      if (url.searchParams.has("lang")) { url.searchParams.set("lang", next); history.replaceState(null, "", url); }
    } catch (e) {}
    location.reload();
  }

  function setupToggle() {
    document.querySelectorAll("[data-lang-toggle]").forEach((btn) => {
      if (!multi) {
        // Arabic / English switch
        btn.textContent = en ? "عربي" : "English";
        btn.setAttribute("lang", en ? "ar" : "en");
        btn.setAttribute("aria-label", en ? "التبديل إلى العربية" : "Switch to English");
        btn.addEventListener("click", () => go(en ? "ar" : "en"));
        return;
      }
      // Four languages: the button opens a small menu
      btn.textContent = NAMES[lang];
      btn.setAttribute("aria-haspopup", "true");
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-label", "Language / اللغة / Idioma / Langue");
      const menu = document.createElement("ul");
      menu.className = "lang-menu";
      menu.setAttribute("role", "menu");
      menu.hidden = true;
      menu.innerHTML = ALL.map((l) => `<li role="none"><button type="button" role="menuitemradio" aria-checked="${l === lang}" lang="${l}" data-l="${l}">${NAMES[l]}</button></li>`).join("");
      const wrap = document.createElement("span");
      wrap.className = "lang-wrap";
      btn.parentNode.insertBefore(wrap, btn);
      wrap.appendChild(btn); wrap.appendChild(menu);
      const close = () => { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); };
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = menu.hidden;
        menu.hidden = !open; btn.setAttribute("aria-expanded", String(open));
        if (open) menu.querySelector(`[data-l="${lang}"]`).focus();
      });
      menu.addEventListener("click", (e) => { const b = e.target.closest("[data-l]"); if (b) { close(); if (b.dataset.l !== lang) go(b.dataset.l); } });
      menu.addEventListener("keydown", (e) => {
        const items = [...menu.querySelectorAll("button")], i = items.indexOf(document.activeElement);
        if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
        if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
        if (e.key === "Escape") { close(); btn.focus(); }
      });
      document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) close(); });
    });
  }

  if (en) translatePage();
  setupToggle();
  root.classList.remove("i18n-pending");
})();
