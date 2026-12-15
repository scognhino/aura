/* Voce: riconoscimento vocale del browser (Web Speech API). Non esiste in tutti i browser. */
(() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const ERRORS = {
    "not-allowed": "Microfono non autorizzato. Consenti l’accesso al microfono nelle impostazioni del browser.",
    "service-not-allowed": "Il browser non permette il microfono in questa pagina. Servono HTTPS oppure localhost.",
    "no-speech": "Non ho sentito nulla. Tocca il microfono e riprova.",
    "audio-capture": "Nessun microfono trovato su questo dispositivo.",
    "network": "Il riconoscimento vocale richiede una connessione internet."
  };
  window.AuraVoice = {
    supported: !!SR,
    create({ lang, onPartial, onFinal, onState, onError }) {
      let rec = null, listening = false, finalText = "";
      function start() {
        rec = new SR(); rec.lang = lang; rec.interimResults = true; rec.continuous = false; finalText = "";
        rec.onresult = e => {
          let interim = ""; finalText = "";
          for (const r of e.results) { if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript; }
          onPartial((finalText + interim).trim());
        };
        rec.onerror = e => { if (e.error !== "aborted") onError(ERRORS[e.error] || "Errore del riconoscimento vocale: " + e.error); };
        rec.onend = () => { listening = false; onState(false); const t = finalText.trim(); if (t) onFinal(t); };
        try { rec.start(); listening = true; onState(true); }
        catch (e) { onError("Impossibile avviare il microfono."); onState(false); }
      }
      return { toggle() { if (listening && rec) rec.stop(); else start(); } };
    }
  };
})();
