const base = "https://lp-climb.onrender.com";

async function hit(path, headers = {}) {
  const t0 = Date.now();
  const res = await fetch(base + path, { headers });
  const buf = Buffer.from(await res.arrayBuffer());
  return {
    path,
    status: res.status,
    ms: Date.now() - t0,
    type: res.headers.get("content-type"),
    cache: res.headers.get("cache-control"),
    bytes: buf.length,
    magic: buf.subarray(0, 6).toString("ascii"),
    text: buf.subarray(0, 1)[0] === 0x7b || buf.subarray(0, 1)[0] === 0x3c ? buf.toString("utf8") : null
  };
}

const health = await hit("/v1/healthz");
const gifBadge = await hit("/v1/render.gif?user=octocat&theme=rift&preset=badge&frames=6&fps=8");
const gifCard = await hit("/v1/render.gif?user=octocat&theme=rift");
const gifLadder = await hit("/v1/render.gif?user=octocat&theme=rift&style=ladder&frames=6&fps=8");
const png = await hit("/v1/render.png?user=octocat&theme=rift");
const webp = await hit("/v1/render.webp?user=octocat&theme=rift&quality=82");
const svg = await hit("/v1/render.svg?user=octocat&theme=rift");
const metrics = await hit("/v1/metrics");
const pages = await fetch("https://skpow1234.github.io/LP-climb/config.js").then(async (r) => ({
  status: r.status,
  text: await r.text()
}));

function summarize(x) {
  return {
    status: x.status,
    ms: x.ms,
    type: x.type,
    bytes: x.bytes,
    magic: x.magic,
    error: x.status >= 400 ? x.text : null
  };
}

console.log(JSON.stringify({
  health: { status: health.status, body: health.text },
  gifBadge: summarize(gifBadge),
  gifCard: summarize(gifCard),
  gifLadder: summarize(gifLadder),
  png: summarize(png),
  webp: summarize(webp),
  svg: {
    status: svg.status,
    hasText: svg.text?.includes("<text") || false,
    hasInter: svg.text?.includes("Inter") || false
  },
  metrics: metrics.status,
  pages
}, null, 2));
