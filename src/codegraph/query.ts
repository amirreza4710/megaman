import { Worker } from "node:worker_threads";
import { SecurityError, type SecurityErrorCode } from "../security/errors.js";
import type { LookupResult, BlastResult } from "./store.js";
const timeoutMs = 4000;
let active = false;
export function queryGraph(kind: "lookup" | "blast", root: string, name: string, filePath: string | undefined, depth: number, limit: number): Promise<LookupResult | BlastResult> {
  if (active) return Promise.reject(new SecurityError("E_TIMEOUT","Code graph query is busy",true));
  active = true;
  return new Promise((resolve,reject)=>{
    let w: Worker;
    try {
      w=new Worker(new URL("./query-worker.js",import.meta.url),{workerData:{kind,root,name,filePath,depth,limit}});
    } catch (error) { active=false; reject(error); return; }
    let settled=false;
    const finish=(error:unknown,result?:LookupResult|BlastResult)=>{
      if(settled) return;
      settled=true;
      clearTimeout(timer);
      // Keep the budget occupied until the worker actually exits.
      const stopped=w.terminate().finally(()=>{active=false;}).catch(()=>undefined);
      if(error instanceof SecurityError && error.code==="E_TIMEOUT") reject(error);
      else void stopped.then(()=>{if(error) reject(error); else resolve(result!);});
    };
    const timer=setTimeout(()=>finish(new SecurityError("E_TIMEOUT","Code graph query exceeded time limit",true)),timeoutMs);
    w.once("message",(msg)=>{
      if(msg?.ok===true) finish(null,msg.result);
      else if(msg?.error?.code && msg.error.code!=="E_INTERNAL") finish(new SecurityError(msg.error.code as SecurityErrorCode,"Code graph query rejected",Boolean(msg.error.retryable)));
      else finish(new Error("Graph query failed"));
    });
    w.once("error",(e)=>finish(e));
    w.once("exit",()=>finish(new Error("Code graph query worker exited")));
  });
}
