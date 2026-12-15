# AURA

Assistente personale AI: chat, voce e conversazioni salvate sul dispositivo.
Applicazione web statica: solo HTML, CSS e JavaScript, senza build, senza server e senza chiavi segrete.

## Contenuto

    index.html        pagina principale
    css/style.css     interfaccia (temi chiaro e scuro automatici)
    js/config.js      configurazione (motore AI, lingua)
    js/storage.js     salvataggio locale delle conversazioni
    js/brain.js       motori AI: modalità dimostrativa e endpoint compatibile OpenAI
    js/voice.js       riconoscimento vocale del browser
    js/app.js         interfaccia e logica della chat

## Avvio sul computer

1. Apri `index.html` con un doppio clic: chat e salvataggio funzionano subito.
2. Per il microfono usa un piccolo server locale, perché i browser lo concedono solo su `localhost` o HTTPS.
   Dalla cartella del progetto: `python3 -m http.server 8080`, poi apri http://localhost:8080

## Uso sullo smartphone

Il microfono richiede HTTPS. Carica la cartella su un hosting statico gratuito
(GitHub Pages, Netlify o Cloudflare Pages) e apri l’indirizzo HTTPS sul telefono.
Su Android puoi usare il menu del browser e scegliere "Aggiungi a schermata Home".

## Modalità dimostrativa

Finché non colleghi un motore AI, AURA mostra la scritta "Modalità dimostrativa" e le sue risposte
sono segnaposto con l’etichetta "Demo". Non sono risposte di un’intelligenza artificiale.

## Collegare un motore AI

In `js/config.js` imposta `provider: "http"` e compila `endpoint` e `model` con un server compatibile
con il formato OpenAI `/v1/chat/completions`. Esempio gratuito e locale con Ollama:

    endpoint: "http://localhost:11434/v1/chat/completions"
    model: "llama3.2"

Ollama deve accettare l’origine della pagina (variabile `OLLAMA_ORIGINS`).
Non scrivere mai una chiave API in questi file: chiunque apra l’app potrebbe leggerla.
Per un servizio che richiede una chiave, crea un tuo server intermedio che la custodisce e punta `endpoint` a quello.
Per un motore diverso, registra un nuovo provider in `js/brain.js` con `AuraBrain.register({...})`.

## Privacy

- Le conversazioni sono nel `localStorage` del browser, su questo dominio e questo dispositivo.
- La voce usa il servizio di riconoscimento del browser: l’audio può essere inviato al produttore del browser (Google per Chrome, Apple per Safari).
- I caratteri vengono caricati da Google Fonts; senza connessione si usano quelli di sistema.
