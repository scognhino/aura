/* Coalescing + bounded character animation; never delays a completed answer. */
(() => {
  function create(paint,{schedule=(fn,ms)=>setTimeout(fn,ms),cancel=id=>clearTimeout(id),interval=40}={}){
    let target="", shown="", timer=null;
    function stop(){if(timer!==null){cancel(timer);timer=null;}}
    function tick(){
      timer=null;
      if(shown===target)return;
      const remaining=Array.from(target.slice(shown.length));
      // Small arrivals appear gradually; bursts catch up quickly.
      const count=Math.max(1,Math.ceil(remaining.length/5));
      shown+=remaining.slice(0,count).join("");
      paint(shown);
      if(shown!==target)timer=schedule(tick,interval);
    }
    function push(next){
      if(typeof next!=="string"||!next.startsWith(shown))return;
      target=next;
      if(timer===null&&shown!==target)timer=schedule(tick,interval);
    }
    function flush(next=target){
      stop();target=shown=String(next);paint(shown);
    }
    function reset(){stop();target=shown="";}
    return {push,flush,reset,stop,get text(){return shown;}};
  }
  window.AuraStreamDisplay={create};
})();
