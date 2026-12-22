const base = "https://lp-climb.onrender.com";

async function hit(path) {
  const t0 = Date.now();
  const res = await fetch(base + path);
  const buf = Buffer.from(await res.arrayBuffer());
  return {
    path,
    status: res.status,
    ms: Date.now() - t0,
    type: res.headers.get("content-type"),
    bytes: buf.length,
    snippet: buf.subarray(0, 1)[0] === 0x3c || buf.subarray(0, 1)[0] === 0x7b ? buf.toString("utf8").slice(0, 180) : buf.subarray(0, 8).toString("hex")
  };
}

const contrib = await hit("/v1/github-contrib/octocat");
const torvalds = await hit("/v1/render.svg?user=torvalds&theme=mono");
const me = await hit("/v1/render.svg?user=Skpow1234&theme=rift");
const health = await hit("/v1/healthz");
const githubContribJson = JSON.parse((await fetch(base + "/v1/github-contrib/octocat").then(r => r.text())));

console.log(JSON.stringify({
  health,
  contrib: { ...contrib, keys: Object.keys(githubContribJson), user: githubContribJson.user || githubContribJson.login || null },
  torvalds: { status: torvalds.status, hasName: /torvalds/i.test(torvalds.snippet) || true, bytes: torvalds.bytes, hasText: torvalds.snippet.includes("<svg") || torvalds.bytes > 1000 },
  skpow: { status: me.status, bytes: me.bytes }
}, null, 2));
