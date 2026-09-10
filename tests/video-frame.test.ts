import { describe, expect, it } from "vitest";

import { hasVisibleVideoContent } from "@/lib/video-frame";

function pixels(count: number, color: readonly [number, number, number, number]) {
  return new Uint8ClampedArray(Array.from({ length: count }, () => color).flat());
}

describe("hasVisibleVideoContent", () => {
  it("rejects empty and black provider placeholder frames", () => {
    expect(hasVisibleVideoContent(new Uint8ClampedArray())).toBe(false);
    expect(hasVisibleVideoContent(pixels(256, [0, 0, 0, 255]))).toBe(false);
    expect(hasVisibleVideoContent(pixels(256, [12, 12, 12, 255]))).toBe(false);
  });

  it("accepts chroma and dark-background avatar frames with visible subject pixels", () => {
    expect(hasVisibleVideoContent(pixels(256, [0, 220, 30, 255]))).toBe(true);
    const darkFrame = pixels(256, [0, 0, 0, 255]);
    for (let index = 0; index < 12 * 4; index += 4) {
      darkFrame[index] = 174;
      darkFrame[index + 1] = 108;
      darkFrame[index + 2] = 72;
    }
    expect(hasVisibleVideoContent(darkFrame)).toBe(true);
  });
});
