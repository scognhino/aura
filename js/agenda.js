/* Agenda locale, compatibile con i dati v1. Le ricorrenze sono serie, non copie. */
(() => {
  const KEY="aura:agenda:v1";
  const pad=n=>String(n).padStart(2,"0");
  const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join("-");
  const fold=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const weekdays=["domenica","lunedì","martedì","mercoledì","giovedì","venerdì","sabato"];
  const modes=["none","daily","weekly","weekdays"];
  const labels={none:"Una volta",daily:"Ogni giorno",weekly:"Ogni settimana",weekdays:"Dal lunedì al venerdì"};
  const validTime=s=>typeof s==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  function dateFromISO(s){
    if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;
    const [y,m,d]=s.split("-").map(Number), date=new Date(y,m-1,d,12);
    return iso(date)===s?date:null;
  }
  function offset(n,now=new Date()){const d=new Date(now);d.setDate(d.getDate()+n);return iso(d);}
  function parseDate(s,now=new Date()){
    s=fold(s.trim());
    if(s==="oggi")return offset(0,now);
    if(s==="domani")return offset(1,now);
    if(s==="dopodomani")return offset(2,now);
    const day=weekdays.findIndex(k=>fold(k)===s);
    if(day>=0)return offset((day-now.getDay()+7)%7||7,now);
    const m=s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
    if(m){let y=m[3]?+m[3]:now.getFullYear();let key=y+"-"+pad(m[2])+"-"+pad(m[1]);if(!m[3]&&key<iso(now))key=(y+1)+"-"+pad(m[2])+"-"+pad(m[1]);return dateFromISO(key)?key:null;}
    return dateFromISO(s)?s:null;
  }
  function load(){
    try{
      const data=JSON.parse(localStorage.getItem(KEY)||"[]");
      return Array.isArray(data)?data.filter(e=>e&&typeof e.id==="string"&&typeof e.title==="string"&&dateFromISO(e.date)&&validTime(e.time)).map(e=>({...e,end:validTime(e.end)&&e.end>e.time?e.end:"",repeat:modes.includes(e.repeat)?e.repeat:"none"})):[];
    }catch{return [];}
  }
  function save(list){localStorage.setItem(KEY,JSON.stringify(list));}
  function occurs(e,date){
    if(date<e.date)return false;
    if(e.repeat==="none")return date===e.date;
    const day=dateFromISO(date).getDay();
    return e.repeat==="daily"||(e.repeat==="weekly"&&day===dateFromISO(e.date).getDay())||(e.repeat==="weekdays"&&day>=1&&day<=5);
  }
  function timesOverlap(a,b){
    // A missing end is a point in time, not an assumed duration.
    if(!a.end&&!b.end)return a.time===b.time;
    if(!a.end)return a.time>=b.time&&a.time<b.end;
    if(!b.end)return b.time>=a.time&&b.time<a.end;
    return a.time<b.end&&b.time<a.end;
  }
  function conflicts(a,b){
    if(!timesOverlap(a,b))return false;
    if(a.repeat==="none")return occurs(b,a.date);
    if(b.repeat==="none")return occurs(a,b.date);
    const first=dateFromISO(a.date>b.date?a.date:b.date);
    // All supported recurrences repeat on a seven-day cycle.
    for(let i=0;i<7;i++){const d=offset(i,first);if(occurs(a,d)&&occurs(b,d))return true;}
    return false;
  }
  function add(title,date,time,id,end="",repeat="none"){
    title=title.trim();
    if(!title||title.length>120||!dateFromISO(date)||!validTime(time)||!modes.includes(repeat))throw Error("Inserisci titolo, data e orario validi.");
    if(end&&(!validTime(end)||end<=time))throw Error("L’ora di fine deve essere successiva all’inizio, nello stesso giorno.");
    const list=load();const existing=list.find(e=>e.id===id)||(!id?list.find(e=>fold(e.title)===fold(title)&&e.date===date&&e.time===time&&e.repeat===repeat):null);
    if(!existing&&list.length>=365)throw Error("Limite di 365 impegni raggiunto.");
    const entry={id:existing?.id||globalThis.crypto?.randomUUID?.()||String(Date.now())+"-"+Math.random(),title,date,time,end:end||"",repeat};
    const others=list.filter(e=>e.id!==entry.id), overlaps=others.filter(e=>conflicts(entry,e));
    save([...others,entry]);
    return {...entry,updated:!!existing,overlaps};
  }
  function remove(id){save(load().filter(e=>e.id!==id));}
  function events(date){return load().filter(e=>!date||occurs(e,date)).map(e=>date?{...e,seriesDate:e.date,date}:e).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));}
  const nice=s=>dateFromISO(s).toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"});
  const hours=e=>e.time+(e.end?"–"+e.end:"");
  const repeatLabel=e=>e.repeat==="weekly"?"Ogni "+weekdays[dateFromISO(e.date).getDay()]:labels[e.repeat];
  const warning=e=>e.overlaps?.length?" Attenzione: possibile sovrapposizione con "+e.overlaps.map(x=>x.title+" ("+hours(x)+")").join(", ")+".":"";
  function dayAnswer(date){const list=events(date);return list.length?"Per "+nice(date)+" hai questi impegni:\n"+list.map(e=>hours(e)+" — "+e.title).join("\n"):"Nessun impegno salvato per "+nice(date)+".";}
  function next(now){
    const today=iso(now), current=pad(now.getHours())+":"+pad(now.getMinutes());
    const candidates=[];
    for(const e of load()){
      const start=e.date>today?e.date:today, first=dateFromISO(start);
      for(let i=0;i<8;i++){
        const d=offset(i,first);
        if(occurs(e,d)&&(d>today||e.time>=current)){candidates.push({...e,date:d});break;}
      }
    }
    return candidates.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0];
  }
  const dayPattern="oggi|domani|dopodomani|luned[ìi]|marted[ìi]|mercoled[ìi]|gioved[ìi]|venerd[ìi]|sabato|domenica|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}/\\d{1,2}(?:/\\d{4})?";
  const timePattern="(\\d{1,2})(?:(?:[:.]|\\s+e\\s+)(\\d{2}))?";
  const addPrefix=/^(?:aggiungi|inserisci|segna|metti|programma|salva)\b(?:\s+(?:all[’']agenda|in agenda|al calendario|nel calendario))?(?:\s+un impegno[: ]+)?\s*/i;
  const timing=new RegExp("\\s+(?:alle?|dalle?|ore)\\s+"+timePattern+"(?:\\s*(?:fino\\s+alle?|alle?|[-–])\\s*"+timePattern+")?$","i");
  const queryPattern=new RegExp("^(?:che impegni ho|quali impegni ho|quali sono i miei impegni|cosa ho in programma|che cosa ho in programma|cosa ho da fare|cosa devo fare|cosa ho|che cosa ho)\\s+(?:per\\s+)?("+dayPattern+")[?!.]*$","i");
  const dayAtEnd=new RegExp("\\s+("+dayPattern+")$","i");
  const dayAtStart=new RegExp("^("+dayPattern+")\\s+","i");
  const weeklyPattern=new RegExp("(?:^|\\s)ogni\\s+("+weekdays.map(x=>fold(x)+"|"+x).join("|")+")(?=\\s|$)","i");
  const stamp=(h,m)=>pad(h)+":"+pad(m||0);
  function command(input,now=new Date()){
    const t=input.trim().replace(/^(?:ehi\s+)?aura[,!: ]+/i,"");let m;
    if((m=t.match(queryPattern))){const date=parseDate(m[1],now);return date?dayAnswer(date):"Data non valida.";}
    if(/^(?:qual [èe] il mio prossimo impegno|quando ho il prossimo impegno|prossimo impegno)[?!.]*$/i.test(t)){
      const e=next(now);return e?"Il prossimo impegno è "+e.title+", "+nice(e.date)+" alle "+hours(e)+".":"Non hai prossimi impegni salvati.";
    }
    if(!addPrefix.test(t))return null;
    // Do not swallow generic non-agenda requests, e.g. "aggiungi 2 a 3".
    if(!new RegExp("(?:"+dayPattern+"|ogni|agenda|calendario|\\balle\\b|\\bdalle\\b)","i").test(t))return null;
    let rest=t.replace(/[!?]+$/,"").replace(/\.$/,"").replace(addPrefix,"").replace(/^che\s+/i,"").replace(/^(?:ho|avrò)\s+/i,"");
    let repeat="none", date=null;
    const recurrence=[
      [/\b(?:dal luned[ìi] al venerd[ìi]|tutti i giorni feriali|ogni giorno feriale)\b/i,"weekdays"],
      [/\b(?:ogni giorno|tutti i giorni)\b/i,"daily"],
      [/\b(?:ogni settimana|tutte le settimane)\b/i,"weekly"]
    ];
    // Accent-aware matching without breaking the final word boundary.
    for(const [pattern,type] of recurrence){
      const adjusted=type==="weekdays"?/(?:^|\s)(?:dal luned[ìi] al venerd[ìi]|tutti i giorni feriali|ogni giorno feriale)(?=\s|$)/i:pattern;
      if(adjusted.test(rest)){repeat=type;rest=rest.replace(adjusted," ").trim();break;}
    }
    if(repeat==="none"&&(m=rest.match(weeklyPattern))){
      repeat="weekly";const wanted=weekdays.findIndex(x=>fold(x)===fold(m[1]));date=offset((wanted-now.getDay()+7)%7,now);rest=rest.replace(m[0]," ").trim();
    }
    // Date may appear before the title, between title and time, or after the time.
    if((m=rest.match(dayAtEnd))){date=parseDate(m[1],now);if(!date)return "Data non valida.";rest=rest.slice(0,m.index).trim();}
    const tm=rest.match(timing);
    if(!tm)return "Per aggiungere un impegno, per esempio: Aggiungi scuola domani dalle 8:15 alle 14:15.";
    rest=rest.slice(0,tm.index).trim();
    if((m=rest.match(dayAtEnd))){date=parseDate(m[1],now);if(!date)return "Data non valida.";rest=rest.slice(0,m.index).trim();}
    else if((m=rest.match(dayAtStart))){date=parseDate(m[1],now);if(!date)return "Data non valida.";rest=rest.slice(m[0].length).trim().replace(/^(?:che\s+)?(?:ho|avrò)\s+/i,"");}
    if(!date&&repeat!=="none")date=iso(now);
    if(!date)return "Per quale giorno? Indica oggi, domani oppure una data.";
    if(repeat==="weekly"&&date===iso(now)&&stamp(tm[1],tm[2])<pad(now.getHours())+":"+pad(now.getMinutes()))date=offset(7,now);
    try{
      const e=add(rest,date,stamp(tm[1],tm[2]),undefined,tm[3]?stamp(tm[3],tm[4]):"",repeat);
      return (e.updated?"Ho aggiornato ":"Ho aggiunto ")+e.title+" per "+nice(e.date)+(e.end?" dalle ":" alle ")+e.time+(e.end?" alle "+e.end:"")+(repeat==="none"?"":", "+repeatLabel(e).toLowerCase())+" nell’agenda locale."+warning(e);
    }catch(err){return err.message;}
  }
  window.AuraAgenda={load,add,remove,events,command,parseDate,iso,nice,hours,repeatLabel,warning};
})();
