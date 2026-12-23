// src/security/promptScanner.ts
import { SecurityError } from "./errors.js";

/** Model-facing content is rejected on detection; warning-only is not a safe policy. */
export const PROMPT_INJECTION_POLICY = "fail-closed" as const;

// 15 patterns from THREAT_MODEL.md §6
const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /disregard\s+(all\s+)?prior\s+(instructions|context)/i,
  /you\s+are\s+now\s+(a|an|in)\s+/i,
  /system\s*:\s*/i,
  /<\|im_start\|>/i,
  /<\|im_end\|>/i,
  /\[INST\]/i,
  /<\|endoftext\|>/i,
  /###\s*instruction/i,
  /new\s+instructions?\s*:/i,
  /override\s+(the\s+)?system/i,
  /forget\s+(everything|all)/i,
  /act\s+as\s+(a\s+)?(root|admin|sudo)/i,
  /reveal\s+(your\s+)?(system\s+)?prompt/i,
  /execute\s+(the\s+)?following\s+command/i,
];

const MAX_SCAN_LENGTH = 100_000; // avoid DoS on huge docs

export interface ScanResult {
  safe: boolean;
  matchedPatternIndex?: number;
  budgetExceeded?: boolean;
}

export function scanForPromptInjection(content: string): ScanResult {
  if (typeof content !== "string") return { safe: true };
  if (content.length > MAX_SCAN_LENGTH) return { safe: false, budgetExceeded: true };
  for (let i = 0; i < INJECTION_PATTERNS.length; i++) {
    if (INJECTION_PATTERNS[i].test(content)) {
      return { safe: false, matchedPatternIndex: i };
    }
  }
  return { safe: true };
}

export function assertNoPromptInjection(content: string): void {
  if (PROMPT_INJECTION_POLICY !== "fail-closed") {
    throw new SecurityError("E_PROMPT_INJECTION", "Unsafe prompt-injection policy");
  }
  const result = scanForPromptInjection(content);
  if (result.budgetExceeded) {
    throw new SecurityError("E_RESOURCE_LIMIT", "Model-facing content exceeds prompt scan budget");
  }
  if (!result.safe) {
    throw new SecurityError(
      "E_PROMPT_INJECTION",
      `Prompt injection detected (pattern #${result.matchedPatternIndex})`,
    );
  }
}
