import type { IdeTarget, RuleAdapter } from "../types.js";
import { antigravityAdapter } from "./antigravity.js";
import { claudeAdapter } from "./claude.js";
import { copilotAdapter } from "./copilot.js";
import { cursorAdapter } from "./cursor.js";
import { windsurfAdapter } from "./windsurf.js";

export const ALL_ADAPTERS: readonly RuleAdapter[] = [
  cursorAdapter,
  claudeAdapter,
  windsurfAdapter,
  copilotAdapter,
  antigravityAdapter,
];

export const ADAPTER_MAP: ReadonlyMap<IdeTarget, RuleAdapter> = new Map(
  ALL_ADAPTERS.map((adapter) => [adapter.id, adapter]),
);

export function getAdapter(id: IdeTarget): RuleAdapter {
  const adapter = ADAPTER_MAP.get(id);
  if (!adapter) {
    throw new Error(`Unknown IDE target: ${id}`);
  }
  return adapter;
}

export {
  antigravityAdapter,
  claudeAdapter,
  copilotAdapter,
  cursorAdapter,
  windsurfAdapter,
};
