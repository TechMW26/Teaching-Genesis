import { describe, it, expect } from "vitest";
import {
  calculateGlassesPose,
  smoothGlassesPose,
  glassesGeometry,
} from "@/lib/glasses-tracking";
import { DEFAULT_KIOSK_CALIBRATION as calibration } from "@/lib/kiosk-calibration";
const landmarks = () => {
  const p = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  p[33] = { x: 0.3, y: 0.4 };
  p[133] = { x: 0.43, y: 0.4 };
  p[362] = { x: 0.57, y: 0.4 };
  p[263] = { x: 0.7, y: 0.4 };
  p[234] = { x: 0.23, y: 0.43 };
  p[454] = { x: 0.77, y: 0.43 };
  return p;
};
describe("eye-anchored glasses", () => {
  it("anchors both lenses to their eye centres", () => {
    const g = glassesGeometry(
      calculateGlassesPose(landmarks(), 1000, 1000)!,
      calibration,
    );
    expect(g.left.center.x).toBeCloseTo(365);
    expect(g.right.center.x).toBeCloseTo(635);
    expect(g.left.center.y).toBe(400);
  });
  it("follows distance changes instead of locking the first frame size", () => {
    const p = calculateGlassesPose(landmarks(), 1000, 1000)!;
    const q = calculateGlassesPose(landmarks(), 1200, 1200)!;
    let tracked = p;
    for (let i = 0; i < 30; i++) tracked = smoothGlassesPose(tracked, q, 40);
    expect(glassesGeometry(tracked, calibration).left.width).toBeCloseTo(
      glassesGeometry(q, calibration).left.width,
      1,
    );
  });
  it("follows head roll and per-eye perspective", () => {
    const p = landmarks();
    p[133] = { x: 0.41, y: 0.42 };
    p[362] = { x: 0.58, y: 0.45 };
    p[263] = { x: 0.65, y: 0.48 };
    const g = glassesGeometry(
      calculateGlassesPose(p, 1000, 1000)!,
      calibration,
    );
    expect(g.left.rotation).toBeGreaterThan(0);
    expect(g.right.width).toBeLessThan(g.left.width);
  });
  it("reacquires after a jump and handles stream resolution changes", () => {
    const a = calculateGlassesPose(landmarks(), 640, 360)!,
      b = calculateGlassesPose(landmarks(), 1280, 720)!;
    expect(smoothGlassesPose(null, b, 40)).toEqual(b);
    expect(smoothGlassesPose(a, b, 40)).toEqual(b);
    expect(glassesGeometry(b, calibration).left.width).toBeCloseTo(
      glassesGeometry(a, calibration).left.width * 2,
    );
  });
  it("smooths jitter while updating geometry", () => {
    const a = calculateGlassesPose(landmarks(), 1000, 1000)!,
      b = { ...a, leftOuter: { x: a.leftOuter.x + 1, y: a.leftOuter.y } };
    const p = smoothGlassesPose(a, b, 40);
    expect(p.leftOuter.x).toBeGreaterThan(a.leftOuter.x);
    expect(p.leftOuter.x).toBeLessThan(b.leftOuter.x);
  });
  it("validates missing and malformed landmarks", () => {
    expect(calculateGlassesPose([], 1000, 1000)).toBeNull();
    const p = landmarks();
    p[33].x = NaN;
    expect(calculateGlassesPose(p, 1000, 1000)).toBeNull();
  });
  it("applies calibration independently of tracked eye position", () => {
    const p = calculateGlassesPose(landmarks(), 1000, 1000)!;
    const a = glassesGeometry(p, calibration),
      b = glassesGeometry(p, {
        ...calibration,
        glassesScaleX: 125,
        glassesScaleY: 80,
        glassesOffsetX: 10,
        glassesOffsetY: -5,
      });
    expect(b.left.width).toBeCloseTo(a.left.width * 1.25);
    expect(b.left.height).toBeCloseTo(a.left.height * 0.8);
    expect(b.left.center.x - a.left.center.x).toBeCloseTo(40);
    expect(b.left.center.y - a.left.center.y).toBeCloseTo(-20);
  });
});
