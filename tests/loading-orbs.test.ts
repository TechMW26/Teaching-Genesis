import { describe, expect, it } from "vitest";

import { LOADING_ORB_MATERIALS, LOADING_ORB_OPTIONS } from "@/lib/loading-orbs";

describe("loading orb presets", () => {
  it("keeps the disabled choice and all seven visual materials in sync", () => {
    expect(LOADING_ORB_OPTIONS.map((option) => option.value)).toEqual([
      "off",
      "aurora",
      "ember",
      "toxic",
      "ice",
      "plasma",
      "ghost",
      "daylight",
    ]);
    expect(Object.keys(LOADING_ORB_MATERIALS)).toEqual([
      "aurora",
      "ember",
      "toxic",
      "ice",
      "plasma",
      "ghost",
      "daylight",
    ]);
  });

  it("provides two colors and a glow color for every rendered preset", () => {
    for (const material of Object.values(LOADING_ORB_MATERIALS)) {
      expect(material.colorA).toHaveLength(3);
      expect(material.colorB).toHaveLength(3);
      expect(material.glow).toHaveLength(3);
    }
  });
});
