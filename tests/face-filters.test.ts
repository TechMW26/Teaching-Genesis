import { describe, expect, it } from "vitest";

import { FACE_FILTER_OPTIONS, isFilteredVideoReady, resolveFaceFilter } from "@/lib/face-filters";

describe("resolveFaceFilter", () => {
  it("uses the identity filter for known avatars in auto mode", () => {
    expect(resolveFaceFilter("shivaji-maharaj", "auto")).toBe("shivaji");
    expect(resolveFaceFilter("sage-sandipani", "auto")).toBe("sandipani");
    expect(resolveFaceFilter("rani-laxmi-bai", "auto")).toBeNull();
  });

  it("allows an admin to force or disable a filter", () => {
    expect(resolveFaceFilter("rani-laxmi-bai", "shivaji")).toBe("shivaji");
    expect(resolveFaceFilter("shivaji-maharaj", "off")).toBeNull();
  });

  it("describes the Shivaji option as beard-only", () => {
    expect(FACE_FILTER_OPTIONS.find((option) => option.value === "shivaji")?.label).toBe("Shivaji beard");
  });

  it("keeps filtered video hidden until its face layer is ready", () => {
    expect(isFilteredVideoReady(true, "shivaji", null)).toBe(false);
    expect(isFilteredVideoReady(true, "shivaji", "sandipani")).toBe(false);
    expect(isFilteredVideoReady(true, "shivaji", "shivaji")).toBe(true);
    expect(isFilteredVideoReady(true, null, null)).toBe(true);
    expect(isFilteredVideoReady(false, "shivaji", "shivaji")).toBe(false);
  });
});
