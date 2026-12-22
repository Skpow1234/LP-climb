import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { computeStats } from "@lp-climb/core";
import type { ContributionCell } from "@lp-climb/types";
import { THEMES } from "@lp-climb/themes";
import { renderRankedClimbGif, renderRankedClimbPng, renderRankedClimbWebp } from "./index.js";
import { resolveFontFiles } from "./fonts.js";

function makeSyntheticCells(): ContributionCell[] {
  const start = new Date(Date.UTC(2024, 0, 1));
  const cells: ContributionCell[] = [];
  let dayIndex = 0;
  for (let x = 0; x < 53; x++) {
    for (let y = 0; y < 7; y++) {
      const d = new Date(start.getTime() + dayIndex * 24 * 60 * 60 * 1000);
      const iso = d.toISOString().slice(0, 10);
      const count = (x + y) % 5;
      const level = (count === 0 ? 0 : count < 2 ? 1 : 2) as 0 | 1 | 2 | 3 | 4;
      cells.push({ x, y, date: iso, count, level });
      dayIndex++;
    }
  }
  return cells;
}

async function distinctColors(buf: Buffer, region: { left: number; top: number; width: number; height: number }) {
  const { data, info } = await sharp(buf)
    .extract(region)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const seen = new Set<string>();
  for (let i = 0; i < data.length; i += info.channels) {
    seen.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
    if (seen.size > 8) break;
  }
  return seen.size;
}

describe("raster labels", () => {
  it("bundles Inter so PNG and WebP keep readable card labels", async () => {
    expect(resolveFontFiles().length).toBeGreaterThan(0);

    const cells = makeSyntheticCells();
    const stats = computeStats(cells);
    const params = {
      user: "octocat",
      displayName: "The Octocat",
      cells,
      stats,
      theme: THEMES.rift,
      width: 900,
      height: 260,
      style: "card" as const
    };

    const png = renderRankedClimbPng(params);
    const webp = await renderRankedClimbWebp(params, { quality: 82 });

    // Name / handle sit in the header band. Missing fonts leave that band
    // nearly uniform; a real glyph raster produces many distinct colors.
    const nameBand = { left: 90, top: 28, width: 280, height: 56 };
    expect(await distinctColors(png, nameBand)).toBeGreaterThan(8);
    expect(await distinctColors(webp, nameBand)).toBeGreaterThan(8);
  });

  it("encodes an animated GIF under the current runtime", () => {
    const cells = makeSyntheticCells();
    const stats = computeStats(cells);
    const gif = renderRankedClimbGif(
      {
        user: "octocat",
        displayName: "The Octocat",
        cells,
        stats,
        theme: THEMES.rift,
        style: "badge"
      },
      { frames: 6, fps: 8 }
    );

    expect(gif.subarray(0, 6).toString("ascii")).toBe("GIF89a");
    expect(gif.length).toBeGreaterThan(100);
  });
});
