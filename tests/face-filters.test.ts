import { describe, it, expect } from "vitest";
import {
  FACE_FILTER_OPTIONS,
  resolveFaceFilter,
  isFilteredVideoReady,
} from "@/lib/face-filters";
import { kioskCalibrationSchema } from "@/lib/schemas";
import { DEFAULT_KIOSK_CALIBRATION } from "@/lib/kiosk-calibration";
describe("teacher filters", () => {
  it("offers only automatic glasses, off and tracked glasses", () => {
    expect(FACE_FILTER_OPTIONS.map((x) => x.value)).toEqual([
      "auto",
      "off",
      "glasses",
    ]);
    expect(resolveFaceFilter("ananya", "auto")).toBe("glasses");
    expect(resolveFaceFilter("ananya", "off")).toBeNull();
    expect(resolveFaceFilter("other", "glasses")).toBe("glasses");
    expect(resolveFaceFilter("shivaji-maharaj", "auto")).toBeNull();
  });
  it("keeps the live teacher visible during tracker loading or loss", () => {
    expect(isFilteredVideoReady(true, "glasses", null)).toBe(true);
    expect(isFilteredVideoReady(false, "glasses", "glasses")).toBe(false);
  });
  it("persists bounded glasses calibration and rejects removed choices", () => {
    expect(
      kioskCalibrationSchema.safeParse({
        ...DEFAULT_KIOSK_CALIBRATION,
        faceFilter: "glasses",
        glassesScaleX: 125,
      }).success,
    ).toBe(true);
    expect(
      kioskCalibrationSchema.safeParse({
        ...DEFAULT_KIOSK_CALIBRATION,
        faceFilter: "shivaji",
      }).success,
    ).toBe(false);
    expect(
      kioskCalibrationSchema.safeParse({
        ...DEFAULT_KIOSK_CALIBRATION,
        glassesScaleX: 201,
      }).success,
    ).toBe(false);
  });
});
