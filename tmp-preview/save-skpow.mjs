import { writeFile } from "node:fs/promises";
const res = await fetch("https://lp-climb.onrender.com/v1/render.png?user=Skpow1234&theme=rift");
const buf = Buffer.from(await res.arrayBuffer());
await writeFile("tmp-preview/prod-skpow.png", buf);
console.log(res.status, buf.length);
