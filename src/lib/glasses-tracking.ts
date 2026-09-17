import type { KioskCalibration } from "./types";
export type Point = { x: number; y: number };
export type GlassesPose = {
  leftOuter: Point;
  leftInner: Point;
  rightInner: Point;
  rightOuter: Point;
  leftTemple: Point;
  rightTemple: Point;
};
const indices = {
  leftOuter: 33,
  leftInner: 133,
  rightInner: 362,
  rightOuter: 263,
  leftTemple: 234,
  rightTemple: 454,
} as const;
export function calculateGlassesPose(
  landmarks: Point[],
  width: number,
  height: number,
): GlassesPose | null {
  if (landmarks.length < 455 || width <= 0 || height <= 0) return null;
  const pose = {} as GlassesPose;
  for (const key of Object.keys(indices) as (keyof GlassesPose)[]) {
    const p = landmarks[indices[key]];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    pose[key] = { x: p.x * width, y: p.y * height };
  }
  if (
    Math.hypot(
      pose.rightOuter.x - pose.leftOuter.x,
      pose.rightOuter.y - pose.leftOuter.y,
    ) < 6
  )
    return null;
  return pose;
}
export function smoothGlassesPose(
  previous: GlassesPose | null,
  next: GlassesPose,
  elapsedMs: number,
): GlassesPose {
  if (!previous) return next;
  const span = Math.hypot(
    next.rightOuter.x - next.leftOuter.x,
    next.rightOuter.y - next.leftOuter.y,
  );
  const movement =
    Math.hypot(
      next.leftOuter.x - previous.leftOuter.x,
      next.leftOuter.y - previous.leftOuter.y,
    ) / span;
  // Reacquire large jumps immediately; small movement gets time-based smoothing.
  const alpha =
    movement > 0.3
      ? 1
      : 1 - Math.exp(-Math.max(1, elapsedMs) / (movement > 0.03 ? 28 : 55));
  const result = {} as GlassesPose;
  for (const key of Object.keys(indices) as (keyof GlassesPose)[])
    result[key] = {
      x: previous[key].x + (next[key].x - previous[key].x) * alpha,
      y: previous[key].y + (next[key].y - previous[key].y) * alpha,
    };
  return result;
}
export function glassesGeometry(
  pose: GlassesPose,
  calibration: Pick<
    KioskCalibration,
    "glassesScaleX" | "glassesScaleY" | "glassesOffsetX" | "glassesOffsetY"
  >,
) {
  const span = Math.hypot(
    pose.rightOuter.x - pose.leftOuter.x,
    pose.rightOuter.y - pose.leftOuter.y,
  );
  const roll = Math.atan2(
    pose.rightOuter.y - pose.leftOuter.y,
    pose.rightOuter.x - pose.leftOuter.x,
  );
  const dx = (span * calibration.glassesOffsetX) / 100,
    dy = (span * calibration.glassesOffsetY) / 100;
  const move = (p: Point) => ({
    x: p.x + dx * Math.cos(roll) - dy * Math.sin(roll),
    y: p.y + dx * Math.sin(roll) + dy * Math.cos(roll),
  });
  const lens = (a: Point, b: Point) => ({
    center: move({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
    width:
      (Math.hypot(b.x - a.x, b.y - a.y) * 1.48 * calibration.glassesScaleX) /
      100,
    height: (span * 0.245 * calibration.glassesScaleY) / 100,
    rotation: Math.atan2(b.y - a.y, b.x - a.x),
  });
  return {
    left: lens(pose.leftOuter, pose.leftInner),
    right: lens(pose.rightInner, pose.rightOuter),
    leftTemple: move(pose.leftTemple),
    rightTemple: move(pose.rightTemple),
    stroke: Math.max(1, span * 0.018),
  };
}
