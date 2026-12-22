import { writeFile } from "node:fs/promises";
import sharp from "sharp";

async function save(name, url) {
  const res = await fetch(url);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(`tmp-preview/${name}.gif`, buf);
  const png = await sharp(buf, { animated: false }).png().toBuffer();
  await writeFile(`tmp-preview/${name}.png`, png);
  const meta = await sharp(buf, { animated: true }).metadata();
  console.log(JSON.stringify({
    name,
    status: res.status,
    bytes: buf.length,
    magic: buf.subarray(0, 6).toString("ascii"),
    pages: meta.pages || 1,
    width: meta.width,
    height: meta.pageHeight || meta.height
  }));
}

await save("prod-gif-badge", "https://lp-climb.onrender.com/v1/render.gif?user=octocat&theme=rift&preset=badge&frames=6&fps=8");
await save("prod-gif-card", "https://lp-climb.onrender.com/v1/render.gif?user=Skpow1234&theme=rift&frames=6&fps=8");
await save("prod-gif-ladder", "https://lp-climb.onrender.com/v1/render.gif?user=octocat&theme=rift&style=ladder&frames=6&fps=8");
