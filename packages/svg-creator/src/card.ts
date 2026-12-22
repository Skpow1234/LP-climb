import type { ContributionStats, Theme } from "@lp-climb/types";
import { clamp, computeLpTimeline, TIERS } from "@lp-climb/core";
import type { RenderParams } from "./index.js";

/**
 * Profile-card renderer. github-tier inspired layout: circular avatar,
 * display name, hex rank badge, and five scored progress rows.
 *
 * Card mode renders the primary user only. When `vs` or `team` are set the
 * renderer intentionally ignores them.
 */

const DIV_ROMANS = ["IV", "III", "II", "I"] as const;

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function roundPx(n: number) {
  return Math.round(n * 1000) / 1000;
}

function fmtCompact(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k`;
  return String(Math.round(n));
}

function truncate(s: string, max: number) {
  const t = s.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, Math.max(1, max - 1))}…`;
}

type TierProgress = {
  tierId: string;
  tierLabel: string;
  division: string;
  lpToNext: number;
  nextLabel: string;
  topPct: number;
  tierColor: string;
};

function tierProgress(lp: number, theme: Theme): TierProgress {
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
    lpToNext,
    nextLabel,
    topPct,
    tierColor: theme.tier[tier.id]
  };
}

type MetricRow = {
  icon: "commits" | "streak" | "best" | "month" | "bestDay";
  label: string;
  value: string;
  score: number;
};

function computeMetricRows(stats: ContributionStats): MetricRow[] {
  // Ceilings chosen so a very active developer tops out near 100 on most bars.
  const ceil = {
    commits: 1550,
    streak: 100,
    best: 200,
    month: 200,
    bestDay: 40
  };
  const s = (v: number, c: number) => Math.max(0, Math.min(100, Math.round((v / c) * 100)));

  const maxCount = stats.maxDay?.count ?? 0;
  return [
    { icon: "commits", label: "Commits", value: fmtCompact(stats.total), score: s(stats.total, ceil.commits) },
    {
      icon: "streak",
      label: "Streak",
      value: `${stats.currentStreakDays}d`,
      score: s(stats.currentStreakDays, ceil.streak)
    },
    { icon: "best", label: "Best", value: `${stats.bestStreakDays}d`, score: s(stats.bestStreakDays, ceil.best) },
    { icon: "month", label: "30d", value: fmtCompact(stats.last30DaysTotal), score: s(stats.last30DaysTotal, ceil.month) },
    { icon: "bestDay", label: "Best day", value: fmtCompact(maxCount), score: s(maxCount, ceil.bestDay) }
  ];
}

function hexPath(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = ((90 - i * 60) * Math.PI) / 180;
    const x = cx + r * Math.cos(angle);
    const y = cy - r * Math.sin(angle);
    pts.push(`${roundPx(x)},${roundPx(y)}`);
  }
  return `M ${pts.join(" L ")} Z`;
}

function starPath(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const angle = ((90 - i * 36) * Math.PI) / 180;
    const x = cx + rad * Math.cos(angle);
    const y = cy - rad * Math.sin(angle);
    pts.push(`${roundPx(x)},${roundPx(y)}`);
  }
  return `M ${pts.join(" L ")} Z`;
}

/**
 * Tiny icon glyph for a metric row. All icons occupy a ~14x14 box centered at
 * (0, 0). Fills use the `.rowIcon` gold/accent treatment from the card style.
 */
function metricIcon(kind: MetricRow["icon"], color: string): string {
  const fill = `fill="${color}"`;
  const stroke = `fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`;
  switch (kind) {
    case "commits":
      return `<circle cx="0" cy="0" r="2.4" class="iconFill" ${fill}/><circle cx="0" cy="0" r="6.1" class="iconStroke" ${stroke}/>`;
    case "streak":
      return `<path d="M 0 -7 C 3 -3 5 -1 5 2 C 5 5 2.5 7 0 7 C -2.5 7 -5 5 -5 2 C -5 0 -3 -2 -1.5 -1 C -2 -3 -1 -5 0 -7 Z" class="iconFill" ${fill}/>`;
    case "best":
      return `<path d="${starPath(0, 0, 6)}" class="iconFill" ${fill}/>`;
    case "month":
      return `<rect x="-6" y="-5" width="12" height="11" rx="1.5" class="iconStroke" ${stroke}/><rect x="-6" y="-5" width="12" height="3" class="iconFill" ${fill}/><rect x="-4" y="-7" width="1.4" height="3" class="iconFill" ${fill}/><rect x="2.6" y="-7" width="1.4" height="3" class="iconFill" ${fill}/>`;
    case "bestDay":
      return `<circle cx="0" cy="0" r="6.1" class="iconStroke" ${stroke}/><path d="M 0 -3.4 L 0 0.4 L 2.6 2.2" class="iconStroke" ${stroke}/>`;
  }
}

