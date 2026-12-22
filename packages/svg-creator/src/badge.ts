import { computeLpTimeline, TIERS } from "@lp-climb/core";
import type { RenderParams } from "./index.js";
import { FONT_STACK } from "./fonts.js";
import { tierProgress } from "./progress.js";

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function hexPath(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = ((90 - i * 60) * Math.PI) / 180;
    const x = cx + r * Math.cos(angle);
    const y = cy - r * Math.sin(angle);
    pts.push(`${Math.round(x * 1000) / 1000},${Math.round(y * 1000) / 1000}`);
  }
  return `M ${pts.join(" L ")} Z`;
}

/**
 * Compact README badge: hex division, tier name, and current LP.
 * Default canvas is 320×64.
 */
export function renderBadgeSvg(p: RenderParams): string {
  const W = p.width ?? 320;
  const H = p.height ?? 64;
  const timeline = p.timeline ?? computeLpTimeline(p.cells);
  const headLp = timeline.at(-1)?.lp ?? TIERS[0]!.lpMin;
  const prog = tierProgress(headLp, p.theme);
  const font = `font-family="${FONT_STACK}"`;
  const pad = 8;
  const hexR = Math.min(22, Math.floor(H / 2) - 8);
  const hexCx = pad + hexR + 6;
  const hexCy = H / 2;
  const textX = hexCx + hexR + 12;
  const title = `${prog.tierLabel} ${prog.division}`;
  const lpLabel = `${prog.lp} LP`;
  const user = p.user.length > 18 ? `${p.user.slice(0, 17)}…` : p.user;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`LP Climb badge for ${p.user}: ${title}, ${lpLabel}`)}">
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="8" fill="${p.theme.bg}" stroke="${p.theme.frame}" stroke-width="1.5"/>
  <path d="${hexPath(hexCx, hexCy, hexR)}" fill="rgba(0,0,0,0.18)" stroke="${prog.tierColor}" stroke-width="2"/>
  <text x="${hexCx}" y="${hexCy}" fill="${prog.tierColor}" ${font} font-size="13" font-weight="800" text-anchor="middle" dominant-baseline="middle">${esc(prog.division)}</text>
  <text x="${textX}" y="${H / 2 - 10}" fill="${p.theme.text}" ${font} font-size="14" font-weight="800" dominant-baseline="middle">${esc(title)}</text>
  <text x="${textX}" y="${H / 2 + 12}" fill="${p.theme.text}" fill-opacity="0.7" ${font} font-size="11" font-weight="600" dominant-baseline="middle">@${esc(user)}</text>
  <text x="${W - 10}" y="${H / 2}" fill="${p.theme.accent}" ${font} font-size="12" font-weight="800" text-anchor="end" dominant-baseline="middle">${esc(lpLabel)}</text>
</svg>`;
}
