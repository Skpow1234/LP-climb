const base = "https://lp-climb.onrender.com";

async function hit(path, headers = {}) {
  const res = await fetch(base + path, { headers });
  const buf = Buffer.from(await res.arrayBuffer());
  return {
    status: res.status,
    type: res.headers.get("content-type"),
    cors: res.headers.get("access-control-allow-origin"),
    cache: res.headers.get("cache-control"),
    text: buf.toString("utf8").slice(0, 200),
    bytes: buf.length,
    magic: buf.subarray(0, 6).toString("ascii")
  };
}

const gifBare = await hit("/v1/render.gif?user=octocat&theme=rift");
const gifFrames = await hit("/v1/render.gif?user=octocat&theme=rift&frames=4&fps=8");
const gif12 = await hit("/v1/render.gif?user=octocat&theme=rift&frames=12&fps=8");
const cors = await hit("/v1/render.svg?user=octocat&theme=rift", { Origin: "https://skpow1234.github.io" });
const options = await fetch(base + "/v1/render.svg?user=octocat", {
  method: "OPTIONS",
  headers: { Origin: "https://skpow1234.github.io", "Access-Control-Request-Method": "GET" }
});

console.log(JSON.stringify({
  gifBare,
  gifFrames,
  gif12: { ...gif12, text: gif12.magic === "GIF89a" || gif12.magic === "GIF87a" ? undefined : gif12.text },
  cors: { status: cors.status, cors: cors.cors },
  options: {
    status: options.status,
    cors: options.headers.get("access-control-allow-origin"),
    methods: options.headers.get("access-control-allow-methods")
  }
}, null, 2));
