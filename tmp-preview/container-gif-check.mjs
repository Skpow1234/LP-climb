import gifenc from "gifenc";
import { getTheme } from "/app/packages/themes/dist/index.js";
import { renderRankedClimbGif } from "/app/packages/svg-creator/dist/index.js";

console.log("runtime", typeof Bun !== "undefined" ? "bun" : "node");
console.log("GIFEncoder", typeof gifenc?.GIFEncoder);

try {
  const gif = renderRankedClimbGif({
    user: "octocat",
    cells: [],
    stats: {
      total: 0,
      maxDay: { date: "2025-12-21", count: 0 },
      currentStreakDays: 0,
      bestStreakDays: 0,
      busiestWeekday: { weekday: 0, total: 0 },
      last30DaysTotal: 0
    },
    theme: getTheme("rift"),
    style: "badge"
  }, { frames: 6, fps: 8 });
  console.log("container gif", gif.length, Buffer.from(gif).subarray(0, 6).toString("ascii"));
} catch (err) {
  console.error("container gif failed", err && (err.stack || err.message || err));
  process.exit(1);
}
