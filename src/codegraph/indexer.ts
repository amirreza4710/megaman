import { parseStaticGraph } from "./static-parser.js";
import { writeSnapshot } from "./store.js";
export async function indexCodeGraph(rootDir: string) {
  const { nodes, edges, fileCount } = await parseStaticGraph(rootDir);
  return writeSnapshot(rootDir, nodes, edges, fileCount);
}
