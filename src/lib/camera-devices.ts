"use client";

function isBuiltInCamera(label: string): boolean {
  const normalized = label.toLocaleLowerCase();
  return normalized.includes("facetime")
    || normalized.includes("built-in")
    || normalized.includes("built in")
    || normalized.includes("integrated");
}

async function enumerateCameras(): Promise<MediaDeviceInfo[]> {
  let devices = (await navigator.mediaDevices.enumerateDevices())
    .filter((device) => device.kind === "videoinput");

  if (devices.some((device) => !device.label)) {
    try {
      const permissionStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      permissionStream.getTracks().forEach((track) => track.stop());
      devices = (await navigator.mediaDevices.enumerateDevices())
        .filter((device) => device.kind === "videoinput");
    } catch {
      // The actual camera request reports the actionable permission error.
    }
  }

  return [...devices].sort((left, right) =>
    Number(isBuiltInCamera(left.label)) - Number(isBuiltInCamera(right.label)),
  );
}

export async function resolveCameraDeviceId(selector?: string | null): Promise<string | null> {
  if (!navigator.mediaDevices?.enumerateDevices) return null;
  const devices = await enumerateCameras();
  const requested = selector?.trim();
  if (!requested) return devices[0]?.deviceId ?? null;

  const indexMatch = requested.match(/^index:(\d+)$/i);
  if (indexMatch) return devices[Number(indexMatch[1])]?.deviceId ?? null;

  const normalized = requested.toLocaleLowerCase();
  return devices.find((device) => device.deviceId === requested)?.deviceId
    ?? devices.find((device) => device.label.toLocaleLowerCase() === normalized)?.deviceId
    ?? devices.find((device) => device.label.toLocaleLowerCase().includes(normalized))?.deviceId
    ?? null;
}

export type DisplayCameraRole = "front" | "rear";

export function getDisplayCameraSelector(role: DisplayCameraRole): string {
  if (typeof window !== "undefined") {
    const requested = new URLSearchParams(window.location.search).get("camera")?.trim();
    if (requested && !/^index:\d+$/i.test(requested)) return requested;
  }
  return role === "front" ? "index:0" : "index:1";
}
