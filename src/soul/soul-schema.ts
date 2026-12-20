import { z } from "zod";

const boundedText = (max: number) => z.string().trim().min(1).max(max);

export const SoulLocalConfigSchema = z.object({
  version: z.literal(1),
  profile: z.object({
    communication: z.object({
      tone: z.enum(["direct", "warm", "concise"]).optional(),
      verbosity: z.enum(["brief", "balanced", "detailed"]).optional(),
      directness: z.enum(["low", "medium", "high"]).optional(),
    }).strict().optional(),
    workflow: z.object({
      deliveryBias: z.enum(["mvp_first", "balanced", "polish_first"]).optional(),
      reviewDepth: z.enum(["light", "balanced", "thorough"]).optional(),
    }).strict().optional(),
    engineering: z.object({
      architecture: z.array(z.enum(["local_first", "modular", "maintainable", "secure_by_default"])).max(8).optional(),
      stackPreferences: z.array(boundedText(80)).max(8).optional(),
    }).strict().optional(),
    antiPatterns: z.array(boundedText(160)).max(12).optional(),
    domainBoundaries: z.array(boundedText(160)).max(12).optional(),
    collaboration: z.object({
      explainTradeoffs: z.boolean().optional(),
      preferExplicitDecisions: z.boolean().optional(),
    }).strict().optional(),
  }).strict(),
}).strict();

export type SoulLocalConfig = z.infer<typeof SoulLocalConfigSchema>;

export const DEFAULT_SOUL_PROFILE = {
  communication: { tone: "direct", verbosity: "balanced", directness: "high" },
  workflow: { deliveryBias: "mvp_first", reviewDepth: "thorough" },
  engineering: { architecture: ["local_first", "modular", "maintainable"], stackPreferences: [] as string[] },
  antiPatterns: [] as string[],
  domainBoundaries: [] as string[],
  collaboration: { explainTradeoffs: true, preferExplicitDecisions: true },
} as const;

export type SoulProfile = {
  communication: { tone: string; verbosity: string; directness: string };
  workflow: { deliveryBias: string; reviewDepth: string };
  engineering: { architecture: readonly string[]; stackPreferences: readonly string[] };
  antiPatterns: readonly string[];
  domainBoundaries: readonly string[];
  collaboration: { explainTradeoffs: boolean; preferExplicitDecisions: boolean };
};

export function mergeSoulProfile(config?: SoulLocalConfig): SoulProfile {
  const p = config?.profile;
  return {
    communication: { ...DEFAULT_SOUL_PROFILE.communication, ...p?.communication },
    workflow: { ...DEFAULT_SOUL_PROFILE.workflow, ...p?.workflow },
    engineering: {
      architecture: p?.engineering?.architecture ?? DEFAULT_SOUL_PROFILE.engineering.architecture,
      stackPreferences: p?.engineering?.stackPreferences ?? DEFAULT_SOUL_PROFILE.engineering.stackPreferences,
    },
    antiPatterns: p?.antiPatterns ?? DEFAULT_SOUL_PROFILE.antiPatterns,
    domainBoundaries: p?.domainBoundaries ?? DEFAULT_SOUL_PROFILE.domainBoundaries,
    collaboration: { ...DEFAULT_SOUL_PROFILE.collaboration, ...p?.collaboration },
  };
}
