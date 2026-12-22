const base = process.env.LP_CLIMB_API_BASE || "http://127.0.0.1:3000";

async function waitHealth() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`${base}/v1/healthz`);
      if (res.ok) return;
    } catch {}
    await Bun.sleep(500);
  }
  throw new Error("API did not become healthy");
}

await waitHealth();

const res = await fetch(`${base}/v1/render.gif?user=octocat&theme=rift&preset=badge&frames=6&fps=8`);
const buf = Buffer.from(await res.arrayBuffer());
console.log(JSON.stringify({
  status: res.status,
  type: res.headers.get("content-type"),
  bytes: buf.length,
  magic: buf.subarray(0, 6).toString("ascii"),
  body: res.ok ? null : buf.toString("utf8")
}));
if (!res.ok || !["GIF89a", "GIF87a"].includes(buf.subarray(0, 6).toString("ascii"))) {
  process.exit(1);
}
