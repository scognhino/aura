/* Router dei cervelli: servizi online con chiave dell'utente, in ordine; per ultimo il motore locale. */
(() => {
  const L=()=>window.AuraLocal, CFG="aura:brains:v1", now=()=>Date.now();
  const providers={
    gemini:{name:"Gemini",kind:"gemini",base:"https://generativelanguage.googleapis.com/v1beta",help:"aistudio.google.com/apikey"},
    groq:{name:"Groq",kind:"openai",base:"https://api.groq.com/openai/v1",help:"console.groq.com/keys"},
    openrouter:{name:"OpenRouter",kind:"openai",base:"https://openrouter.ai/api/v1",help:"openrouter.ai/keys (modelli «:free»)"},
    custom:{name:"Altro (compatibile OpenAI)",kind:"openai",base:"",help:"quella del servizio scelto"}
  };
  const ids=Object.keys(providers);
  const cfg={order:[...ids],ctx:false,p:Object.fromEntries(ids.map(i=>[i,{ok:false,on:true,model:"",base:""}]))};
  try{
    const s=JSON.parse(localStorage.getItem(CFG)||"null");
    if(s){cfg.ctx=!!s.ctx;const o=(s.order||[]).filter(i=>ids.includes(i));cfg.order=[...o,...ids.filter(i=>!o.includes(i))];for(const i of ids)Object.assign(cfg.p[i],s.p?.[i]);}
  }catch{}
  const keys={}, cool={}, picked={};   // le chiavi restano solo in memoria (salvate cifrate dalla cassaforte)
  const save=()=>{try{localStorage.setItem(CFG,JSON.stringify(cfg));}catch{}window.dispatchEvent(new CustomEvent("aura-brains-changed"));};
  const base=i=>(i==="custom"?cfg.p.custom.base:providers[i].base).replace(/\/+$/,"");
  const usable=i=>{const c=cfg.p[i];return c.on&&c.ok&&!!keys[i]&&(i!=="custom"||/^https:\/\/[^\s@]+$/i.test(c.base))&&!(cool[i]>now());};
  const active=()=>cfg.order.filter(usable);
  const http=(r,j)=>{const e=Error(String(j?.error?.message||j?.message||"HTTP "+r.status).slice(0,160));e.status=r.status;e.retry=Number(r.headers?.get?.("retry-after"))||0;return e;};
  const bad=/whisper|tts|guard|embed|moderation|image|vision|audio|live|robotics|computer|orpheus|playai|distil/i;
  const pref={groq:[/llama-3\.3-70b/,/llama-3\.1-8b/,/gpt-oss/,/qwen/],openrouter:[/llama/,/gemma/,/qwen/,/mistral/]};
  async function pickModel(i,signal){
    const c=cfg.p[i];if(c.model)return c.model;if(picked[i])return picked[i];
    if(i==="custom")throw Error("indica il nome del modello");
    let list,r,j;
    if(providers[i].kind==="gemini"){
      r=await fetch(base(i)+"/models?pageSize=200",{headers:{"x-goog-api-key":keys[i]},signal});j=await r.json();if(!r.ok)throw http(r,j);
      list=(j.models||[]).filter(m=>m.supportedGenerationMethods?.includes("generateContent")&&/flash/.test(m.name)).map(m=>m.name.replace("models/","")).filter(m=>!bad.test(m));
      const sc=m=>(/lite/.test(m)?2:0)+(/preview|exp/.test(m)?0:1);
      list.sort((a,b)=>sc(b)-sc(a)||b.localeCompare(a,undefined,{numeric:true}));
    }else{
      r=await fetch(base(i)+"/models",{headers:{Authorization:"Bearer "+keys[i]},signal});j=await r.json();if(!r.ok)throw http(r,j);
      list=(j.data||[]).map(m=>m.id);if(i==="openrouter")list=list.filter(m=>m.endsWith(":free"));
      list=list.filter(m=>!bad.test(m));const p=pref[i]||[],rank=m=>p.findIndex(x=>x.test(m))+1||99;
      list.sort((a,b)=>rank(a)-rank(b));
    }
    if(!list.length)throw Error("nessun modello adatto disponibile");
    return picked[i]=list[0];
  }
  async function call(i,msgs,signal){
    const model=await pickModel(i,signal);let r,j,text;
    if(providers[i].kind==="gemini"){
      const system=msgs.filter(m=>m.role==="system").map(m=>m.content).join("\n");
      const contents=msgs.filter(m=>m.role!=="system").map(m=>({role:m.role==="assistant"?"model":"user",parts:[{text:m.content}]}));
      r=await fetch(`${base(i)}/models/${model}:generateContent`,{method:"POST",signal,headers:{"Content-Type":"application/json","x-goog-api-key":keys[i]},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents,generationConfig:{temperature:.3,maxOutputTokens:600}})});
      j=await r.json();if(!r.ok)throw http(r,j);
      text=(j.candidates?.[0]?.content?.parts||[]).map(p=>p.text||"").join("");
    }else{
      r=await fetch(base(i)+"/chat/completions",{method:"POST",signal,headers:{"Content-Type":"application/json",Authorization:"Bearer "+keys[i]},body:JSON.stringify({model,messages:msgs,temperature:.3,max_tokens:600})});
      j=await r.json();if(!r.ok)throw http(r,j);
      text=j.choices?.[0]?.message?.content||"";
    }
    text=String(text).replace(/<think>[\s\S]*?<\/think>/gi,"").trim();
    if(!text)throw Error("risposta vuota");
    return {text,model};
  }
  function penalty(i,e){
    const s=e.status;
    if(s===401||s===403)cool[i]=now()+3600e3;                 // chiave o permessi: non insistere
    else if(s===429)cool[i]=now()+(e.retry||90)*1e3;          // limite raggiunto: riprova più tardi
    else if(s===400||s===404){delete picked[i];cool[i]=now()+60e3;}
    else cool[i]=now()+30e3;
  }
  const why=e=>e.status===429?"limite raggiunto":e.status===401||e.status===403?"chiave non accettata":e.message;
  async function respond(history,onChunk,signal){
    const msgs=L().messagesFor(history,"balanced",cfg.ctx), errs=[];
    let n=0;
    for(const i of active()){
      if(signal.aborted)throw Error("Generazione interrotta.");
      try{
        const {text,model}=await call(i,msgs,signal);
        onChunk(text,providers[i].name+" · "+model+(n?" · riserva":""));
        window.dispatchEvent(new CustomEvent("aura-brains-changed"));
        return text;
      }catch(e){
        if(signal.aborted)throw Error("Generazione interrotta.");
        penalty(i,e);errs.push(providers[i].name+": "+why(e));n++;
      }
    }
    window.dispatchEvent(new CustomEvent("aura-brains-changed"));
    if(L().status==="ready")return L().respond(history,onChunk,signal);
    if(errs.length)throw Error("Nessun cervello online ha risposto ("+errs.join("; ")+"). Riprova più tardi o attiva il motore locale.");
    if(window.AuraVault?.exists()&&!Object.keys(keys).length)throw Error("Le chiavi sono cifrate e bloccate: sbloccale da «Cervelli».");
    throw Error("Nessun cervello pronto. Apri «Cervelli» per aggiungere un servizio online oppure premi «Attiva AI» per il motore locale. Agenda e memoria funzionano comunque.");
  }
  async function test(i){
    const {model}=await call(i,[{role:"system",content:"Rispondi in italiano."},{role:"user",content:"Rispondi solo: ok"}],new AbortController().signal);
    delete cool[i];return model;
  }
  window.AuraBrain={providers,cfg,keys,cool,save,respond,test,
    load:c=>L().load(c),reset:r=>L().reset(r),messagesFor:(...a)=>L().messagesFor(...a),
    get status(){return L().status;},get model(){return L().model;},
    activeCount:()=>active().length,
    idle:()=>{const n=active().length;return n?n+(n>1?" cervelli online":" cervello online"):"AI non attiva";}};
})();
