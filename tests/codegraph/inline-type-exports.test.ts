import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { parseStaticGraph } from "../../src/codegraph/static-parser.js";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});

async function exported(source: string, model = "export interface Customer {}\nexport type Order = number;\nexport const total = 1;\nexport const type = 2;\n") {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "megaman-inline-type-")));
  roots.push(root);
  await writeFile(path.join(root, "barrel.ts"), source);
  await writeFile(path.join(root, "model.ts"), model);
  const graph = await parseStaticGraph(root);
  return {
    names: graph.nodes.filter(node => node.filePath === "barrel.ts" && node.kind === "symbol").map(node => node.name).sort(),
    targets: graph.edges.filter(edge => edge.fromNodeId === "module:barrel.ts").map(edge => edge.toNodeId),
  };
}

it("uses actual exported names for mixed inline type re-exports", async () => {
  expect(await exported("export { type Customer, type Order as SalesOrder, total } from './model.js';"))
    .toEqual({ names: ["Customer", "SalesOrder", "total"], targets: ["module:model.ts"] });
});

it("handles local inline type exports and a trailing comma", async () => {
  expect(await exported("interface Local { id: number }\nconst status = 'ok';\nexport { type Local, status, };"))
    .toEqual({ names: ["Local", "status"], targets: [] });
});

it("preserves ordinary exports named type and aliases of that value", async () => {
  expect(await exported("export { type } from './model.js';\nexport { type as kind } from './model.js';"))
    .toEqual({ names: ["kind", "type"], targets: ["module:model.ts"] });
});

it("preserves outer type-only lists and ordinary named aliases", async () => {
  expect(await exported("export type { Customer, Order as SalesOrder } from './model.js';\nexport { total as count } from './model.js';"))
    .toEqual({ names: ["Customer", "SalesOrder", "count"], targets: ["module:model.ts"] });
});

it("recognizes contextual type and as identifiers without confusing value aliases", async () => {
  expect(await exported("export { type type as Label } from './model.js';\nexport { type as as Alias } from './model.js';\nexport { type as } from './model.js';", "export interface as { flag: boolean }\nexport type type = string;"))
    .toEqual({ names: ["Alias", "Label", "as"], targets: ["module:model.ts"] });
  expect(await exported("export { type as as } from './model.js';"))
    .toEqual({ names: ["as"], targets: ["module:model.ts"] });
});
