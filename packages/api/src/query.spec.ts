import { describe, expect, it } from "vitest";
import { RenderQuerySchema } from "./query.js";

describe("RenderQuerySchema", () => {
  it("rejects vs/team in card mode", () => {
    const vs = RenderQuerySchema.safeParse({ user: "octocat", vs: "torvalds" });
    expect(vs.success).toBe(false);
    const team = RenderQuerySchema.safeParse({ user: "octocat", team: "torvalds" });
    expect(team.success).toBe(false);
  });

  it("accepts vs in ladder mode", () => {
    const parsed = RenderQuerySchema.parse({ user: "octocat", style: "ladder", vs: "torvalds" });
    expect(parsed.vs).toBe("torvalds");
  });

  it("accepts badge dimensions below the card floor", () => {
    const parsed = RenderQuerySchema.parse({
      user: "octocat",
      style: "badge",
      width: 320,
      height: 64
    });
    expect(parsed.width).toBe(320);
    expect(parsed.height).toBe(64);
  });
});
