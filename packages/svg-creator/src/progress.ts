import type { Theme } from "@lp-climb/types";
import { clamp, TIERS } from "@lp-climb/core";

const DIV_ROMANS = ["IV", "III", "II", "I"] as const;

export type TierProgress = {
  tierId: string;
  tierLabel: string;
  division: string;
  lp: number;
  lpToNext: number;
  nextLabel: string;
  /**
   * LP-derived standing on the 0–3999 climb scale, not a GitHub-wide
   * contribution percentile. `Top 1%` means the climber is at the top of
   * the LP range; `Top 100%` means they sit at the floor.
   */
  topPct: number;
  tierColor: string;
};

export function tierProgress(lp: number, theme: Theme): TierProgress {
  const minLp = TIERS[0]!.lpMin;
  const maxLp = TIERS.at(-1)!.lpMax;
  const bounded = clamp(lp, minLp, maxLp);

  let tierIdx = 0;
  for (let i = 0; i < TIERS.length; i++) {
    if (bounded >= TIERS[i]!.lpMin && bounded <= TIERS[i]!.lpMax) {
      tierIdx = i;
      break;
    }
  }
  const tier = TIERS[tierIdx]!;
  const tierRange = tier.lpMax - tier.lpMin + 1;
  const divisionSize = tierRange / 4;
  const lpInTier = bounded - tier.lpMin;
  const divIdx = Math.min(3, Math.floor(lpInTier / divisionSize));
  const division = DIV_ROMANS[divIdx]!;

  const nextDivLp = tier.lpMin + (divIdx + 1) * divisionSize;
  const lpToNext = Math.max(0, Math.round(nextDivLp - bounded));
  const nextLabel =
    divIdx < 3
      ? `${tier.label} ${DIV_ROMANS[divIdx + 1]!}`
      : tierIdx < TIERS.length - 1
        ? `${TIERS[tierIdx + 1]!.label} IV`
        : "MAX";

  const totalRange = maxLp - minLp;
  const frac = totalRange > 0 ? (bounded - minLp) / totalRange : 0;
  const topPct = Math.max(1, Math.round((1 - frac) * 100));

  return {
    tierId: tier.id,
    tierLabel: tier.label,
    division,
    lp: bounded,
    lpToNext,
    nextLabel,
    topPct,
    tierColor: theme.tier[tier.id]
  };
}
