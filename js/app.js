/* Interfaccia di AURA: chat, voce, moduli, salvataggio. */
(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const cfg = window.AURA_CONFIG;
  const app = $("#app"), log = $("#log"), input = $("#input"), form = $("#composer"), mic = $("#mic"),
        send$ = $("#send"), stage = $("#stage"), scroller = $("#scroll"), toastEl = $("#toast"), reset = $("#reset");
  const orbs = document.querySelectorAll(".orb");

  let messages = AuraStorage.load(), busy = false, spoken = false, voiceMode = false, listening = false, talking = false;
  function state() {
    const v = listening ? "listening" : talking ? "speaking" : busy ? "thinking" : "idle";
    orbs.forEach(o => o.dataset.state = v);
    $("#voiceStatus").textContent = ({listening:"Ti ascolto…",speaking:"AURA sta parlando",thinking:"AURA sta elaborando…",idle:"Pronta ad ascoltare"})[v];
  }
  function mode(v) {
    voiceMode = v; app.classList.toggle("voice-mode", v);
    $("#voicePanel").hidden = !v;
    $("#chatMode").setAttribute("aria-pressed", !v);
    $("#voiceMode").setAttribute("aria-pressed", v);
    if(v && !spoken && !speak.disabled) speak.click();
    render(); state();
  }
  $("#chatMode").onclick = () => mode(false);
  $("#voiceMode").onclick = () => mode(true);
  const speak = $("#speak");
  speak.disabled = !("speechSynthesis" in window);
  speak.addEventListener("click", () => { spoken = !spoken; speak.textContent = spoken ? "Voce: on" : "Voce: off"; speak.setAttribute("aria-pressed", spoken); if (!spoken) { speechSynthesis.cancel(); talking = false; state(); } });
  window.addEventListener("aura-progress", e => { if (busy) { const m = messages[messages.length-1]; if (m && m.role === "aura") { m.text = e.detail; render(); } } });
  const save = () => AuraStorage.save(messages);
  const hhmm = t => new Date(t).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });

  /* ---------- Moduli e stato del motore AI ---------- */
  function modules() {
    const p = AuraBrain.active();
    return [
      { name: "Chat", desc: "Conversazioni salvate su questo dispositivo.", on: true },
      { name: "Voce", desc: AuraVoice.supported ? "Dettatura con il microfono del browser, in italiano." : "Questo browser non supporta il riconoscimento vocale.", on: AuraVoice.supported },
      { name: "Motore AI", desc: p.demo ? "Modalità dimostrativa: nessun motore collegato." : "Configurato: " + p.name + ". Il modello si carica al primo messaggio.", on: !p.demo },
      { name: "Memoria", desc: "Ricordare cosa ti serve tra una conversazione e l’altra.", on: false },
      { name: "Calendario", desc: "Impegni e promemoria.", on: false },
      { name: "Le tue app", desc: "Collegamenti con le applicazioni che usi.", on: false }
    ];
  }
  function updateBrainUI() {
    $("#mods").innerHTML = modules().map(m =>
      `<li class="mod ${m.on ? "on" : ""}"><span class="dot"></span><span><b>${m.name}</b><em>${m.on ? "attivo" : "non collegato"}</em></span><small>${m.desc}</small></li>`).join("");
    const p = AuraBrain.active(), c = $("#brainChip");
    c.lastChild.textContent = p.demo ? "Modalità dimostrativa" : "Motore AI: " + p.name;
    c.classList.toggle("demo-on", p.demo);
    $("#demo").hidden = !p.demo;
  }

  /* ---------- Conversazione ---------- */
  function render() {
    log.textContent = "";
    for (const m of messages) {
      const d = document.createElement("div"); d.className = "msg " + m.role;
      if (m.demo) { const g = document.createElement("span"); g.className = "tag"; g.textContent = "Demo"; d.append(g); }
      d.append(document.createTextNode(m.text));
      if (m.role !== "system") { const t = document.createElement("time"); t.textContent = hhmm(m.ts); d.append(t); }
      log.append(d);
    }
    stage.style.display = messages.length || voiceMode ? "none" : "";
    const last = [...messages].reverse().find(m => m.role === "aura" || m.role === "system");
    $("#voiceReply").textContent = last ? last.text : "Tocca il microfono per parlare.";
    scroller.scrollTop = scroller.scrollHeight;
  }
  function add(role, text) { messages.push({ role, text, ts: Date.now() }); save(); render(); }

  async function submit(text) {
    text = text.trim(); if (!text || busy) return;
    add("user", text);
    const p = AuraBrain.active();
    busy = true; state(); send$.disabled = true;
    const m = { role: "aura", text: "…", ts: Date.now() }; if (p.demo) m.demo = true;
    messages.push(m); render();
    const history = messages.filter(x => x !== m && x.role !== "system").slice(-cfg.maxHistory);
    let note = "";
    try { m.text = await p.respond(history); if (spoken && !p.demo) { const u = new SpeechSynthesisUtterance(m.text); u.lang = cfg.language; speechSynthesis.cancel(); u.onstart = () => { talking = true; state(); }; u.onend = u.onerror = () => { talking = false; state(); }; speechSynthesis.speak(u); } }
    catch (e) {
      note = e instanceof TypeError ? "Errore di caricamento AI. Controlla la connessione e la compatibilità WebGPU." : (e && e.message) || "Non è stato possibile ottenere una risposta.";
      messages.splice(messages.indexOf(m), 1);
    }
    if (note) messages.push({ role: "system", text: note, ts: Date.now() });
    save(); busy = false; state(); grow(); render();
  }

  function grow() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 140) + "px"; send$.disabled = busy || !input.value.trim(); }
  input.addEventListener("input", grow);
  const coarse = matchMedia("(pointer:coarse)").matches;
  input.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !coarse) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener("submit", e => { e.preventDefault(); if (busy) return; const t = input.value; input.value = ""; grow(); submit(t); });

  /* ---------- Voce ---------- */
  let tt; function toast(msg) { toastEl.textContent = msg; toastEl.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove("show"), 4500); }
  function setListening(v) {
    mic.setAttribute("aria-pressed", v);
    mic.setAttribute("aria-label", v ? "Interrompi l’ascolto" : "Parla con AURA");
    input.placeholder = v ? "Ti ascolto…" : "Scrivi ad AURA";
    listening = v; state();
  }
  const voice = AuraVoice.supported ? AuraVoice.create({
    lang: cfg.language,
    onPartial: t => { input.value = t; grow(); },
    onFinal: t => { input.value = ""; grow(); submit(t); },
    onState: setListening,
    onError: toast
  }) : null;
  if (!voice) { mic.disabled = true; mic.title = "Riconoscimento vocale non supportato da questo browser"; }
  mic.addEventListener("click", () => { if (voice && !busy) { if (talking) { speechSynthesis.cancel(); talking = false; state(); } voice.toggle(); } });

  /* ---------- Interfaccia ---------- */
  const toggle = o => app.classList.toggle("open", o);
  $("#menu").addEventListener("click", () => toggle(true));
  $("#scrim").addEventListener("click", () => toggle(false));
  document.addEventListener("keydown", e => { if (e.key === "Escape") toggle(false); });
  let armed = 0;
  reset.addEventListener("click", () => {
    if (busy || !messages.length) return;
    if (!armed) { armed = setTimeout(() => { armed = 0; reset.textContent = "Nuova conversazione"; }, 3000); reset.textContent = "Conferma: cancella tutto"; return; }
    clearTimeout(armed); armed = 0; reset.textContent = "Nuova conversazione"; messages = []; save(); render();
  });

  updateBrainUI(); render(); grow();
})();
