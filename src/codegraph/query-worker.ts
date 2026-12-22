import { parentPort, workerData } from "node:worker_threads";
import { lookup, blastRadius } from "./store.js";
import { toStructuredError } from "../security/errors.js";
if (!parentPort) throw new Error("Code graph query worker requires a parent");
try {
  const { kind, root, name, filePath, depth, limit } = workerData;
  const result = kind === "lookup"
    ? await lookup(root, name, filePath, limit)
    : await blastRadius(root, name, filePath, depth, limit);
  parentPort.postMessage({ok:true,result});
} catch (error) {
  parentPort.postMessage({ok:false,error:toStructuredError(error).error});
}
