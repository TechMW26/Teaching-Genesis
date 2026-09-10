"use client";

import { LoaderCircle, ScanFace } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { VisualStatus } from "@/lib/types";

export function VisualTrainingButton({ kioskId, status }: { kioskId: string; status: VisualStatus }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function configure() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/kiosks/${kioskId}/visual`, { method: "POST" });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error || "Could not configure the visual agent");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not configure the visual agent");
    } finally {
      setBusy(false);
    }
  }

  return <div className="mt-4">
    <button className="button-secondary w-full" type="button" disabled={busy} onClick={configure}>
      {busy ? <LoaderCircle className="animate-spin" size={16} /> : <ScanFace size={16} />}
      {busy
        ? "Checking visual…"
        : status === "training"
          ? "Check visual status"
          : status === "failed"
            ? "Retry visual training"
            : "Configure visual agent"}
    </button>
    {error && <p className="mt-2 text-sm leading-5 text-red-700">{error}</p>}
  </div>;
}
