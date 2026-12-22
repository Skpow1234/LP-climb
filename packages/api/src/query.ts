import { z } from "zod";
import { PRESET_IDS } from "./presets.js";

export const SUNSET_DATE = "Wed, 30 Jun 2027 00:00:00 GMT";

const ColorSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((s) => /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(s) || /^rgba?\([^)]+\)$/.test(s), {
    message: "invalid color (expected hex like #RRGGBB or rgb()/rgba())"
  });

export const GithubLoginSchema = z
  .string()
  .min(1)
  .max(39)
  .regex(/^(?!-)(?!.*--)[a-zA-Z0-9-]{1,39}(?<!-)$/, "invalid github username");

const MAX_TEAM_SIZE = 5;

const TeamSchema = z
  .string()
  .optional()
  .transform((v) => {
    if (!v) return undefined;
    const parts = v
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return undefined;
    return Array.from(new Set(parts));
  })
  .pipe(
    z
      .array(GithubLoginSchema)
      .min(1, "team must include at least one username")
      .max(MAX_TEAM_SIZE, `team may include at most ${MAX_TEAM_SIZE} usernames (excluding the primary user)`)
      .optional()
  );

export const RenderQueryObject = z.object({
  user: GithubLoginSchema,
  theme: z.string().optional(),
  width: z.coerce.number().int().min(200).max(2000).optional(),
  height: z.coerce.number().int().min(40).max(900).optional(),
  preset: z.enum(PRESET_IDS as [string, ...string[]]).optional(),
  style: z.enum(["card", "ladder", "badge"]).optional(),
  vs: GithubLoginSchema.optional(),
  team: TeamSchema,
  bg: ColorSchema.optional(),
  frame: ColorSchema.optional(),
  text: ColorSchema.optional(),
  accent: ColorSchema.optional(),
  glow: ColorSchema.optional(),
  tier_iron: ColorSchema.optional(),
  tier_bronze: ColorSchema.optional(),
  tier_silver: ColorSchema.optional(),
  tier_gold: ColorSchema.optional(),
  tier_plat: ColorSchema.optional(),
  tier_emerald: ColorSchema.optional(),
  tier_diamond: ColorSchema.optional(),
  tier_master: ColorSchema.optional(),
  tier_grandmaster: ColorSchema.optional(),
  tier_challenger: ColorSchema.optional()
});

export const vsTeamRefinement = {
  check: (q: { vs?: string | undefined; team?: string[] | undefined }) =>
    !(q.vs && q.team && q.team.length > 0),
  message: "cannot combine `vs` and `team` — pass one or the other",
  path: ["team"] as ["team"]
};

function styleCompareRefinement(q: {
  style?: "card" | "ladder" | "badge" | undefined;
  vs?: string | undefined;
  team?: string[] | undefined;
}) {
  const style = q.style ?? "card";
  if (style === "ladder") return true;
  return !(q.vs || (q.team && q.team.length > 0));
}

function dimRefinement(q: {
  style?: "card" | "ladder" | "badge" | undefined;
  preset?: string | undefined;
  width?: number | undefined;
  height?: number | undefined;
}) {
  const style = q.style ?? (q.preset === "badge" ? "badge" : "card");
  const width = q.width;
  const height = q.height;
  if (style === "badge") {
    if (width !== undefined && (width < 200 || width > 800)) return false;
    if (height !== undefined && (height < 40 || height > 160)) return false;
    return true;
  }
  if (width !== undefined && width < 500) return false;
  if (height !== undefined && height < 180) return false;
  return true;
}

function refineRenderQuery<T extends z.ZodTypeAny>(schema: T) {
  return schema
    .refine((q: any) => vsTeamRefinement.check(q), {
      message: vsTeamRefinement.message,
      path: vsTeamRefinement.path
    })
    .refine((q: any) => styleCompareRefinement(q), {
      message: "`vs` and `team` require `style=ladder`",
      path: ["style"]
    })
    .refine((q: any) => dimRefinement(q), {
      message: "width/height out of range for this style",
      path: ["width"]
    });
}

export const RenderQuerySchema = refineRenderQuery(RenderQueryObject);

export const GifQuerySchema = refineRenderQuery(
  RenderQueryObject.extend({
    frames: z.coerce.number().int().min(6).max(60).optional(),
    fps: z.coerce.number().int().min(4).max(30).optional()
  })
);

export const RasterQuerySchema = refineRenderQuery(
  RenderQueryObject.extend({
    quality: z.coerce.number().int().min(1).max(100).optional()
  })
);

export function applyThemeOverrides(base: any, q: any) {
  const out = structuredClone(base) as any;
  if (q.bg) out.bg = q.bg;
  if (q.frame) out.frame = q.frame;
  if (q.text) out.text = q.text;
  if (q.accent) out.accent = q.accent;
  if (q.glow) out.glow = q.glow;

  const tierMap: Record<string, string> = {
    iron: q.tier_iron,
    bronze: q.tier_bronze,
    silver: q.tier_silver,
    gold: q.tier_gold,
    plat: q.tier_plat,
    emerald: q.tier_emerald,
    diamond: q.tier_diamond,
    master: q.tier_master,
    grandmaster: q.tier_grandmaster,
    challenger: q.tier_challenger
  };
  for (const k of Object.keys(tierMap)) {
    const v = tierMap[k];
    if (v) out.tier[k] = v;
  }

  return out;
}

export function resolveStyle(q: { style?: "card" | "ladder" | "badge" | undefined; preset?: string | undefined }) {
  if (q.style) return q.style;
  if (q.preset === "badge") return "badge" as const;
  return "card" as const;
}
