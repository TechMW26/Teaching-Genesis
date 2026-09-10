import { describe, expect, it } from "vitest";

import { getAvatarCutoutUrl } from "../src/lib/avatar-cutouts";

describe("avatar cutout mapping", () => {
  it.each([
    ["shivaji-maharaj", "/avatars/shivaji-maharaj-full-body-transparent.png"],
    ["rani-laxmi-bai", "/avatars/rani-laxmi-bai-full-body-transparent.png"],
    ["sage-sandipani", "/avatars/sage-sandipani-full-body-transparent.png"],
  ])("maps %s to its frontend-only transparent cutout", (slug, expected) => {
    expect(getAvatarCutoutUrl(slug)).toBe(expected);
  });

  it("does not replace uploaded portraits for unrelated agents", () => {
    expect(getAvatarCutoutUrl("another-agent")).toBeUndefined();
  });
});
