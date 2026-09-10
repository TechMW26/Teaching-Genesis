import { describe, expect, it } from "vitest";

import { calibrationStyle, DEFAULT_KIOSK_CALIBRATION } from "@/lib/kiosk-calibration";

describe("calibrationStyle", () => {
  it("turns the persisted calibration into stable CSS variables", () => {
    expect(calibrationStyle(DEFAULT_KIOSK_CALIBRATION)).toMatchObject({
      "--orb-scale": "1",
      "--orb-x": "0%",
      "--orb-y": "0%",
      "--orb-opacity": "1",
      "--model-height": "95%",
      "--video-scale": "0.42",
      "--video-x": "0%",
      "--video-y": "2%",
      "--video-fade-start": "38%",
      "--video-fade-end": "64%",
      "--png-fade-start": "10%",
      "--png-fade-end": "27%",
    });
  });
});
