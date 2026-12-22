// Named dimension presets for common embedding use-cases. Explicit `width` /
// `height` query parameters always take precedence over a preset's values, so
// callers can pick a named size and then nudge a single axis.

export type PresetId =
  | "readme"
  | "readme-wide"
  | "readme-compact"
  | "profile"
  | "banner"
  | "badge";

export type Preset = {
  id: PresetId;
  label: string;
  width: number;
  height: number;
  description: string;
  style?: "card" | "ladder" | "badge";
};

export const PRESETS: Record<PresetId, Preset> = {
  readme: {
    id: "readme",
    label: "README",
    width: 900,
    height: 260,
    description: "Standard GitHub README embed (matches the SVG renderer default)."
  },
  "readme-wide": {
    id: "readme-wide",
    label: "README (wide)",
    width: 1100,
    height: 280,
    description: "Wider README embed for repos that use a centered layout."
  },
  "readme-compact": {
    id: "readme-compact",
    label: "README (compact)",
    width: 720,
    height: 200,
    description: "Compact embed for small-profile README sections."
  },
  profile: {
    id: "profile",
    label: "Profile card",
    width: 600,
    height: 240,
    description: "Good fit for GitHub profile README cards."
  },
  banner: {
    id: "banner",
    label: "Banner",
    width: 1200,
    height: 300,
    description: "Wide banner; use for headers of profile READMEs or sites."
  },
  badge: {
    id: "badge",
    label: "Badge",
    width: 320,
    height: 64,
    description: "Small shields-style badge: tier, division, and LP.",
    style: "badge"
  }
};

export const PRESET_IDS = Object.keys(PRESETS) as PresetId[];

export function listPresets(): Preset[] {
  return PRESET_IDS.map((id) => PRESETS[id]);
}

export function resolveDims(q: {
  preset?: PresetId | string | undefined;
  width?: number | undefined;
  height?: number | undefined;
}): { width?: number; height?: number } {
  const preset: Preset | undefined = q.preset
    ? (PRESETS as Record<string, Preset | undefined>)[q.preset]
    : undefined;
  const width = q.width ?? preset?.width;
  const height = q.height ?? preset?.height;
  const out: { width?: number; height?: number } = {};
  if (width !== undefined) out.width = width;
  if (height !== undefined) out.height = height;
  return out;
}
