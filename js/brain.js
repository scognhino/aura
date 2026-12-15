/* Motori AI. Un "provider" è un oggetto con:
     id, name, demo (true se è solo dimostrativo), ready() e respond(history) -> Promise<string>
   history = [{role:"user"|"aura", text}, ...]. Per collegarne uno nuovo: AuraBrain.register({...})
   e scrivi il suo id in config.js. */
(() => {
  const cfg = window.AURA_CONFIG;
  let demoCount = 0;

  const demo = {
    id: "demo", name: "Modalità dimostrativa", demo: true,
    ready: () => true,
    async respond() {
      demoCount++;
      return demoCount === 1
        ? "Modalità dimostrativa: ho ricevuto il tuo messaggio, ma nessun motore AI è collegato, quindi non posso elaborare una risposta. Chat, salvataggio e voce funzionano già."
        : "Modalità dimostrativa: messaggio ricevuto, nessun motore AI collegato.";
    }
  };

  const http = {
    id: "http", name: "endpoint compatibile OpenAI", demo: false,
    ready: () => !!(cfg.http && cfg.http.endpoint && cfg.http.model),
    async respond(history) {
      const c = cfg.http;
      const messages = [{ role: "system", content: c.systemPrompt }]
        .concat(history.map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.text })));
      const r = await fetch(c.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: c.model, messages, stream: false })
      });
      if (!r.ok) throw new Error("Il server AI ha risposto con errore " + r.status + ".");
      const j = await r.json();
      const t = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (!t) throw new Error("Risposta del server AI non riconosciuta.");
      return t;
    }
  };

  let enginePromise;
  const local = {
    id: "webllm", name: "Qwen 2.5 locale", demo: false,
    ready: () => true,
    async respond(history) {
      if (!navigator.gpu) throw new Error("WebGPU non disponibile: apri AURA in Chrome tramite HTTPS o localhost.");
      if (!enginePromise) {
        enginePromise = (async () => {
          const { CreateMLCEngine } = await import("https://esm.run/@mlc-ai/web-llm@0.2.79");
          return CreateMLCEngine("Qwen2.5-1.5B-Instruct-q4f16_1-MLC", {
            initProgressCallback: p => window.dispatchEvent(new CustomEvent("aura-progress", {detail: p.text}))
          });
        })().catch(e => { enginePromise = null; throw e; });
      }
      const engine = await enginePromise;
      window.dispatchEvent(new CustomEvent("aura-progress", {detail: "AURA sta elaborando…"}));
      const messages = [{role:"system",content:cfg.http.systemPrompt}, ...history.filter(m => !m.demo).slice(-6).map(m => ({role:m.role === "user" ? "user" : "assistant",content:m.text}))];
      const result = await engine.chat.completions.create({messages, max_tokens: 160, temperature: 0.4, frequency_penalty: 0.5, presence_penalty: 0.2});
      return result.choices[0].message.content || "Non ho ottenuto una risposta.";
    }
  };
  const providers = { demo, http, webllm: local };
  window.AuraBrain = {
    register(p) { providers[p.id] = p; },
    /* Il provider scelto in config.js se è pronto, altrimenti la modalità dimostrativa. */
    active() { const p = providers[cfg.provider]; return p && p.ready() ? p : demo; }
  };
})();
