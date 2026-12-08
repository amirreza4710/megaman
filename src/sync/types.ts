export type IdeTarget = "cursor" | "claude" | "windsurf" | "copilot" | "antigravity";

export interface RuleAdapter {
  readonly id: IdeTarget;
  readonly displayName: string;
  readonly relativePath: string;
  render(canonicalContent: string, hash: string): string;
  merge?(existingContent: string | null, canonicalContent: string, hash: string): string;
}

export interface SyncItemResult {
  target: IdeTarget;
  path: string;
  status: "created" | "updated" | "unchanged" | "would_update";
  hash: string;
}

export interface SyncReport {
  canonicalPath: string;
  canonicalHash: string;
  dryRun: boolean;
  results: SyncItemResult[];
}

export type DriftStatus = "synced" | "drifted" | "missing" | "untracked";

export interface DriftItem {
  target: IdeTarget;
  path: string;
  status: DriftStatus;
  expectedHash: string;
  actualHash: string | null;
  note?: string;
}

export interface DriftReport {
  canonicalPath: string;
  canonicalHash: string;
  inSync: boolean;
  results: DriftItem[];
}
