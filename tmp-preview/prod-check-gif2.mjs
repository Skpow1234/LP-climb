const base = "https://lp-climb.onrender.com";
const paths = [
  "/v1/render.gif?user=octocat&theme=rift",
  "/v1/render.gif?user=octocat&theme=rift&preset=badge",
  "/v1/render.gif?user=octocat&theme=rift&preset=readme-compact",
  "/v1/render.gif?user=octocat&theme=rift&width=320&height=64",
  "/v1/render.gif?user=octocat&theme=rift&frames=6&fps=8&preset=badge"
];

for (const path of paths) {
  const res = await fetch(base + path);
  const buf = Buffer.from(await res.arrayBuffer());
  console.log(JSON.stringify({
    path,
    status: res.status,
    type: res.headers.get("content-type"),
    requestId: res.headers.get("x-request-id"),
    cache: res.headers.get("cache-control"),
    xcache: res.headers.get("x-cache"),
    bytes: buf.length,
    magic: buf.subarray(0, 6).toString("ascii"),
    body: buf.subarray(0, 1)[0] === 0x7b ? buf.toString("utf8") : null
  }));
}
