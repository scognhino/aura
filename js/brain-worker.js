import { CreateMLCEngine, prebuiltAppConfig } from "../vendor/webllm/index.js";
import { finalGemma } from "./model-output.mjs";
let engine=null, generating=false;
self.onmessage=async({data:m})=>{
  try{
    if(m.type==="load"){
      if(!prebuiltAppConfig.model_list.some(x=>x.model_id===m.model))throw Error("Modello non disponibile.");
      engine=await CreateMLCEngine(m.model,{initProgressCallback:p=>self.postMessage({type:"progress",progress:p.progress,text:p.text})});
      self.postMessage({type:"ready"});
    }else if(m.type==="generate"){
      if(!engine||generating)throw Error("Motore non pronto.");
      generating=true;
      try{
        const gemma=m.model?.startsWith("gemma-4");
        // WebLLM 0.2.89 injects <think></think> when enable_thinking=false.
        // That is not Gemma's native format: let its own template operate.
        const stream=await engine.chat.completions.create({messages:m.messages,stream:true,temperature:.3,max_tokens:360,frequency_penalty:.2,repetition_penalty:1.1});
        let text="", sent="", lastPost=-Infinity;
        const flush=()=>{if(text!==sent){self.postMessage({type:"chunk",text});sent=text;lastPost=performance.now();}};
        for await(const chunk of stream){
          text+=chunk.choices?.[0]?.delta?.content||"";
          if(!gemma&&performance.now()-lastPost>=50)flush();
        }
        if(gemma)text=finalGemma(text);
        flush();
        if(!text.trim())throw Error("Il modello non ha prodotto una risposta.");
        self.postMessage({type:"done",text});
      }finally{generating=false;}
    }
  }catch(e){self.postMessage({type:"error",text:String(e?.message||e)});}
};