export function renderProfileCardSvg(p: RenderParams): string {
  const W = p.width ?? 900;
  const H = p.height ?? 260;
  const compact = H <= 220 || W <= 640;
  const tight = H <= 190 || W <= 520;

  const padX = tight ? 14 : compact ? 18 : 22;
  const innerX = 8;
  const innerY = 8;
  const innerW = W - 16;
  const innerH = H - 16;

  const timeline = p.timeline ?? computeLpTimeline(p.cells);
  const headLp = timeline.at(-1)?.lp ?? TIERS[0]!.lpMin;
  const prog = tierProgress(headLp, p.theme);
  const metrics = computeMetricRows(p.stats);

  const hasStatic = typeof p.staticProgress === "number";
  const animProgress = hasStatic ? clamp(p.staticProgress as number, 0, 1) : 1;

  const avatarInitial = (p.user.trim().charAt(0) || "?").toUpperCase();
  const clipId = `av${p.user.replace(/[^a-zA-Z0-9]/g, "") || "user"}`;

  const avatarR = tight ? 18 : compact ? 22 : 28;
  const hexR = tight ? 18 : compact ? 24 : 32;
  const tierFont = tight ? 8 : compact ? 10 : 11;
  const tierTracking = tight ? 0.35 : 1.1;
  const headerTop = tight ? 16 : compact ? 18 : 22;
  const avatarCx = padX + avatarR + 2;
  // Keep the hex badge, avatar, and identity block on one shared vertical center.
  const avatarCy = Math.max(headerTop + avatarR, innerY + 12 + hexR + 8);
  const hexCx = W - padX - hexR - (tight ? 12 : 4);
  const hexCy = avatarCy;
  const tierNameY = hexCy - hexR - (tight ? 6 : 8);
  const tierLabelW = prog.tierLabel.length * (tierFont * 0.64 + tierTracking);
  const tierNameX = Math.min(hexCx, W - 10 - tierLabelW / 2);

  const identityX = avatarCx + avatarR + (tight ? 10 : compact ? 12 : 14);
  const nameSize = tight ? 14 : compact ? 16 : 18;
  const lineGap = tight ? 13 : compact ? 15 : 17;
  const nameY = avatarCy - lineGap;
  const handleY = avatarCy;
  const metaY = avatarCy + lineGap;

  const hexLeft = hexCx - hexR;
  const identityMax = Math.max(8, hexLeft - identityX - 10);
  const displayName = truncate(
    p.displayName?.trim() || p.user,
    Math.max(8, Math.floor(identityMax / (nameSize * 0.56)))
  );
  const handle = truncate(`@${p.user}`, Math.max(8, Math.floor(identityMax / (compact ? 6.2 : 6.8))));

  const footerY = H - 12;
  const headerBottom = Math.max(metaY + 6, avatarCy + avatarR, hexCy + hexR);
  const barsTop = headerBottom + (tight ? 8 : compact ? 10 : 16);
  const barsBottom = footerY - 14;
  const rowCount = metrics.length;
  const rowGap = tight ? 2 : compact ? 3 : 6;
  const available = Math.max(0, barsBottom - barsTop);
  const rowH = Math.max(10, Math.floor((available - rowGap * (rowCount - 1)) / rowCount));

  const labelX = padX + (tight ? 18 : 22);
  const scoreW = tight ? 56 : compact ? 60 : 66;
  const valueW = tight ? 34 : compact ? 38 : 46;
  const scoreX = Math.min(W - padX, innerX + innerW - 10);
  const valueX = scoreX - scoreW - 4;
  const barLeft = labelX + (tight ? 56 : compact ? 68 : 88);
  const barRight = valueX - valueW - 8;
  const barTrackW = Math.max(36, barRight - barLeft);
  const barH = tight ? 6 : compact ? 7 : 8;
  const labelSize = tight ? 10 : compact ? 11 : 13;

  const tierColor = prog.tierColor;
  const accent = p.theme.accent;
  const nameColor = p.theme.id === "rift" ? "#f778ba" : p.theme.text;
  const iconColor = p.theme.id === "mono" ? p.theme.accent : "#e3b341";

  const rawPromo =
    prog.nextLabel === "MAX" ? "MAX" : `+${prog.lpToNext} to ${prog.nextLabel}`;
  const topPctLabel = `Top ${prog.topPct}%`;
  const promoX = identityX + Math.max(compact ? 52 : 64, topPctLabel.length * (compact ? 6.1 : 7.1) + 10);
  const promoMaxChars = Math.max(3, Math.floor((hexLeft - 8 - promoX) / (compact ? 5.4 : 6.2)));
  const promo = truncate(rawPromo, promoMaxChars);
  const font = `font-family="Segoe UI, Arial, sans-serif"`;

  const barsSvg = metrics
    .map((m, i) => {
      const y = barsTop + i * (rowH + rowGap);
      const rowCy = y + rowH / 2;
      const fillW = roundPx((barTrackW * m.score * animProgress) / 100);
      const animStyle = hasStatic ? "" : ` style="animation-delay:${(i * 70) / 1000}s"`;
      return `
  <g class="row row${i}">
    <g transform="translate(${padX + 8}, ${rowCy})" class="rowIcon">${metricIcon(m.icon, iconColor)}</g>
    <text x="${labelX}" y="${rowCy}" class="rowLabel" fill="rgba(230,237,243,0.88)" ${font} font-size="${labelSize}" font-weight="600" dominant-baseline="middle">${esc(m.label)}</text>
    <rect x="${barLeft}" y="${rowCy - barH / 2}" width="${barTrackW}" height="${barH}" rx="${barH / 2}" class="barTrack" fill="rgba(56, 62, 92, 0.72)"/>
    <rect x="${barLeft}" y="${rowCy - barH / 2}" width="${fillW}" height="${barH}" rx="${barH / 2}" class="barFill ${hasStatic ? "" : "barFillAnim"}" fill="${accent}"${animStyle}/>
    <text x="${valueX}" y="${rowCy}" class="rowValue" fill="${p.theme.text}" ${font} font-size="${labelSize}" font-weight="700" text-anchor="end" dominant-baseline="middle">${esc(m.value)}</text>
    <text x="${scoreX}" y="${rowCy}" class="rowScore" fill="rgba(230,237,243,0.42)" ${font} font-size="${tight ? 9 : compact ? 10 : 11}" font-weight="600" text-anchor="end" dominant-baseline="middle"><tspan class="rowScoreNum" fill="#e3b341" font-weight="800">${m.score}</tspan> / 100</text>
  </g>`;
    })
    .join("");

  const barAnim = hasStatic
    ? ""
    : `@keyframes barGrow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
       .barFillAnim { transform-origin: left center; animation: barGrow 1.15s cubic-bezier(0.22, 0.9, 0.3, 1) both; }
       @media (prefers-reduced-motion: reduce) { .barFillAnim { animation: none; transform: none; } }`;

  const style = `
    .frame{ fill: ${p.theme.bg}; stroke: ${p.theme.frame}; stroke-width: 1.5; }
    .name{ fill: ${nameColor}; font: 700 ${nameSize}px/1.1 Segoe UI, Arial, sans-serif; }
    .handle{ fill: rgba(230,237,243,0.62); font: 500 ${compact ? 11 : 12}px/1.1 Segoe UI, Arial, sans-serif; }
    .topPct{ fill: ${accent}; font: 700 ${compact ? 11 : 12}px/1.1 Segoe UI, Arial, sans-serif; }
    .promo{ fill: rgba(230,237,243,0.55); font: 500 ${compact ? 11 : 12}px/1.1 Segoe UI, Arial, sans-serif; }
    .tierName{ fill: ${tierColor}; font: 800 ${tierFont}px/1 Segoe UI, Arial, sans-serif; letter-spacing: ${tierTracking}px; }
    .division{ fill: ${tierColor}; font: 800 ${tight ? 14 : compact ? 16 : 20}px/1 Segoe UI, Arial, sans-serif; }
    .rowLabel{ fill: rgba(230,237,243,0.88); font: 600 ${labelSize}px/1 Segoe UI, Arial, sans-serif; }
    .iconFill{ fill: ${iconColor}; }
    .iconStroke{ fill: none; stroke: ${iconColor}; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
    .rowValue{ fill: ${p.theme.text}; font: 700 ${labelSize}px/1 Segoe UI, Arial, sans-serif; text-anchor: end; }
    .rowScore{ fill: rgba(230,237,243,0.42); font: 600 ${tight ? 9 : compact ? 10 : 11}px/1 Segoe UI, Arial, sans-serif; }
    .rowScoreNum{ fill: #e3b341; font-weight: 800; }
    .barTrack{ fill: rgba(56, 62, 92, 0.72); }
    .barFill{ fill: ${accent}; }
    .avatarRing{ fill: none; stroke: ${accent}; stroke-width: 2; }
    .avatarBg{ fill: rgba(255,255,255,0.06); }
    .avatarLetter{ fill: ${accent}; font: 800 ${tight ? 14 : compact ? 16 : 20}px/1 Segoe UI, Arial, sans-serif; text-anchor: middle; }
    .hexFill{ fill: rgba(0,0,0,0.18); stroke: ${tierColor}; stroke-width: 2.4; }
    .footer{ fill: rgba(230,237,243,0.38); font: 500 10px/1 Segoe UI, Arial, sans-serif; }
    ${barAnim}
  `;

  const hexOuter = hexPath(hexCx, hexCy, hexR);
  const title = `Profile tier card for ${p.user}`;
  const avatarHref = p.avatarHref?.trim() || "";
  const avatarImg = avatarHref
    ? `<image href="${esc(avatarHref)}" x="${avatarCx - avatarR}" y="${avatarCy - avatarR}" width="${avatarR * 2}" height="${avatarR * 2}" clip-path="url(#${clipId})" preserveAspectRatio="xMidYMid slice"/>`
    : `<text x="${avatarCx}" y="${avatarCy}" class="avatarLetter" fill="${accent}" ${font} font-size="${tight ? 14 : compact ? 16 : 20}" font-weight="800" text-anchor="middle" dominant-baseline="middle">${esc(avatarInitial)}</text>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
  <style><![CDATA[${style}]]></style>
  <defs>
    <clipPath id="${clipId}"><circle cx="${avatarCx}" cy="${avatarCy}" r="${avatarR - 1}"/></clipPath>
  </defs>

  <rect x="${innerX}" y="${innerY}" width="${innerW}" height="${innerH}" rx="14" class="frame" fill="${p.theme.bg}" stroke="${p.theme.frame}" stroke-width="1.5"/>

  <g class="avatar">
    <circle cx="${avatarCx}" cy="${avatarCy}" r="${avatarR}" class="avatarBg" fill="rgba(255,255,255,0.06)"/>
    ${avatarImg}
    <circle cx="${avatarCx}" cy="${avatarCy}" r="${avatarR}" class="avatarRing" fill="none" stroke="${accent}" stroke-width="2"/>
  </g>

  <g class="identity">
    <text x="${identityX}" y="${nameY}" class="name" fill="${nameColor}" ${font} font-size="${nameSize}" font-weight="700" dominant-baseline="middle">${esc(displayName)}</text>
    <text x="${identityX}" y="${handleY}" class="handle" fill="rgba(230,237,243,0.62)" ${font} font-size="${compact ? 11 : 12}" font-weight="500" dominant-baseline="middle">${esc(handle)}</text>
    <text x="${identityX}" y="${metaY}" class="topPct" fill="${accent}" ${font} font-size="${compact ? 11 : 12}" font-weight="700" dominant-baseline="middle">${esc(topPctLabel)}</text>
    <text x="${promoX}" y="${metaY}" class="promo" fill="rgba(230,237,243,0.55)" ${font} font-size="${compact ? 11 : 12}" font-weight="500" dominant-baseline="middle">${esc(promo)}</text>
  </g>

  <g class="hexBadge">
    <text x="${tierNameX}" y="${tierNameY}" class="tierName" fill="${tierColor}" ${font} font-size="${tierFont}" font-weight="800" letter-spacing="${tierTracking}" text-anchor="middle">${esc(prog.tierLabel)}</text>
    <path d="${hexOuter}" class="hexFill" fill="rgba(0,0,0,0.18)" stroke="${tierColor}" stroke-width="2.4"/>
    <text x="${hexCx}" y="${hexCy}" class="division" fill="${tierColor}" ${font} font-size="${tight ? 14 : compact ? 16 : 20}" font-weight="800" text-anchor="middle" dominant-baseline="middle">${esc(prog.division)}</text>
  </g>

  ${barsSvg}

  <text x="${scoreX}" y="${footerY}" class="footer" fill="rgba(230,237,243,0.38)" ${font} font-size="10" font-weight="500" text-anchor="end">lp-climb</text>
</svg>`;
}
