import type { VisualStatus } from "@/lib/types";

const RIGHTS_ERROR = /public figure|copyrighted character|right to use|rights and permissions/i;

export function visualTrainingFailure(message?: string | null): {
  status: VisualStatus;
  error: string;
} {
  if (message && RIGHTS_ERROR.test(message)) {
    return {
      status: "failed",
      error: "This portrait cannot be animated because it appears to depict a recognizable public figure or protected character. Upload an original image you have the right to use and try again.",
    };
  }
  return {
    status: "failed",
    error: "Genesis could not train this portrait. Upload a clear, front-facing image you have the right to use and try again.",
  };
}

export function visualSetupFailure(error: unknown): { status: VisualStatus; error: string } {
  const message = error instanceof Error ? error.message : String(error);
  if (/\b402\b|payment required/i.test(message)) {
    return {
      status: "configuration_required",
      error: "Add credits or an active plan to the Genesis visual service, then try again.",
    };
  }
  return {
    status: "failed",
    error: "Genesis visual setup failed. Review the visual service configuration and try again.",
  };
}
