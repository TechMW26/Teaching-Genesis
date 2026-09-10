import { describe, expect, it } from "vitest";

import { visualSetupFailure, visualTrainingFailure } from "../src/lib/visual-errors";

describe("visual setup failures", () => {
  it("keeps payment failures retryable and actionable", () => {
    expect(visualSetupFailure(new Error('Tavus 402: {"message":"Payment required"}'))).toEqual({
      status: "configuration_required",
      error: "Add credits or an active plan to the Genesis visual service, then try again.",
    });
  });

  it("marks other provider failures as failed without exposing provider branding", () => {
    expect(visualSetupFailure(new Error("provider unavailable"))).toEqual({
      status: "failed",
      error: "Genesis visual setup failed. Review the visual service configuration and try again.",
    });
  });
});

describe("visualTrainingFailure", () => {
  it("turns a rights rejection into an actionable Genesis message", () => {
    expect(visualTrainingFailure("The image shows a widely recognizable public figure")).toEqual({
      status: "failed",
      error: "This portrait cannot be animated because it appears to depict a recognizable public figure or protected character. Upload an original image you have the right to use and try again.",
    });
  });

  it("does not expose raw provider errors", () => {
    const failure = visualTrainingFailure("internal provider detail");
    expect(failure.status).toBe("failed");
    expect(failure.error).toContain("Genesis");
    expect(failure.error).not.toContain("provider detail");
  });
});
