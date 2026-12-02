/* =========================================================
   Green Travel — website chat
   A small chat window on the website. Messages go to the back office's
   customer service inbox (supabase/functions/support). When the AI assistant is
   connected it answers right away, around the clock; a person can take over at
   any time. The chat is remembered on this device so the visitor can come back.
   ========================================================= */
(() => {
  const FN = "https://qlhtjnhuhkaapzufxvzd.supabase.co/functions/v1/support";
  const KEY = "sb_publishable_PrkHG8g2bQBZvjDXNLsL_Q_gP1H09Wg";
  const STORE = "gt-chat";
  const T4 = (ar, en, es, fr) => (window.T ? window.T(ar, en, es, fr) : en);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ls = {
    get() { try { return JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(STORE, JSON.stringify(v)); } catch (e) {} },
    del() { try { localStorage.removeItem(STORE); } catch (e) {} },
  };
  async function call(body) {
    const r = await fetch(FN, { method: "POST", headers: { "Content-Type": "application/json", apikey: KEY }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status);
    return j;
  }

  let state = ls.get(); // { id, token, last, messages }
  let timer = null, busy = false;

  function build() {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gt-chat-fab";
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-controls", "gtChat");
    btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/></svg><span>${T4("اسألنا", "Ask us", "Pregúntanos", "Une question ?")}</span>`;
    const box = document.createElement("section");
    box.id = "gtChat";
    box.className = "gt-chat";
    box.hidden = true;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", T4("محادثة مع جرين ترافيل", "Chat with Green Travel", "Chat con Green Travel", "Discuter avec Green Travel"));
    box.innerHTML = `
      <header class="gt-chat__h"><div><b>Green Travel</b><small>${T4("نرد عادة خلال دقائق، على مدار الساعة", "We usually reply within minutes, 24/7", "Solemos responder en minutos, 24/7", "Nous répondons en général en quelques minutes, 24 h/24")}</small></div>
        <button type="button" class="gt-chat__x" aria-label="${T4("إغلاق", "Close", "Cerrar", "Fermer")}">×</button></header>
      <div class="gt-chat__body" aria-live="polite"></div>
      <form class="gt-chat__start" novalidate>
        <p>${T4("أهلاً بك! اكتب سؤالك عن الرحلات أو الأمتعة أو حجزك، ويرد عليك المساعد أو أحد موظفينا.", "Hi! Ask about flights, baggage or your booking, and our assistant or a team member will reply.", "¡Hola! Pregunta sobre vuelos, equipaje o tu reserva; te responderá nuestro asistente o alguien del equipo.", "Bonjour ! Posez votre question sur les vols, les bagages ou votre réservation : notre assistant ou un membre de l'équipe vous répondra.")}</p>
        <label><span>${T4("الاسم", "Name", "Nombre", "Nom")}</span><input name="name" autocomplete="name" maxlength="80"></label>
        <label><span>${T4("الهاتف أو البريد (لنتابع معك)", "Phone or email (so we can follow up)", "Teléfono o correo (para darte seguimiento)", "Téléphone ou e-mail (pour vous recontacter)")}</span><input name="contact" dir="ltr" autocomplete="email" maxlength="120"></label>
        <label><span>${T4("رسالتك", "Your message", "Tu mensaje", "Votre message")}</span><textarea name="message" rows="3" required maxlength="2000"></textarea></label>
        <button type="submit" class="btn btn--primary">${T4("ابدأ المحادثة", "Start the chat", "Iniciar chat", "Démarrer la discussion")}</button>
        <small class="gt-chat__fine">${T4("لا ترسل أرقام البطاقات البنكية في الدردشة.", "Never send card numbers in the chat.", "Nunca envíes números de tarjeta por el chat.", "N'envoyez jamais de numéro de carte dans la discussion.")}</small>
      </form>
      <form class="gt-chat__send" novalidate hidden>
        <textarea name="message" rows="1" dir="auto" maxlength="2000" aria-label="${T4("رسالتك", "Your message", "Tu mensaje", "Votre message")}" placeholder="${T4("اكتب رسالة…", "Type a message…", "Escribe un mensaje…", "Écrivez un message…")}"></textarea>
        <button type="submit" class="btn btn--primary" aria-label="${T4("إرسال", "Send", "Enviar", "Envoyer")}">➤</button>
      </form>
      <footer class="gt-chat__f"><a href="#" class="gt-chat__new">${T4("محادثة جديدة", "New chat", "Nuevo chat", "Nouvelle discussion")}</a> · <a href="https://wa.me/17089632552" target="_blank" rel="noopener">WhatsApp</a> · <a href="tel:+17089632552">+1 (708) 963-2552</a></footer>`;
    document.body.append(btn, box);
    const body = box.querySelector(".gt-chat__body"), start = box.querySelector(".gt-chat__start"), send = box.querySelector(".gt-chat__send");
    const paint = () => {
      const msgs = (state && state.messages) || [];
      start.hidden = !!state; send.hidden = !state;
      box.querySelector(".gt-chat__new").hidden = !state;
      body.innerHTML = msgs.map((m) => `<div class="gt-msg gt-msg--${m.dir === "in" ? "me" : "them"}"><div dir="auto">${esc(m.body)}</div><small>${m.dir === "in" ? T4("أنت", "You", "Tú", "Vous") : m.dir === "ai" ? T4("المساعد الذكي", "Assistant", "Asistente", "Assistant") : esc(m.author || "Green Travel")}</small></div>`).join("")
        + (state && state.waiting ? `<div class="gt-msg gt-msg--them gt-msg--typing"><div>•••</div></div>` : "")
        + (state && state.note ? `<p class="gt-chat__note">${esc(state.note)}</p>` : "");
      body.scrollTop = body.scrollHeight;
    };
    const merge = (list) => {
      const seen = new Set(state.messages.map((m) => m.at + m.dir + m.body));
      list.forEach((m) => { if (!seen.has(m.at + m.dir + m.body)) state.messages.push(m); });
      if (state.messages.length) state.last = state.messages[state.messages.length - 1].at;
      ls.set({ id: state.id, token: state.token, last: state.last, messages: state.messages.slice(-60) });
    };
    const poll = async () => {
      if (!state || box.hidden || busy) return;
      try { const r = await call({ action: "chat_poll", id: state.id, token: state.token, after: state.last || "" }); if (r.messages.length) { merge(r.messages); paint(); } }
      catch (e) { if (/Not found/.test(e.message)) { ls.del(); state = null; paint(); } }
    };
    const open = () => { box.hidden = false; btn.setAttribute("aria-expanded", "true"); paint(); (state ? send.message : start.name).focus(); poll(); clearInterval(timer); timer = setInterval(poll, 5000); };
    const close = () => { box.hidden = true; btn.setAttribute("aria-expanded", "false"); clearInterval(timer); btn.focus(); };
    btn.addEventListener("click", () => (box.hidden ? open() : close()));
    box.querySelector(".gt-chat__x").addEventListener("click", close);
    box.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    box.querySelector(".gt-chat__new").addEventListener("click", (e) => { e.preventDefault(); ls.del(); state = null; paint(); start.name.focus(); });
    start.addEventListener("submit", async (e) => {
      e.preventDefault();
      const message = start.message.value.trim();
      if (message.length < 2) return start.message.focus();
      const b = start.querySelector("[type=submit]"); b.disabled = true;
      state = { messages: [{ dir: "in", body: message, at: "" }], waiting: true };
      paint();
      try {
        const r = await call({ action: "chat_start", name: start.name.value.trim(), contact: start.contact.value.trim(), message, lang: (window.I18N && I18N.lang) || "en" });
        state = { id: r.id, token: r.token, messages: [], last: "" };
        merge(r.messages);
        if (!r.messages.some((m) => m.dir !== "in")) state.note = T4("وصلتنا رسالتك، وسيرد عليك أحد موظفينا هنا قريباً. للأمور العاجلة راسلنا على واتساب.", "We got your message; a team member will reply here shortly. For urgent matters, message us on WhatsApp.", "Recibimos tu mensaje; alguien del equipo te responderá aquí en breve. Para algo urgente, escríbenos por WhatsApp.", "Nous avons reçu votre message ; un membre de l'équipe vous répondra ici sous peu. Pour une urgence, écrivez-nous sur WhatsApp.");
        start.reset();
      } catch (er) {
        state = null;
        alert(T4("تعذّر الإرسال الآن. راسلنا على واتساب: +1 (708) 963-2552", "Couldn't send right now. Message us on WhatsApp: +1 (708) 963-2552", "No se pudo enviar. Escríbenos por WhatsApp: +1 (708) 963-2552", "Envoi impossible pour le moment. Écrivez-nous sur WhatsApp : +1 (708) 963-2552"));
      }
      b.disabled = false; paint(); if (state) send.message.focus();
    });
    send.message.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send.requestSubmit(); } });
    send.addEventListener("submit", async (e) => {
      e.preventDefault();
      const message = send.message.value.trim();
      if (!message || busy) return;
      busy = true; send.message.value = ""; state.note = "";
      state.messages.push({ dir: "in", body: message, at: "~" + Date.now() }); state.waiting = true; paint();
      try {
        const r = await call({ action: "chat_send", id: state.id, token: state.token, message, after: state.last || "" });
        state.messages = state.messages.filter((m) => !String(m.at).startsWith("~"));
        merge(r.messages);
        if (r.escalated) state.note = T4("حوّلنا محادثتك إلى أحد موظفينا، وسيرد هنا قريباً.", "We passed your chat to a team member, who will reply here shortly.", "Pasamos tu chat a alguien del equipo, que responderá aquí en breve.", "Votre discussion a été transmise à un membre de l'équipe, qui vous répondra ici sous peu.");
      } catch (er) { state.note = er.message; }
      state.waiting = false; busy = false; paint();
    });
    // Open the chat from any link with data-open-chat
    document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("[data-open-chat]"); if (a) { e.preventDefault(); open(); } });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
