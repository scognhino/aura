/* Configurazione di AURA. Qui NON vanno mai inserite chiavi segrete:
   questo file viene scaricato da chiunque apra l'app. */
window.AURA_CONFIG = {
  // "demo" = modalità dimostrativa (nessun motore AI)  |  "http" = endpoint compatibile OpenAI
  provider: "webllm",

  // Usato solo se provider = "http". Esempio per un modello locale con Ollama (gratuito, senza chiave):
  //   endpoint: "http://localhost:11434/v1/chat/completions", model: "llama3.2"
  http: {
    endpoint: "",
    model: "",
    systemPrompt: "Sei AURA, un assistente personale AI. Rispondi sempre in italiano, in modo chiaro, cordiale e conciso. Se non sai qualcosa, dillo."
  },

  language: "it-IT",   // lingua del riconoscimento vocale
  maxHistory: 20       // messaggi precedenti inviati al motore AI
};
