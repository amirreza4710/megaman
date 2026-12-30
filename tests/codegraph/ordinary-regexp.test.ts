import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { parseStaticGraph } from "../../src/codegraph/static-parser.js";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});

async function symbols(source: string) {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "megaman-regexp-")));
  roots.push(root);
  await writeFile(path.join(root, "money.ts"), source);
  const graph = await parseStaticGraph(root);
  return graph.nodes.filter(node => node.kind === "symbol").map(node => node.name).sort();
}

it("retains an exported function after a regular expression call argument", async () => {
  expect(await symbols(`export function digits(value: string) {
  return value.replace(/[0-9]/g, (d) => String(Number(d)));
}
export function numberLabel(n: number) { return String(n); }
export function moneyLabel(n: number) { return numberLabel(n) + " rial"; }`))
    .toEqual(["digits", "moneyLabel", "numberLabel"]);
});

it("keeps ordinary punctuation within a regex argument opaque", async () => {
  expect(await symbols(`export function clean(value: string) {
  return value.replace(/["'()]/g, "");
}
export function title(value: string) { return clean(value); }`))
    .toEqual(["clean", "title"]);
});

it("preserves an ordinary division expression followed by an export", async () => {
  expect(await symbols(`const quotient = 10 / 2;
export function label() { return String(quotient); }`)).toEqual(["label"]);
});

it("handles a plain escaped slash and a regex in a later argument", async () => {
  const source = String.raw`export function cleanPath(value: string) {
  return value.replace(/a\/b/g, "ab");
}
export function containsSpace(value: string) {
  return match(value, /[ ]/);
}
export function label(value: string) { return cleanPath(value); }`;
  expect(await symbols(source)).toEqual(["cleanPath", "containsSpace", "label"]);
});
