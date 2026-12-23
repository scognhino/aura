(() => {
  let queue=[], active=null, generation=0;
  const browser="speechSynthesis" in window;
  function cancel(){
    generation++;
    const a=active;active=null;queue=[];
    if(a){a.controller.abort();a.stop?.();}
    if(browser)speechSynthesis.cancel();
  }
  async function pump(){
    if(active||!queue.length)return;
    const job=queue.shift(), mark=generation;
    const a={controller:new AbortController(),stop:null};active=a;
    const check=()=>mark===generation;
    function browserSpeak(){
      return new Promise((resolve,reject)=>{
        if(!browser){reject(Error("Sintesi vocale del dispositivo non disponibile."));return;}
        const u=AuraVoiceSettings.apply(new SpeechSynthesisUtterance(job.text),job.settings);
        u.onstart=()=>{if(check())job.onStart?.();};
        u.onend=resolve;u.onerror=()=>reject(Error("Voce del dispositivo non disponibile."));
        a.stop=resolve;
        speechSynthesis.speak(u);
      });
    }
    try{
      if(job.settings.voiceURI===AuraVoiceSettings.ISABELLA&&AuraVoiceSettings.canEdge){
        // Split long replies without losing text.
        const chunks=job.text.match(/[\s\S]{1,3500}/g)||[];
        for(const text of chunks){
          const res=await fetch("/tts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,rate:Math.round((job.settings.rate-1)*100),pitch:Math.round((job.settings.pitch-1)*100)}),signal:a.controller.signal});
          if(!res.ok)throw Error("Isabella non disponibile (HTTP "+res.status+"). Controlla il server e Internet.");
          const blob=await res.blob();if(!check())return;
          const url=URL.createObjectURL(blob), audio=new Audio(url);
          try{
            await new Promise((resolve,reject)=>{
              audio.onended=resolve;audio.onerror=()=>reject(Error("Impossibile riprodurre Isabella."));
              a.stop=()=>{audio.pause();resolve();};
              audio.play().then(()=>{if(check())job.onStart?.();}).catch(reject);
            });
          }finally{URL.revokeObjectURL(url);}
          if(!check())return;
        }
      }else await browserSpeak();
      if(check())job.onEnd?.();
    }catch(e){if(check())job.onError?.(e.message||"Errore della voce.");}
    finally{if(check()){active=null;pump();}}
  }
  window.AuraTTS={supported:browser||typeof Audio==="function",cancel,say(text,settings,events={}){queue.push({text,settings,...events});pump();}};
})();
