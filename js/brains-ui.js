/* Finestra «Cervelli online»: chiavi, ordine, prova e cassaforte cifrata. */
(() => {
  const $=s=>document.querySelector(s), B=window.AuraBrain, V=window.AuraVault, dlg=$("#brainsDialog"), box=$("#brainsBody");
  const el=(t,p={},...k)=>{const n=Object.assign(document.createElement(t),p);n.append(...k);return n;};
  let vmsg="";
  const chk=(txt,get,set)=>{const i=el("input",{type:"checkbox",checked:get(),onchange:()=>{set(i.checked);B.save();}});return el("label",{className:"chk"},i,txt);};
  const field=(ph,val,set,type="text")=>el("input",{type,placeholder:ph,value:val,autocomplete:"off",oninput:e=>set(e.target.value.trim())});
  function move(id,d){const o=B.cfg.order,i=o.indexOf(id),j=i+d;if(j<0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];B.save();draw();}
  function block(id){
    const P=B.providers[id], c=B.cfg.p[id], st=el("small",{role:"status"});
    return el("section",{className:"brain"},
      el("h3",{},P.name),
      el("small",{className:"note"},"Dove prendere la chiave: "+P.help),
      chk("Ho letto le condizioni d’uso del servizio, età minima compresa",()=>c.ok,v=>c.ok=v),
      ...(id==="custom"?[field("Indirizzo base https://…/v1",c.base,v=>{c.base=v;B.save();})]:[]),
      field("Chiave API",B.keys[id]||"",v=>{B.keys[id]=v;delete B.cool[id];B.save();},"password"),
      field("Modello (vuoto = automatico)",c.model,v=>{c.model=v;B.save();}),
      chk("Usa questo cervello",()=>c.on,v=>c.on=v),
      el("div",{className:"voice-actions"},
        el("button",{className:"ghost",type:"button",textContent:"↑",title:"Sposta su",onclick:()=>move(id,-1)}),
        el("button",{className:"ghost",type:"button",textContent:"↓",title:"Sposta giù",onclick:()=>move(id,1)}),
        el("button",{className:"ghost",type:"button",textContent:"Prova",onclick:async()=>{st.textContent="Prova in corso…";try{st.textContent="Funziona · "+await B.test(id);}catch(e){st.textContent="Errore: "+e.message;}}})),
      st);
  }
  function draw(){
    const pw=el("input",{type:"password",placeholder:"Password per cifrare le chiavi",autocomplete:"off"});
    const act=(t,f)=>el("button",{className:"ghost",type:"button",textContent:t,onclick:async()=>{try{vmsg=await f(pw.value);}catch(e){vmsg=e.message;}B.save();draw();}});
    box.replaceChildren(
      el("p",{className:"note"},"Se un cervello finisce i messaggi o non risponde, AURA passa al successivo, nell’ordine qui sotto; per ultimo usa il motore locale, se attivo. Usa solo una tua chiave e rispetta limiti, condizioni ed età minima del servizio: se non le soddisfi, non creare l’account e usa solo il motore locale."),
      ...B.cfg.order.map(block),
      chk("Invia ai servizi online anche agenda e ricordi pertinenti alla domanda",()=>B.cfg.ctx,v=>B.cfg.ctx=v),
      el("p",{className:"note"},"Se è spento, ai servizi online arrivano solo la domanda e la conversazione recente. Chiavi e conversazioni non vanno mai nel codice o nel repository."),
      el("h3",{},"Cassaforte delle chiavi"),
      el("p",{className:"note"},"Le chiavi restano solo in memoria; per ritrovarle al prossimo avvio salvale cifrate con una password che scegli tu (non recuperabile)."),
      pw,
      el("div",{className:"voice-actions"},
        act("Salva cifrate",async p=>{if(p.length<6)throw Error("Scegli almeno 6 caratteri.");V.save(await V.seal(B.keys,p));return "Chiavi salvate cifrate su questo dispositivo.";}),
        act("Sblocca",async p=>{if(!V.exists())throw Error("Nessuna chiave salvata.");Object.assign(B.keys,await V.open(V.load(),p));delete B.cool.x;return "Chiavi sbloccate.";}),
        act("Dimentica chiavi",async()=>{V.clear();for(const k in B.keys)delete B.keys[k];return "Chiavi eliminate da questo dispositivo.";})),
      el("small",{role:"status"},vmsg));
  }
  $("#brainsOpen").onclick=()=>{vmsg=V.exists()&&!Object.keys(B.keys).length?"Ci sono chiavi cifrate: inserisci la password e premi Sblocca.":"";draw();dlg.showModal();};
  $("#brainsClose").onclick=()=>dlg.close();
})();
