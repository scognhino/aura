(() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  window.AuraVoice = {
    supported: !!SR,
    create({lang,onPartial,onFinal,onState,onError,onEmpty}) {
      let rec=null;
      function start(){
        if(rec) return;
        const r=new SR(); rec=r; let text="", failed=false, cancelled=false;
        r.lang=lang; r.interimResults=true; r.continuous=false;
        r.onresult=e=>{
          if(cancelled)return;
          let interim=""; text="";
          for(const result of e.results){ if(result.isFinal)text+=result[0].transcript;else interim+=result[0].transcript; }
          onPartial((text+interim).trim());
        };
        r.onerror=e=>{failed=true;if(!cancelled)onError(e.error);};
        r.onend=()=>{ if(rec!==r)return;rec=null;onState(false);if(!failed&&!cancelled){if(text.trim())onFinal(text.trim());else onEmpty();}};
        r._cancel=()=>{cancelled=true;try{r.abort();}catch{}};
        try {r.start();onState(true);}catch(e){rec=null;onState(false);onError(e.message);}
      }
      return {start,cancel(){if(rec)rec._cancel();},get active(){return !!rec;}};
    }
  };
})();
