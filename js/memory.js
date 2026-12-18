/* Memoria esplicita, salvata esclusivamente nel browser. Nessuna trasmissione al server. */
(() => {
  const KEY="aura:memory:v1";
  const normalize=s=>s.trim().toLocaleLowerCase("it-IT").replace(/\s+/g," ").replace(/[?!.,]+$/,"");
  const clean=s=>s.trim().replace(/\s+/g," ");
  function load(){
    try{
      const data=JSON.parse(localStorage.getItem(KEY)||"[]");
      return Array.isArray(data)?data.filter(x=>x&&typeof x.key==="string"&&typeof x.value==="string"): [];
    }catch{ return []; }
  }
  function save(list){ localStorage.setItem(KEY,JSON.stringify(list)); }
  function set(key,value){
    key=clean(key);value=clean(value);
    if(!key||!value||key.length>80||value.length>500)throw Error("Inserisci un nome (max 80 caratteri) e un valore (max 500 caratteri).");
    const id=normalize(key), list=load().filter(x=>normalize(x.key)!==id);
    if(list.length>=100)throw Error("Hai raggiunto il limite di 100 ricordi.");
    list.push({key,value}); save(list);
  }
  function get(key){return load().find(x=>normalize(x.key)===normalize(key));}
  function remove(key){const list=load(), next=list.filter(x=>normalize(x.key)!==normalize(key));save(next);return next.length!==list.length;}
  function answer(key,label){const item=get(key);return item?label+item.value+".":"Non ho ancora salvato questa informazione. Puoi aggiungerla nella sezione Memoria.";}
  function command(input){
    const t=input.trim().replace(/^(?:ehi\s+)?aura[,!: ]+/i,"");
    let m;
    if((m=t.match(/^ricorda che mi chiamo\s+(.+?)[.!]?$/i))){set("nome",m[1]);return "Ho salvato il tuo nome: "+m[1]+".";}
    if((m=t.match(/^ricorda che tifo\s+(.+?)[.!]?$/i))){set("squadra del cuore",m[1]);return "Ho salvato la tua squadra del cuore: "+m[1]+".";}
    if((m=t.match(/^ricorda(?:ti)? che (?:gioco a|pratico)\s+(.+?)\s+da\s+([\p{L}\d]+)\s+ann[oi][.!]?$/iu))){
      const sport=normalize(m[1]).replace(/^pallacanestro$/,"basket"), num=normalize(m[2]);
      const words={un:1,uno:1,due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7,otto:8,nove:9,dieci:10,undici:11,dodici:12,tredici:13,quattordici:14,quindici:15,sedici:16,diciassette:17,diciotto:18,diciannove:19,venti:20};
      const years=words[num]??Number(num);
      if(!Number.isInteger(years)||years<0||years>100)return "Indica gli anni in cifre, per esempio: Ricorda che gioco a basket da 10 anni.";
      set("anni di "+sport,String(years));
      return "Ho salvato che pratichi "+sport+" da "+years+" "+(years===1?"anno":"anni")+".";
    }
    if((m=t.match(/^(?:da quanti anni (?:gioco a|pratico)|da quanto tempo (?:gioco a|pratico))\s+(.+?)[?!.]*$/i))){
      const sport=normalize(m[1]).replace(/^pallacanestro$/,"basket"), item=get("anni di "+sport);
      return item?"Mi hai detto che pratichi "+sport+" da "+item.value+" "+(item.value==="1"?"anno":"anni")+".":"Non ho ancora salvato da quanti anni pratichi "+sport+".";
    }
    if((m=t.match(/^ricorda(?:ti)? che (.+?)[.!]?$/i))){
      const fact=clean(m[1]);
      if(/\b(?:password|passcode|codice pin|credenziali|chiave api|token di accesso|codice fiscale)\b/i.test(fact))return "Non salvare credenziali o informazioni riservate nella memoria.";
      if(!fact||fact.length>500)return "Il ricordo deve contenere al massimo 500 caratteri.";
      const key=("Fatto: "+fact).slice(0,80);
      set(key,fact);
      return "Ho salvato questo ricordo nella memoria locale: "+fact+".";
    }
    if(/^ricordami\b/i.test(t))return "I promemoria non sono ancora attivi. Puoi registrare un impegno nella sezione Agenda.";
    if((m=t.match(/^ricorda\s+([^:=]+?)\s*[:=]\s*(.+)$/i))){set(m[1],m[2]);return "Ho salvato "+clean(m[1])+". Puoi modificarlo nella sezione Memoria.";}
    if(/^come mi chiamo[?!.]*$/i.test(t))return answer("nome","Ti chiami ");
    if(/^(?:per quale squadra tifo|che squadra tifo|qual ?[èe] la mia squadra del cuore)[?!.]*$/i.test(t))return answer("squadra del cuore","La tua squadra del cuore è ");
    if(/^(?:cosa|che cosa) ricord[i]?\s*(?:di me)?[?!.]*$/i.test(t)||/^cosa sai di me[?!.]*$/i.test(t)){
      const list=load();return list.length? "Ho salvato questi ricordi:\n"+list.map(x=>x.key+": "+x.value).join("\n"):"Non hai ancora salvato ricordi.";
    }
    if((m=t.match(/^ricordi\s+(.+?)[?!.]*$/i)))return answer(m[1],"Ho in memoria: ");
    if((m=t.match(/^dimentica\s+(.+?)[?!.]*$/i)))return remove(m[1])?"Ricordo eliminato.":"Non ho trovato questo ricordo.";
    if(/^ricorda(?:ti)?\b/i.test(t))return "Dimmi che cosa vuoi salvare, per esempio: Ricorda che gioco a basket da 10 anni.";
    return null;
  }
  window.AuraMemory={load,set,get,remove,clear(){save([]);},command};
})();
