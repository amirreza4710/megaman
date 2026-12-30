#!/usr/bin/env node
import { indexCodeGraph } from "../codegraph/indexer.js";
import { toStructuredError } from "../security/errors.js";

const args = process.argv.slice(2);
if (args.length === 1 && (args[0] === "--help" || args[0] === "-h")) {
  console.log("Usage: megaman-codegraph-index\nIndex the current workspace's static code graph. No files are written by --help.");
} else if (args.length !== 0) {
  console.error("Unknown option. Use --help for usage. Nothing was written.");
  process.exitCode = 1;
} else {
  try {
    console.log(JSON.stringify(await indexCodeGraph(process.cwd())));
  } catch (error) {
    console.error(JSON.stringify(toStructuredError(error)));
    process.exitCode = 1;
  }
}
