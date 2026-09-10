import { describe, expect, it } from "vitest";

import {
  calculateFacePose,
  calculateFilterLayout,
  FILTER_PROFILES,
  rescaleLockedFacePose,
  stabilizeFacePose,
} from "@/components/kiosk/face-ar-filter-canvas";

const landmark = (x = 0.5, y = 0.5) => ({ x, y, z: 0, visibility: 1 });

describe("calculateFacePose", () => {
  it("derives stable canvas anchors from the MediaPipe face mesh", () => {
    const points = Array.from({ length: 478 }, () => landmark());
    points[234] = landmark(0.3, 0.4);
    points[454] = landmark(0.7, 0.4);
    points[10] = landmark(0.5, 0.2);
    points[152] = landmark(0.5, 0.8);
    points[33] = landmark(0.35, 0.35);
    points[263] = landmark(0.65, 0.38);
    points[61] = landmark(0.42, 0.5);
    points[291] = landmark(0.58, 0.5);
    points[13] = landmark(0.5, 0.49);
    points[14] = landmark(0.5, 0.52);
    points[172] = landmark(0.34, 0.66);
    points[397] = landmark(0.66, 0.66);
    points[1] = landmark(0.55, 0.4);

    expect(calculateFacePose(points, 1_000, 1_000)).toMatchObject({
      centerX: 500,
      faceTopY: 200,
      faceWidth: 400,
      faceHeight: 600,
      mouthX: 500,
      mouthY: 505,
      mouthWidth: 160,
      mouthWidthRatio: 0.4,
      chinX: 500,
      chinY: 800,
      jawWidth: 320,
      jawOpenRatio: 0.05,
      yaw: 0.125,
    });
  });

  it("ignores incomplete landmark frames", () => {
    expect(calculateFacePose([landmark()], 1_000, 1_000)).toBeNull();
  });

  it("follows face movement while damping small landmark jitter and sudden jumps", () => {
    const previous = {
      centerX: 400,
      faceTopY: 180,
      faceWidth: 380,
      faceHeight: 580,
      mouthX: 400,
      mouthY: 480,
      mouthWidth: 150,
      mouthWidthRatio: 0.39,
      chinX: 400,
      chinY: 760,
      jawWidth: 300,
      jawOpenRatio: 0.02,
      roll: 0,
      yaw: 0,
    };
    const next = {
      ...previous,
      centerX: 520,
      faceTopY: 230,
      faceWidth: 420,
      faceHeight: 620,
      mouthX: 525,
      mouthY: 540,
      mouthWidth: 170,
      chinX: 530,
      chinY: 840,
      jawWidth: 340,
      jawOpenRatio: 0.08,
      roll: 0.12,
      yaw: 0.16,
    };

    const stabilized = stabilizeFacePose(previous, next);
    expect(stabilized.centerX).toBeGreaterThan(previous.centerX);
    expect(stabilized.centerX).toBeLessThan(next.centerX);
    expect(stabilized.faceTopY).toBeGreaterThan(previous.faceTopY);
    expect(stabilized.faceTopY).toBeLessThan(next.faceTopY);
    expect(stabilized.mouthX - previous.mouthX).toBeCloseTo(stabilized.centerX - previous.centerX);
    expect(stabilized.mouthY - previous.mouthY).toBeCloseTo(stabilized.faceTopY - previous.faceTopY);
    expect(stabilized.chinX - previous.chinX).toBeCloseTo(stabilized.centerX - previous.centerX);
    expect(stabilized.chinY - previous.chinY).toBeCloseTo(stabilized.faceTopY - previous.faceTopY);
    expect(stabilized.centerX - previous.centerX).toBeLessThanOrEqual(previous.faceWidth * 0.04);
    expect(stabilized.roll).toBeGreaterThan(previous.roll);
    expect(stabilized.roll).toBeLessThan(next.roll);
    expect(stabilized.faceWidth).toBe(previous.faceWidth);
    expect(stabilized.faceHeight).toBe(previous.faceHeight);
    expect(stabilized.mouthWidth).toBe(previous.mouthWidth);
    expect(stabilized.mouthWidthRatio).toBe(previous.mouthWidthRatio);
    expect(stabilized.jawWidth).toBe(previous.jawWidth);
  });

  it("keeps every filter layer the same size while the face moves and changes expression", () => {
    const firstPose = {
      centerX: 400,
      faceTopY: 180,
      faceWidth: 380,
      faceHeight: 580,
      mouthX: 400,
      mouthY: 480,
      mouthWidth: 150,
      mouthWidthRatio: 0.39,
      chinX: 400,
      chinY: 760,
      jawWidth: 300,
      jawOpenRatio: 0.02,
      roll: 0,
      yaw: 0,
    };
    const movingPose = stabilizeFacePose(firstPose, {
      ...firstPose,
      centerX: 520,
      faceTopY: 230,
      faceWidth: 440,
      faceHeight: 650,
      mouthX: 525,
      mouthY: 540,
      mouthWidth: 190,
      mouthWidthRatio: 0.5,
      chinX: 530,
      chinY: 840,
      jawWidth: 360,
      jawOpenRatio: 0.18,
      roll: 0.12,
      yaw: 0.2,
    });
    const baseline = calculateFilterLayout("sandipani", firstPose);
    const moving = calculateFilterLayout("sandipani", movingPose);

    expect(moving.head?.renderedWidth).toBe(baseline.head?.renderedWidth);
    expect(moving.head?.renderedHeight).toBe(baseline.head?.renderedHeight);
    expect(moving.moustache?.renderedWidth).toBe(baseline.moustache?.renderedWidth);
    expect(moving.moustache?.renderedHeight).toBe(baseline.moustache?.renderedHeight);
    expect(moving.beard.renderedWidth).toBe(baseline.beard.renderedWidth);
    expect(moving.beard.renderedHeight).toBe(baseline.beard.renderedHeight);
  });

  it("preserves the locked visual size when the Tavus stream resolution changes", () => {
    const initialPose = {
      centerX: 320,
      faceTopY: 60,
      faceWidth: 240,
      faceHeight: 300,
      mouthX: 320,
      mouthY: 220,
      mouthWidth: 96,
      mouthWidthRatio: 0.4,
      chinX: 320,
      chinY: 360,
      jawWidth: 192,
      jawOpenRatio: 0.04,
      roll: 0,
      yaw: 0,
    };
    const resizedPose = rescaleLockedFacePose(initialPose, 640, 360, 1280, 720);

    expect(resizedPose).toMatchObject({
      centerX: 640,
      faceTopY: 120,
      faceWidth: 480,
      faceHeight: 600,
      mouthX: 640,
      mouthY: 440,
      mouthWidth: 192,
      mouthWidthRatio: 0.4,
      chinX: 640,
      chinY: 720,
      jawWidth: 384,
    });

    const initialLayout = calculateFilterLayout("shivaji", initialPose);
    const resizedLayout = calculateFilterLayout("shivaji", resizedPose!);
    expect(resizedLayout.beard.renderedWidth / 1280).toBeCloseTo(initialLayout.beard.renderedWidth / 640);
    expect(resizedLayout.beard.renderedHeight / 720).toBeCloseTo(initialLayout.beard.renderedHeight / 360);
  });

  it("uses only facial hair for Shivaji and never adds a turban layer", () => {
    const layout = calculateFilterLayout("shivaji", {
      centerX: 500,
      faceTopY: 200,
      faceWidth: 400,
      faceHeight: 600,
      mouthX: 500,
      mouthY: 505,
      mouthWidth: 160,
      mouthWidthRatio: 0.4,
      chinX: 500,
      chinY: 800,
      jawWidth: 320,
      jawOpenRatio: 0.05,
      roll: 0,
      yaw: 0,
    });

    expect(FILTER_PROFILES.shivaji.head).toBeUndefined();
    expect(layout.head).toBeUndefined();
    expect(FILTER_PROFILES.shivaji.moustache).toBeUndefined();
    expect(layout.moustache).toBeUndefined();
    expect(layout.beard.imageUrl).toBe("/face-filters/shivaji-beard.png");
    expect(layout.beard.centerX).toBe(500);
    expect(layout.beard.renderedWidth).toBeGreaterThan(400);
  });

  it("applies the persisted beard geometry independently of face tracking", () => {
    const pose = {
      centerX: 500,
      faceTopY: 200,
      faceWidth: 400,
      faceHeight: 600,
      mouthX: 500,
      mouthY: 505,
      mouthWidth: 160,
      mouthWidthRatio: 0.4,
      chinX: 500,
      chinY: 800,
      jawWidth: 320,
      jawOpenRatio: 0,
      roll: 0,
      yaw: 0,
    };
    const baseline = calculateFilterLayout("shivaji", pose);
    const adjusted = calculateFilterLayout("shivaji", pose, {
      hairScaleX: 100,
      hairScaleY: 100,
      hairOffsetX: 0,
      hairOffsetY: 0,
      moustacheScaleX: 100,
      moustacheScaleY: 100,
      moustacheOffsetX: 0,
      moustacheOffsetY: 0,
      beardScaleX: 125,
      beardScaleY: 80,
      beardOffsetX: -10,
      beardOffsetY: 12,
    });

    expect(adjusted.beard.renderedWidth).toBe(baseline.beard.renderedWidth * 1.25);
    expect(adjusted.beard.renderedHeight).toBe(baseline.beard.renderedHeight * 0.8);
    expect(adjusted.beard.centerX).toBe(baseline.beard.centerX - 40);
    expect(adjusted.beard.centerY - adjusted.beard.renderedHeight / 2).toBe(
      baseline.beard.centerY - baseline.beard.renderedHeight / 2 + 72,
    );
  });

  it("keeps the Sandipani beard root fixed to the mouth anchor", () => {
    const pose = {
      centerX: 500,
      faceTopY: 200,
      faceWidth: 400,
      faceHeight: 600,
      mouthX: 500,
      mouthY: 505,
      mouthWidth: 160,
      mouthWidthRatio: 0.4,
      chinX: 500,
      chinY: 800,
      jawWidth: 320,
      jawOpenRatio: 0,
      roll: 0,
      yaw: 0,
    };
    const baseline = calculateFilterLayout("sandipani", pose);
    const expressive = calculateFilterLayout("sandipani", {
      ...pose,
      chinX: 570,
      chinY: 860,
      jawOpenRatio: 0.18,
      yaw: 0.2,
    });

    expect(expressive.beard.centerX).toBe(baseline.beard.centerX);
    expect(expressive.beard.centerY - expressive.beard.renderedHeight / 2).toBe(
      baseline.beard.centerY - baseline.beard.renderedHeight / 2,
    );
  });

  it("calibrates Sandipani hair and moustache independently", () => {
    const pose = {
      centerX: 500,
      faceTopY: 200,
      faceWidth: 400,
      faceHeight: 600,
      mouthX: 500,
      mouthY: 505,
      mouthWidth: 160,
      mouthWidthRatio: 0.4,
      chinX: 500,
      chinY: 800,
      jawWidth: 320,
      jawOpenRatio: 0,
      roll: 0,
      yaw: 0,
    };
    const baseline = calculateFilterLayout("sandipani", pose);
    const adjusted = calculateFilterLayout("sandipani", pose, {
      hairScaleX: 120.5,
      hairScaleY: 92.5,
      hairOffsetX: 1.5,
      hairOffsetY: -2.5,
      moustacheScaleX: 87.5,
      moustacheScaleY: 110.5,
      moustacheOffsetX: -1.5,
      moustacheOffsetY: 2.5,
      beardScaleX: 100,
      beardScaleY: 100,
      beardOffsetX: 0,
      beardOffsetY: 0,
    });

    expect(adjusted.head?.renderedWidth).toBeCloseTo((baseline.head?.renderedWidth ?? 0) * 1.205);
    expect(adjusted.head?.renderedHeight).toBeCloseTo((baseline.head?.renderedHeight ?? 0) * 0.925);
    expect(adjusted.moustache?.renderedWidth).toBeCloseTo((baseline.moustache?.renderedWidth ?? 0) * 0.875);
    expect(adjusted.moustache?.renderedHeight).toBeCloseTo((baseline.moustache?.renderedHeight ?? 0) * 1.105);
    expect(adjusted.moustache?.centerX).toBe((baseline.moustache?.centerX ?? 0) - 6);
    expect(adjusted.moustache?.centerY).toBe((baseline.moustache?.centerY ?? 0) + 15);
    expect(adjusted.beard).toEqual(baseline.beard);
  });
});
