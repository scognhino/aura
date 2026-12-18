/* Ricerca locale: risposte verificabili prima di ricorrere all'AI. */
(() => {
  const clean=s=>String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9:/ -]/g," ").replace(/\s+/g," ").trim();
  const dayRx=/\b(dopodomani|domani|oggi|lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{4})?)\b/;
  const dated=(t,now)=>{const m=clean(t).match(dayRx);return m?{date:AuraAgenda.parseDate(m[1],now),explicit:true}:{date:AuraAgenda.iso(now),explicit:false};};
  const tokens=s=>clean(s).split(" ").filter(t=>t.length>2&&!["del","della","allo","alla","per","con","una","uno","gli","dei","che","nel"].includes(t));
  const hasToken=(q,t)=>q.includes(t);
  const related=(title,q)=>{const words=tokens(title),query=tokens(q);return words.length>0&&words.some(w=>hasToken(query,w));};
  const mins=s=>{const [h,m]=s.split(":").map(Number);return h*60+m;};
  const duration=e=>{const n=mins(e.end)-mins(e.time),h=Math.floor(n/60),m=n%60;return [h?h+" "+(h===1?"ora":"ore"):"",m?m+" "+(m===1?"minuto":"minuti"):""].filter(Boolean).join(" e ");};
  function query(input,now=new Date()){
    const q=clean(input);
    // Do not infer modifications or answer school hours in a generic non-agenda question.
    if(!/^(?:aura )?(?:a che ora|quando|quanto dura|quanto tempo dura|che orari|qual e l orario|sono libero|ho impegni|ho qualche impegno|cosa ho dopo|che impegni ho dopo)/.test(q))return null;
    const d=dated(input,now);
    if(!d.date)return "Data non valida.";
    const day=AuraAgenda.events(d.date), all=AuraAgenda.load();
    const matches=day.filter(e=>related(e.title,q));
    const known=all.some(e=>related(e.title,q));
    const personal=/\b(?:ho|inizia|iniziano|finisce|finiscono|esco|esce|dura|mio|mia|libero|impegni|scuola|allenamento|partita|lezione)\b/.test(q);
    if(!personal&&!known)return null;
    if(/^(?:aura )?(?:sono libero|ho impegni|ho qualche impegno)/.test(q)&&!q.includes("dopo")){
      let start=0,end=1440,label="nella giornata";
      if(q.includes("pomeriggio")){start=12*60;end=18*60;label="nel pomeriggio";}
      else if(q.includes("mattina")){start=0;end=12*60;label="la mattina";}
      else if(q.includes("sera")){start=18*60;label="la sera";}
      const found=day.filter(e=>mins(e.time)<end&&(e.end?mins(e.end)>start:mins(e.time)>=start));
      return found.length?"Risultano questi impegni "+label+" di "+AuraAgenda.nice(d.date)+": "+found.map(e=>e.title+" ("+AuraAgenda.hours(e)+")").join(", ")+".":"Non risultano impegni salvati "+label+" di "+AuraAgenda.nice(d.date)+".";
    }
    if(q.includes("dopo")){
      const base=matches.filter(e=>e.end);
      if(base.length!==1)return "Non trovo un unico impegno di riferimento con un orario di fine salvato.";
      const end=base[0].end, found=day.filter(e=>e.id!==base[0].id&&e.time>=end);
      return found.length?"Dopo "+base[0].title+" hai: "+found.map(e=>e.title+" alle "+AuraAgenda.hours(e)).join(", ")+".":"Non risultano impegni salvati dopo "+base[0].title+".";
    }
    if(!matches.length){
      if(known||d.explicit&&/\b(?:ho|esco|inizia|finisce)\b/.test(q))return "Non trovo un impegno corrispondente nell’agenda di "+AuraAgenda.nice(d.date)+". "+(day.length?"Impegni salvati: "+day.map(e=>e.title+" ("+AuraAgenda.hours(e)+")").join(", ")+".":"Non risultano altri impegni salvati per quel giorno. Puoi aggiungerli dalla sezione Agenda.");
      return null;
    }
    if(matches.length>1)return "Ho trovato questi impegni: "+matches.map(e=>e.title+" ("+AuraAgenda.hours(e)+")").join(", ")+".";
    const e=matches[0];
    if(/\b(?:quanto dura|quanto tempo dura)\b/.test(q))return e.end?e.title+" dura "+duration(e)+".":"Non è stato salvato l’orario di fine di "+e.title+".";
    if(/\b(?:finisce|finiscono|termina|terminano|esco|esce|fine)\b/.test(q))return e.end?e.title+" termina alle "+e.end+" di "+AuraAgenda.nice(d.date)+".":"Non è stato salvato l’orario di fine di "+e.title+".";
    return e.title+" "+AuraAgenda.nice(d.date)+" inizia alle "+e.time+(e.end?" e termina alle "+e.end:"")+".";
  }
  function context(input,now=new Date()){
    const q=clean(input), d=dated(input,now), parts=["Data di oggi: "+AuraAgenda.iso(now)+"."];
    const records=AuraMemory.load().filter(e=>related(e.key,q)||/\b(?:ricordi|memoria|di me)\b/.test(q)).slice(0,6).map(e=>({nome:e.key,valore:e.value.slice(0,160)}));
    if(records.length)parts.push("Ricordi locali pertinenti: "+JSON.stringify(records)+".");
    if(d.date&&(d.explicit||/\b(?:agenda|impegno|impegni|scuola|allenamento|partita|calendario)\b/.test(q))){
      const events=AuraAgenda.events(d.date).slice(0,12).map(e=>({titolo:e.title,inizio:e.time,fine:e.end||null}));
      parts.push("Agenda locale per "+d.date+": "+JSON.stringify(events)+". Elenco limitato a 12 voci. Non indica festività o dati esterni.");
    }
    return parts.join(" ");
  }
  window.AuraPersonal={query,context};
})();
