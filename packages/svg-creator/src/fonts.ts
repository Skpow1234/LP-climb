import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Bundled family used by SVG markup and Resvg rasterization. */
export const FONT_FAMILY = "Inter";
export const FONT_STACK = `${FONT_FAMILY}, Segoe UI, Arial, sans-serif`;

const FONT_FILES = ["Inter-Regular.ttf", "Inter-SemiBold.ttf", "Inter-Bold.ttf", "Inter-ExtraBold.ttf"] as const;

function candidateDirs(): string[] {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dirs = [
    process.env.LP_CLIMB_FONT_DIR,
    path.join(here, "..", "fonts"),
    path.join(here, "fonts"),
    path.join(process.cwd(), "packages", "svg-creator", "fonts"),
    path.join(process.cwd(), "fonts")
  ];
  return dirs.filter((d): d is string => Boolean(d && d.trim()));
}

export function resolveFontFiles(): string[] {
  for (const dir of candidateDirs()) {
    const files = FONT_FILES.map((name) => path.join(dir, name));
    if (files.every((file) => fs.existsSync(file))) return files;
  }
  return [];
}

export function resvgFontOptions() {
  const fontFiles = resolveFontFiles();
  return {
    loadSystemFonts: fontFiles.length === 0,
    defaultFontFamily: FONT_FAMILY,
    ...(fontFiles.length > 0 ? { fontFiles } : {})
  };
}
