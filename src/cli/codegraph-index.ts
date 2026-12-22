#!/usr/bin/env node
import { indexCodeGraph } from "../codegraph/indexer.js";
import { toStructuredError } from "../security/errors.js";
try {
  console.log(JSON.stringify(await indexCodeGraph(process.cwd())));
} catch (error) {
  console.error(JSON.stringify(toStructuredError(error)));
  process.exitCode = 1;
}
