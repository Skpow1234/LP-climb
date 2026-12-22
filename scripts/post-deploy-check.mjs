import sharp from "sharp";

const apiBase = String(process.env.LP_CLIMB_API_BASE || "https://lp-climb.onrender.com").replace(/\/+$/, "");
const user = process.env.LP_CLIMB_SMOKE_USER || "octocat";
const timeoutMs = Number(process.env.LP_CLIMB_SMOKE_TIMEOUT_MS || 25000);

async function fetchBuf(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${apiBase}${path}`, { signal: controller.signal });
    const buf = Buffer.from(await res.arrayBuffer());
    return { res, buf };
  } finally {
    clearTimeout(timer);
  }
}

async function distinctColors(buf, region) {
  const { data, info } = await sharp(buf).extract(region).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const seen = new Set();
  for (let i = 0; i < data.length; i += info.channels) {
    seen.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
    if (seen.size > 8) break;
  }
  return seen.size;
}

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

const health = await fetchBuf("/v1/healthz");
assert(health.res.ok, `healthz failed: ${health.res.status}`);
const healthJson = JSON.parse(health.buf.toString("utf8"));
assert(healthJson && healthJson.ok === true, "healthz body missing ok:true");

const svg = await fetchBuf(`/v1/render.svg?user=${encodeURIComponent(user)}&theme=rift`);
assert(svg.res.ok, `svg render failed: ${svg.res.status}`);
const svgText = svg.buf.toString("utf8");
assert(svgText.includes("<svg"), "svg response is not SVG");
assert(svgText.includes("<text"), "svg response is missing text labels");
assert(svgText.includes("Inter"), "svg response is missing the bundled Inter font family");

const nameBand = { left: 90, top: 28, width: 280, height: 56 };

const png = await fetchBuf(`/v1/render.png?user=${encodeURIComponent(user)}&theme=rift`);
assert(png.res.ok, `png render failed: ${png.res.status}`);
assert(png.buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), "png magic missing");
assert((await distinctColors(png.buf, nameBand)) > 8, "png name band looks unlabeled (fonts missing?)");

const webp = await fetchBuf(`/v1/render.webp?user=${encodeURIComponent(user)}&theme=rift&quality=82`);
assert(webp.res.ok, `webp render failed: ${webp.res.status}`);
assert(webp.buf.subarray(0, 4).toString("ascii") === "RIFF", "webp magic missing");
assert((await distinctColors(webp.buf, nameBand)) > 8, "webp name band looks unlabeled (fonts missing?)");

const gif = await fetchBuf(`/v1/render.gif?user=${encodeURIComponent(user)}&theme=rift&preset=badge&frames=6&fps=8`);
assert(gif.res.ok, `gif render failed: ${gif.res.status}`);
assert(["GIF89a", "GIF87a"].includes(gif.buf.subarray(0, 6).toString("ascii")), "gif magic missing");

const metrics = await fetchBuf("/v1/metrics");
assert(metrics.res.status === 404 || metrics.res.status === 401, `metrics should be locked down, got ${metrics.res.status}`);

console.log(`post-deploy check passed against ${apiBase}`);
