import { describe, expect, it } from "vitest";

import {
  FACE_DEPARTURE_TIMEOUT_MS,
  FACE_START_DELAY_MS,
  faceStartCountdown,
  shouldAutoEnd,
  shouldAutoStart,
} from "@/lib/kiosk-presence";

describe("kiosk presence rules", () => {
  it("starts only after a stable face has completed the welcome gate", () => {
    expect(shouldAutoStart({ armed: true, connected: false, connecting: false, faceDetected: true, facePresenceDurationMs: FACE_START_DELAY_MS - 1 })).toBe(false);
    expect(shouldAutoStart({ armed: true, connected: false, connecting: false, faceDetected: true, facePresenceDurationMs: FACE_START_DELAY_MS })).toBe(true);
  });

  it("does not double-start an active, connecting, or disarmed session", () => {
    const ready = { faceDetected: true, facePresenceDurationMs: FACE_START_DELAY_MS };
    expect(shouldAutoStart({ ...ready, armed: false, connected: false, connecting: false })).toBe(false);
    expect(shouldAutoStart({ ...ready, armed: true, connected: true, connecting: false })).toBe(false);
    expect(shouldAutoStart({ ...ready, armed: true, connected: false, connecting: true })).toBe(false);
  });

  it("ends only after the configured face-departure timeout", () => {
    const now = 20_000;
    expect(shouldAutoEnd({ connected: true, faceDetected: false, lastFaceSeenAt: now - FACE_DEPARTURE_TIMEOUT_MS + 1, now })).toBe(false);
    expect(shouldAutoEnd({ connected: true, faceDetected: false, lastFaceSeenAt: now - FACE_DEPARTURE_TIMEOUT_MS, now })).toBe(true);
    expect(shouldAutoEnd({ connected: true, faceDetected: true, lastFaceSeenAt: 0, now })).toBe(false);
  });

  it("returns a clamped start countdown", () => {
    expect(faceStartCountdown(500)).toBe(1_000);
    expect(faceStartCountdown(2_000)).toBe(0);
  });
});
