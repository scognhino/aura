/* Salvataggio locale: le conversazioni restano nel browser di questo dispositivo. */
(() => {
  const KEY = "aura:chat";
  window.AuraStorage = {
    load() {
      try { const p = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(p) ? p : []; }
      catch (e) { return []; }
    },
    save(messages) {
      try { localStorage.setItem(KEY, JSON.stringify(messages.slice(-200))); } catch (e) {}
    }
  };
})();
