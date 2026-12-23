/* Preferenze della sintesi vocale del browser. */
(() => {
  const KEY="aura:voice:v2";
  const ISABELLA="edge:Isabella";
  const canEdge=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const defaults={voiceURI:canEdge?ISABELLA:"",rate:1,pitch:1};
  const clamp=(n,min,max,fallback)=>Number.isFinite(Number(n))?Math.min(max,Math.max(min,Number(n))):fallback;
  function normalize(p={}){
    return {voiceURI:typeof p.voiceURI==="string"&&(canEdge||p.voiceURI!==ISABELLA)?p.voiceURI:defaults.voiceURI,rate:clamp(p.rate,.7,1.4,1),pitch:clamp(p.pitch,.7,1.4,1)};
  }
  function load(){try{return normalize(JSON.parse(localStorage.getItem(KEY)||"{}")||{});}catch{return {...defaults};}}
  function save(p){const v=normalize(p);localStorage.setItem(KEY,JSON.stringify(v));return v;}
  function voices(){return "speechSynthesis" in window?speechSynthesis.getVoices():[];}
  function list(){return [...voices()].sort((a,b)=>Number(/^it(?:-|$)/i.test(b.lang))-Number(/^it(?:-|$)/i.test(a.lang))||a.name.localeCompare(b.name));}
  function apply(u,p=load()){
    const settings=normalize(p);
    const all=voices();
    const voice=all.find(v=>v.voiceURI===settings.voiceURI)||all.find(v=>/^it(?:-|$)/i.test(v.lang)&&v.default)||all.find(v=>/^it(?:-|$)/i.test(v.lang));
    if(voice){u.voice=voice;u.lang=voice.lang;}else u.lang="it-IT";
    u.rate=settings.rate;u.pitch=settings.pitch;return u;
  }
  window.AuraVoiceSettings={load,save,list,apply,defaults:{...defaults},ISABELLA,canEdge};
})();
