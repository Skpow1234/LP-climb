import gifenc from "gifenc";
import { getTheme } from "../packages/themes/dist/index.js";
import { renderRankedClimbGif } from "../packages/svg-creator/dist/index.js";

console.log("gifenc default type", typeof gifenc, "keys", gifenc && Object.keys(gifenc));
console.log("GIFEncoder", typeof gifenc?.GIFEncoder, "quantize", typeof gifenc?.quantize);

const stats = {
  total: 0,
  maxDay: { date: "2025-12-21", count: 0 },
  currentStreakDays: 0,
  bestStreakDays: 0,
  busiestWeekday: { weekday: 0, total: 0 },
  last30DaysTotal: 0
};

try {
  const gif = renderRankedClimbGif({
    user: "octocat",
    cells: [],
    stats,
    theme: getTheme("rift"),
    style: "badge"
  }, { frames: 6, fps: 8 });
  console.log("local gif", gif.length, Buffer.from(gif).subarray(0, 6).toString("ascii"));
} catch (err) {
  console.error("local gif failed", err && (err.stack || err.message || err));
}
