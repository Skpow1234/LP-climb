const base = "https://lp-climb.onrender.com";

async function hit(path, headers = {}) {
  const res = await fetch(base + path, { headers });
  const buf = Buffer.from(await res.arrayBuffer());
  const h = {};
  for (const [k, v] of res.headers) h[k] = v;
  return { status: res.status, headers: h, buf, text: buf.toString("utf8") };
}

const healthz = await hit("/healthz");
const healthzV1 = await hit("/v1/healthz");
const meta = await hit("/v1/meta.json?user=octocat&theme=rift");
const compact = await hit("/v1/render.svg?user=octocat&theme=rift&preset=readme-compact");
const avif = await hit("/v1/render.avif?user=octocat&theme=rift");
const gif = await hit("/v1/render.gif?user=octocat&theme=rift&frames=4&fps=8");
const etagSrc = await hit("/v1/render.svg?user=octocat&theme=rift");
const etag = etagSrc.headers.etag;
const notModified = etag ? await hit("/v1/render.svg?user=octocat&theme=rift", { "If-None-Match": etag }) : null;
const demoTheme = await fetch("https://skpow1234.github.io/LP-climb/theme-previews/rift.svg");
const demoThemeText = await demoTheme.text();
const pagesIndex = await fetch("https://skpow1234.github.io/LP-climb/");
const pagesHtml = await pagesIndex.text();

function parseMeta() {
  try { return JSON.parse(meta.text); } catch { return null; }
}

const m = parseMeta();

console.log(JSON.stringify({
  healthz: { status: healthz.status, body: healthz.text },
  healthzV1: { status: healthzV1.status, body: healthzV1.text },
  meta: { status: meta.status, keys: m ? Object.keys(m) : null, user: m?.user || m?.login || null, snippet: meta.text.slice(0, 240) },
  compact: {
    status: compact.status,
    width: (compact.text.match(/width="(\d+)"/) || [])[1] || null,
    height: (compact.text.match(/height="(\d+)"/) || [])[1] || null,
    hasScores: compact.text.includes("/ 100") || compact.text.includes("0 / 100"),
    hasName: compact.text.includes("The Octocat")
  },
  avif: { status: avif.status, type: avif.headers["content-type"], bytes: avif.buf.length, magic: avif.buf.subarray(4, 8).toString("ascii") },
  gif: { status: gif.status, type: gif.headers["content-type"], bytes: gif.buf.length, magic: gif.buf.subarray(0, 6).toString("ascii") },
  etag: { value: etag || null, revalidate: notModified?.status || null },
  cors: etagSrc.headers["access-control-allow-origin"] || null,
  demoTheme: { status: demoTheme.status, hasInter: demoThemeText.includes("Inter"), hasName: demoThemeText.includes("The Octocat") || demoThemeText.includes("Octocat"), bytes: demoThemeText.length },
  pages: { status: pagesIndex.status, hasCopyReadme: pagesHtml.includes("Copy README snippet"), hasBadge: pagesHtml.includes("Badge"), hasAdvanced: pagesHtml.includes("Advanced") }
}, null, 2));
