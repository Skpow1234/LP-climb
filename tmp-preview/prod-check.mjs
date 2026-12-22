const base = "https://lp-climb.onrender.com";

async function hit(path) {
  const res = await fetch(base + path);
  const buf = Buffer.from(await res.arrayBuffer());
  const headers = {};
  for (const [k, v] of res.headers) headers[k] = v;
  return { status: res.status, headers, buf, text: buf.toString("utf8") };
}

function pick(h, keys) {
  const o = {};
  for (const k of keys) o[k] = h[k] || null;
  return o;
}

const health = await hit("/healthz");
const svg = await hit("/v1/render.svg?user=octocat&theme=rift");
const png = await hit("/v1/render.png?user=octocat&theme=rift");
const webp = await hit("/v1/render.webp?user=octocat&theme=rift&quality=82");
const badge = await hit("/v1/render.svg?user=octocat&preset=badge");
const vsCard = await hit("/v1/render.svg?user=octocat&vs=torvalds");
const vsLadder = await hit("/v1/render.svg?user=octocat&style=ladder&vs=torvalds");
const metrics = await hit("/metrics");
const metricsV1 = await hit("/v1/metrics");
const themes = await hit("/v1/themes.json");
const presets = await hit("/v1/presets.json");
const sunset = await hit("/render.svg?user=octocat&theme=rift");
const openapi = await hit("/openapi.json");
const docs = await hit("/docs");

let themeCount = null;
let badgePreset = null;
try {
  themeCount = JSON.parse(themes.text).themes.length;
} catch {}
try {
  badgePreset = JSON.parse(presets.text).presets.find((p) => p.id === "badge") || null;
} catch {}

console.log(
  JSON.stringify(
    {
      health: { status: health.status, body: health.text },
      svg: {
        status: svg.status,
        type: svg.headers["content-type"],
        cache: svg.headers["cache-control"],
        hasText: svg.text.includes("<text"),
        hasInter: svg.text.includes("Inter"),
        hasCard: svg.text.includes("hexBadge") || svg.text.includes("Commits"),
        bytes: svg.buf.length
      },
      png: {
        status: png.status,
        type: png.headers["content-type"],
        cache: png.headers["cache-control"],
        bytes: png.buf.length
      },
      webp: { status: webp.status, type: webp.headers["content-type"], bytes: webp.buf.length },
      badge: {
        status: badge.status,
        hasLp: badge.text.includes(" LP"),
        hasUser: badge.text.includes("@octocat"),
        width320: badge.text.includes('width="320"'),
        snippet: badge.text.slice(0, 180)
      },
      vsCard: { status: vsCard.status, body: vsCard.text.slice(0, 220) },
      vsLadder: {
        status: vsLadder.status,
        hasTorvalds: vsLadder.text.includes("torvalds"),
        hasLadder: vsLadder.text.includes("ladderRail")
      },
      metrics: { root: metrics.status, v1: metricsV1.status },
      themes: { status: themes.status, count: themeCount },
      presets: { status: presets.status, badge: badgePreset },
      sunset: pick(sunset.headers, ["deprecation", "sunset", "link", "cache-control"]),
      sunsetStatus: sunset.status,
      openapi: { status: openapi.status, hasBadge: openapi.text.includes("badge") },
      docs: { status: docs.status }
    },
    null,
    2
  )
);
