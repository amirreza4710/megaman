import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { parseStaticGraph } from "../../src/codegraph/static-parser.js";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});

async function graphFixture(files: Record<string, string>) {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "megaman-jsx-reexports-")));
  roots.push(root);
  for (const [file, content] of Object.entries(files)) await writeFile(path.join(root, file), content);
  const graph = await parseStaticGraph(root);
  const targets = (file: string) => graph.edges.filter(edge => edge.fromNodeId === `module:${file}`).map(edge => edge.toNodeId);
  return { graph, targets };
}

it("recognizes leading static relative re-exports for ordinary JSX/TSX wrappers", async () => {
  const { graph, targets } = await graphFixture({
    "route.tsx": `// Wrapper for an ordinary page.
export { default } from './view';
export type { Props, State as RouteState } from './types';
import './style';
export * as Helpers from './helpers';
export * from './other';
export type * from './onlyTypes';
export const Later = () => <div />;`,
    "page.jsx": "export { default as Page } from './view';",
    "view.tsx": "export default function View() { return <div/>; }",
    "types.ts": "export type Props = string; export type State = number;",
    "style.ts": "export const style = 1;",
    "helpers.ts": "export const h = 1;",
    "other.ts": "export const o = 1;",
    "onlyTypes.ts": "export interface Shape { label: string }",
  });
  expect(targets("route.tsx")).toEqual(["module:helpers.ts", "module:onlyTypes.ts", "module:other.ts", "module:style.ts", "module:types.ts", "module:view.tsx"]);
  expect(targets("page.jsx")).toEqual(["module:view.tsx"]);
  expect(graph.nodes.filter(node => node.filePath === "route.tsx" && node.kind === "symbol")).toEqual([]);
});

it("keeps the prefix conservative for ordinary unsupported declarations", async () => {
  const { targets } = await graphFixture({
    "view.tsx": "export default () => <div>Example export { item } from './late';</div>;",
    "noSemi.tsx": "export { default } from './target'\nimport './late';",
    "local.tsx": "export { local };\nimport './late';",
    "after.tsx": "import './target';\nconst title = 'Example';\nexport { item } from './late';",
    "alias.tsx": "export { item } from '@/ordinary';\nimport './target';",
    "target.ts": "export const target = 1;",
    "late.ts": "export const item = 1;",
  });
  expect(targets("view.tsx")).toEqual([]);
  expect(targets("noSemi.tsx")).toEqual([]);
  expect(targets("local.tsx")).toEqual([]);
  expect(targets("after.tsx")).toEqual(["module:target.ts"]);
  expect(targets("alias.tsx")).toEqual(["module:target.ts"]);
});
