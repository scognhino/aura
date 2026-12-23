/* Cassaforte per le chiavi API: cifratura AES-GCM con password scelta dall'utente (nulla in chiaro nel browser). */
(() => {
  const K="aura:vault:v1", enc=new TextEncoder();
  const b64=u=>btoa(String.fromCharCode(...u)), unb=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  async function key(pass,salt){
    const m=await crypto.subtle.importKey("raw",enc.encode(pass),"PBKDF2",false,["deriveKey"]);
    return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:250000,hash:"SHA-256"},m,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  }
  async function seal(obj,pass){
    const salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
    const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await key(pass,salt),enc.encode(JSON.stringify(obj))));
    return JSON.stringify({s:b64(salt),i:b64(iv),c:b64(ct)});
  }
  async function open(blob,pass){
    const o=JSON.parse(blob);
    try{
      const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb(o.i)},await key(pass,unb(o.s)),unb(o.c));
      return JSON.parse(new TextDecoder().decode(pt));
    }catch{throw Error("Password errata.");}
  }
  window.AuraVault={seal,open,
    exists:()=>{try{return !!localStorage.getItem(K);}catch{return false;}},
    load:()=>localStorage.getItem(K),save:b=>localStorage.setItem(K,b),clear:()=>localStorage.removeItem(K)};
})();
