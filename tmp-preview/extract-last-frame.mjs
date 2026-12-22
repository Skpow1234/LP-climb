import sharp from "sharp";
import { writeFile } from "node:fs/promises";

const meta = await sharp("tmp-preview/prod-gif-card.gif", { animated: true }).metadata();
const last = (meta.pages || 1) - 1;
const png = await sharp("tmp-preview/prod-gif-card.gif", { page: last }).png().toBuffer();
await writeFile("tmp-preview/prod-gif-card-last.png", png);
console.log({ pages: meta.pages, last, bytes: png.length });
