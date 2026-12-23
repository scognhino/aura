(() => {
  "use strict";
  const $=s=>document.querySelector(s), cfg=window.AURA_CONFIG;
  const app=$("#app"), log=$("#log"), input=$("#input"), form=$("#composer"), mic=$("#mic"), orb=$("#orbAction"), stage=$("#stage"), scroll=$("#scroll"), speak=$("#speak"), stop=$("#stop"), endVoice=$("#endVoice");
  let messages=AuraStorage.load(), session=false, listening=false, busy=false, spoken=false, talking=false, controller, target="", current=null, currentNode=null, lastState="", utterances=0, speechEpoch=0, spokenUntil=0, failed=false, timer=0, toastTimer=0;
  const canSpeak=AuraTTS.supported;
  function toast(t){$("#toast").textContent=t;$("#toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("#toast").classList.remove("show"),4000);}
  function state(){
    const v=listening?"listening":talking?"speaking":busy?(target?"writing":"thinking"):"idle";
    const key=[v,session,busy].join("|");
    if(key!==lastState){
      lastState=key;
      app.classList.toggle("generating",busy);
      document.querySelectorAll(".orb").forEach(o=>o.dataset.state=v);
      $("#voiceStatus").textContent=({listening:"Ti ascolto…",speaking:"AURA sta parlando",writing:"AURA sta rispondendo…",thinking:"AURA sta elaborando…",idle:session?"Conversazione vocale attiva":"Come posso aiutarti?"})[v];
      $("#voiceHint").textContent=session?"Tocca la sfera per terminare l’ascolto automatico.":"Tocca la sfera per parlare, oppure scrivi.";
      orb.setAttribute("aria-pressed",session); orb.setAttribute("aria-label",session?"Termina conversazione vocale":"Avvia conversazione vocale");
      mic.setAttribute("aria-pressed",session);endVoice.hidden=!session;stop.hidden=!busy;
    }
    sendDisabled();
  }
  function sendDisabled(){ $("#send").disabled=busy||!input.value.trim(); }
  function atBottom(){return scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<100;}
  function follow(){scroll.scrollTop=scroll.scrollHeight;}
  function tagText(m){return m.agenda?"Agenda locale":m.memory?"Memoria locale":m.ai?(m.aiName||"AI locale")+(m.incomplete?" · incompleta":""):m.demo?"Demo":"";}
  function updateTag(d,m){
    const text=tagText(m), old=d.querySelector(".tag");
    if(!text){old?.remove();return;}
    if(old){if(old.textContent!==text)old.textContent=text;return;}
    const tag=document.createElement("span");tag.className="tag";tag.textContent=text;d.prepend(tag);
  }
  function messageNode(m){
    const d=document.createElement("div");d.className="msg "+m.role;
    const body=document.createElement("span");body.className="message-text";body.textContent=m.text;d.append(body);
    updateTag(d,m);
    if(m.role!=="system"){const t=document.createElement("time");t.textContent=new Date(m.ts).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"});d.append(t);}
    return d;
  }
  function render(){
    const frag=document.createDocumentFragment();
    for(const m of messages)frag.append(messageNode(m));
    log.replaceChildren(frag);
    app.classList.toggle("has-messages",!!messages.length);follow();
  }
  function append(m,force=false){
    const pinned=force||atBottom(),d=messageNode(m);
    messages.push(m);log.append(d);
    while(messages.length>200){messages.shift();log.firstElementChild?.remove();}
    app.classList.toggle("has-messages",!!messages.length);
    if(pinned)follow();
    return d;
  }
  function save(){AuraStorage.save(messages);}
  function add(role,text,demo=false){append({role,text,ts:Date.now(),demo},role==="user");save();}
  const display=AuraStreamDisplay.create(t=>{
    if(!current||!currentNode)return;
    const pinned=atBottom();
    current.text=t;
    currentNode.querySelector(".message-text").textContent=t;
    if(pinned)follow();
  });

  function cancelSpeech(){speechEpoch++;utterances=0;talking=false;AuraTTS.cancel();}
  function resume(){
    clearTimeout(timer);
    if(!session||busy||utterances||listening||document.hidden||failed)return;
    timer=setTimeout(()=>{if(session&&!busy&&!utterances&&!listening&&!document.hidden&&!failed)voice?.start();},350);
  }
  function setSpoken(v){spoken=canSpeak&&v;speak.textContent=spoken?"Voce: on":"Voce: off";speak.setAttribute("aria-pressed",spoken);if(!spoken)cancelSpeech();state();}
  function speakPart(final=false){
    if(!spoken||!canSpeak||failed)return;
    const rest=target.slice(spokenUntil), parts=[...rest.matchAll(/[.!?](?=\s|$)/g)];
    const n=final?rest.length:parts.length?parts.at(-1).index+1:0;
    if(!n)return;
    const t=rest.slice(0,n).trim();spokenUntil+=n;if(!t)return;
    const epoch=speechEpoch;utterances++;
    let ended=false;
    const finish=()=>{if(ended||epoch!==speechEpoch)return;ended=true;utterances=Math.max(0,utterances-1);talking=utterances>0;state();resume();};
    AuraTTS.say(t,AuraVoiceSettings.load(),{
      onStart:()=>{if(epoch===speechEpoch){talking=true;state();}},
      onEnd:finish,
      onError:err=>{if(epoch===speechEpoch){toast(err);endSession();}}
    });
  }
  function endSession(){session=false;clearTimeout(timer);voice?.cancel();cancelSpeech();input.value="";grow();state();}
  function toggleSession(){
    if(session){endSession();return;}
    if(!voice){toast("Riconoscimento vocale non disponibile.");return;}
    if(busy){toast("Attendi o interrompi la risposta.");return;}
    failed=false;session=true;setSpoken(true);voice.start();state();
  }
  const voice=AuraVoice.supported?AuraVoice.create({
    lang:cfg.language,
    onPartial:t=>{input.value=t;grow();},
    onFinal:t=>{input.value="";grow();submit(t);},
    onState:v=>{listening=v;state();},
    onError:e=>{endSession();toast("Microfono: "+e);},
    onEmpty:()=>{endSession();toast("Nessuna voce rilevata. Tocca la sfera per riprovare.");}
  }):null;
  orb.disabled=mic.disabled=!voice;speak.disabled=!canSpeak;
  orb.onclick=mic.onclick=toggleSession;endVoice.onclick=endSession;
  speak.onclick=()=>setSpoken(!spoken);
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&session)endSession();});
  function receive(t){
    if(controller.signal.aborted)return;
    const first=!target;
    target=t;
    if(first){
      current.text="";currentNode.querySelector(".message-text").textContent="";
      updateTag(currentNode,current);state();
    }
    display.push(t);speakPart();
  }
  stop.onclick=()=>{controller?.abort();endSession();display.stop();};
  async function submit(t){
    t=t.trim();if(!t||busy)return;
    if(listening)voice.cancel();
    add("user",t);controller=new AbortController();busy=true;failed=false;target="";spokenUntil=0;display.reset();cancelSpeech();state();
    current={role:"aura",text:"…",ts:Date.now()};currentNode=append(current,true);
    try{
      const memAnswer=AuraMemory.command(t);
      const agendaAnswer=memAnswer===null?(AuraAgenda.command(t)??AuraPersonal.query(t)):null;
      let answer;
      if(memAnswer!==null){
        current.demo=false; current.memory=true;
        $("#brainChip").lastChild.textContent="Memoria locale";
        answer=memAnswer;
      }else if(agendaAnswer!==null){
        current.demo=false; current.agenda=true;
        $("#brainChip").lastChild.textContent="Agenda locale";
        answer=agendaAnswer;
      }else{
        current.demo=false;current.ai=true;$("#brainChip").lastChild.textContent="Cervello AI…";
        answer=await AuraBrain.respond(messages.slice(0,-1),(t,n)=>{current.aiName=n;$("#brainChip").lastChild.textContent=n;receive(t);},controller.signal);
      }
      if(!controller.signal.aborted){receive(answer);display.flush(answer);speakPart(true);}
    }catch(e){failed=true;cancelSpeech();endSession();if(!target||!current.text||current.text==="…"){messages.pop();currentNode?.remove();}else{current.incomplete=true;updateTag(currentNode,current);}add("system",controller.signal.aborted?"Generazione interrotta.":e.message);}
    finally{display.stop();current=null;currentNode=null;busy=false;target="";save();state();resume();}
  }
  function grow(){input.style.height="auto";input.style.height=Math.min(input.scrollHeight,140)+"px";sendDisabled();}
  input.addEventListener("input",grow);
  input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&!matchMedia("(pointer:coarse)").matches){e.preventDefault();form.requestSubmit();}});
  form.onsubmit=e=>{e.preventDefault();if(busy)return;const t=input.value;input.value="";grow();submit(t);};
  const aiSelect=$("#aiModel"), aiLoad=$("#aiLoad"), aiUnload=$("#aiUnload"), aiStatus=$("#aiStatus"), aiProgress=$("#aiProgress");
  const mods=[["Chat","Disponibile in locale",true],["Voce","Conversazione su richiesta",true],["Motore locale","Non attivo",false],["Memoria","Ricordi salvati sul dispositivo",true],["Gmail","Non collegata",false],["ClasseViva","Non collegata",false],["Knowunity","Non collegata",false],["FIP Stats","Non collegata",false],["Calendario","Agenda locale attiva",true],["Cervelli online","Non configurati",false]];
  function renderMods(){$("#mods").innerHTML=mods.map(([n,d,on])=>`<li class="mod ${on?"on":""}"><span class="dot"></span><span><b>${n}</b></span><small>${d}</small></li>`).join("");}
  renderMods();
  function refreshBrains(){const n=AuraBrain.activeCount();mods[9]=["Cervelli online",n?n+(n>1?" attivi":" attivo"):(AuraVault.exists()?"Chiavi bloccate":"Non configurati"),n>0];renderMods();if(!busy)$("#brainChip").lastChild.textContent=AuraBrain.idle();}
  window.addEventListener("aura-brains-changed",refreshBrains);refreshBrains();
  window.addEventListener("aura-ai-state",e=>{
    const {state:st,text,progress,model}=e.detail;
    aiStatus.textContent=text;aiProgress.hidden=st!=="loading";
    if(typeof progress==="number")aiProgress.value=Math.max(0,Math.min(1,progress));else aiProgress.removeAttribute("value");
    aiLoad.hidden=st==="loading"||st==="ready"||st==="generating";aiUnload.hidden=st==="off";aiSelect.disabled=st!=="off";
    $("#brainChip").lastChild.textContent=st==="ready"?model+" pronto":st==="generating"?model:st==="loading"?"Caricamento "+model:AuraBrain.idle();
    mods[2]=["Motore locale",st==="ready"||st==="generating"?model:st==="loading"?"Caricamento":"Non attivo",st==="ready"||st==="generating"];renderMods();
  });
  aiLoad.onclick=()=>{if(busy)return;if(["auto","gemma"].includes(aiSelect.value)&&!confirm("Gemma 4 E2B necessita di circa 3,8 GB di memoria grafica secondo WebLLM. Il primo download del modello è voluminoso e potrebbe non funzionare su questo Mac. Vuoi provare?"))return;AuraBrain.load(aiSelect.value).catch(()=>{});};
  aiUnload.onclick=()=>{if(busy)controller?.abort();else AuraBrain.reset();};
  $("#menu").onclick=()=>app.classList.add("open");$("#scrim").onclick=()=>app.classList.remove("open");
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){app.classList.remove("open");if(session)endSession();}});
  $("#reset").onclick=()=>{if(busy)return;if(confirm("Cancellare la conversazione salvata?")){endSession();messages=[];save();render();}};
  const dialog=$("#memoryDialog"), key=$("#memoryKey"), value=$("#memoryValue"), feedback=$("#memoryFeedback");
  function listMemory(){
    const list=$("#memoryList");list.replaceChildren();
    const entries=AuraMemory.load();
    if(!entries.length){const p=document.createElement("p");p.textContent="Nessun ricordo salvato.";list.append(p);}
    for(const entry of entries){
      const row=document.createElement("div");row.className="memory-entry";
      const title=document.createElement("strong");title.textContent=entry.key;
      const body=document.createElement("p");body.textContent=entry.value;
      const edit=document.createElement("button");edit.className="ghost";edit.textContent="Modifica";edit.onclick=()=>{key.value=entry.key;value.value=entry.value;key.focus();};
      const del=document.createElement("button");del.className="ghost";del.textContent="Elimina";del.onclick=()=>{try{AuraMemory.remove(entry.key);listMemory();}catch(e){feedback.textContent=e.message;}};
      row.append(title,body,edit,del);list.append(row);
    }
    $("#memoryClear").disabled=!entries.length;
  }
  $("#memoryOpen").onclick=()=>{if(session)endSession();feedback.textContent="";listMemory();dialog.showModal();};
  $("#memoryClose").onclick=()=>dialog.close();
  $("#memoryForm").onsubmit=e=>{e.preventDefault();try{AuraMemory.set(key.value,value.value);key.value="";value.value="";feedback.textContent="Ricordo salvato.";listMemory();}catch(err){feedback.textContent=err.message;}};
  $("#memoryClear").onclick=()=>{if(confirm("Eliminare tutti i ricordi permanenti?")){try{AuraMemory.clear();listMemory();feedback.textContent="Ricordi eliminati.";}catch(err){feedback.textContent=err.message;}}};
  const ad=$("#agendaDialog"), an=$("#agendaName"), day=$("#agendaDate"), time=$("#agendaTime"), end=$("#agendaEnd"), repeat=$("#agendaRepeat"), af=$("#agendaFeedback");
  let editing=null;
  function resetAgenda(){editing=null;an.value="";day.value=AuraAgenda.iso(new Date());time.value="";end.value="";repeat.value="none";$("#agendaSave").textContent="Aggiungi impegno";$("#agendaCancel").hidden=true;}
  function listAgenda(){
    const list=$("#agendaList");list.replaceChildren();
    const entries=AuraAgenda.events();
    if(!entries.length){const p=document.createElement("p");p.textContent="Nessun impegno salvato.";list.append(p);}
    for(const entry of entries){
      const row=document.createElement("div");row.className="memory-entry";
      const title=document.createElement("strong");title.textContent=entry.title;
      const body=document.createElement("p");body.textContent=AuraAgenda.nice(entry.date)+" · "+AuraAgenda.hours(entry)+(entry.repeat==="none"?"":" · "+AuraAgenda.repeatLabel(entry)+" (serie)");
      const edit=document.createElement("button");edit.className="ghost";edit.textContent="Modifica";edit.onclick=()=>{editing=entry.id;an.value=entry.title;day.value=entry.date;time.value=entry.time;end.value=entry.end;repeat.value=entry.repeat;$("#agendaSave").textContent="Salva modifica";$("#agendaCancel").hidden=false;an.focus();};
      const del=document.createElement("button");del.className="ghost";del.textContent="Elimina";del.onclick=()=>{if(confirm(entry.repeat==="none"?"Eliminare questo impegno?":"Eliminare tutta la serie ricorrente?")){try{AuraAgenda.remove(entry.id);if(editing===entry.id)resetAgenda();listAgenda();}catch(e){af.textContent=e.message;}}};
      row.append(title,body,edit,del);list.append(row);
    }
  }
  $("#agendaOpen").onclick=()=>{if(session)endSession();af.textContent="";resetAgenda();listAgenda();ad.showModal();};
  $("#agendaClose").onclick=()=>ad.close();
  $("#agendaCancel").onclick=resetAgenda;
  $("#agendaForm").onsubmit=e=>{e.preventDefault();try{const entry=AuraAgenda.add(an.value,day.value,time.value,editing,end.value,repeat.value);af.textContent=(entry.updated?"Impegno aggiornato.":"Impegno aggiunto.")+AuraAgenda.warning(entry);resetAgenda();listAgenda();}catch(err){af.textContent=err.message;}};
  const vd=$("#voiceSettingsDialog"), choice=$("#voiceChoice"), rate=$("#voiceRate"), pitch=$("#voicePitch"), vf=$("#voiceSettingsFeedback");
  let voiceDraft=AuraVoiceSettings.load();
  let previewEpoch=0;
  function updateVoiceLabels(){
    $("#voiceRateValue").textContent=Number(rate.value).toFixed(1).replace(".",",")+"×";
    $("#voicePitchValue").textContent=Number(pitch.value).toFixed(1).replace(".",",");
  }
  function populateVoices(selected){
    choice.replaceChildren();
    if(AuraVoiceSettings.canEdge){const edge=document.createElement("option");edge.value=AuraVoiceSettings.ISABELLA;edge.textContent="Isabella · Italiano · Edge TTS (online)";choice.append(edge);}
    const auto=document.createElement("option");auto.value="";auto.textContent="Automatica (italiano)";choice.append(auto);
    const all=AuraVoiceSettings.list();
    for(const v of all){
      const o=document.createElement("option");o.value=v.voiceURI;o.textContent=v.name+" · "+v.lang+(v.localService?" · locale":"");choice.append(o);
    }
    if(selected&&selected!==AuraVoiceSettings.ISABELLA&&!all.some(v=>v.voiceURI===selected)){
      const o=document.createElement("option");o.value=selected;o.textContent="Voce salvata (non disponibile su questo dispositivo)";choice.append(o);
    }
    choice.value=selected||"";
    if(!all.length)vf.textContent="Nessuna voce di sistema rilevata. Puoi provare Isabella online.";
  }
  function draft(){return {voiceURI:choice.value,rate:Number(rate.value),pitch:Number(pitch.value)};}
  function fillVoice(p){populateVoices(p.voiceURI);rate.value=p.rate;pitch.value=p.pitch;updateVoiceLabels();}
  function stopPreview(){previewEpoch++;AuraTTS.cancel();}
  $("#voiceSettingsOpen").disabled=!canSpeak;
  $("#voiceSettingsOpen").onclick=()=>{
    if(busy){toast("Attendi o interrompi la risposta prima di cambiare voce.");return;}
    if(session)endSession();else cancelSpeech();
    vf.textContent="";voiceDraft=AuraVoiceSettings.load();fillVoice(voiceDraft);vd.showModal();
  };
  if("speechSynthesis" in window)speechSynthesis.addEventListener?.("voiceschanged",()=>{if(vd.open)populateVoices(choice.value);});
  rate.oninput=pitch.oninput=updateVoiceLabels;
  $("#voicePreview").onclick=()=>{
    stopPreview();const epoch=previewEpoch;
    vf.textContent="Generazione dell’anteprima…";
    AuraTTS.say("Ciao, sono AURA. Questa è un’anteprima della mia voce. Posso leggere i tuoi impegni e le informazioni salvate.",draft(),{
      onStart:()=>{if(epoch===previewEpoch)vf.textContent="Riproduzione in corso…";},
      onEnd:()=>{if(epoch===previewEpoch)vf.textContent="Anteprima terminata.";},
      onError:err=>{if(epoch===previewEpoch)vf.textContent=err;}
    });
  };
  $("#voicePreviewStop").onclick=()=>{stopPreview();vf.textContent="Anteprima interrotta.";};
  $("#voiceDefaults").onclick=()=>{stopPreview();fillVoice(AuraVoiceSettings.defaults);vf.textContent="Impostazioni predefinite. Premi Salva per confermare.";};
  $("#voiceSettingsForm").onsubmit=e=>{e.preventDefault();try{voiceDraft=AuraVoiceSettings.save(draft());stopPreview();vd.close();toast("Impostazioni della voce salvate.");}catch(err){vf.textContent=err.message;}};
  $("#voiceSettingsClose").onclick=()=>vd.close();
  vd.addEventListener("close",()=>{stopPreview();});
  render();grow();state();
})();
