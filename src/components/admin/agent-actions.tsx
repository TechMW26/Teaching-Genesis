"use client";

import { Check, Copy, LoaderCircle, Pencil, Power, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function AgentActions({ id, slug, status, imported = false }: { id: string; slug: string; status: string; imported?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState(false);
  const publicUrl = typeof window === "undefined" ? `/kiosk/${slug}` : `${window.location.origin}/kiosk/${slug}`;

  async function toggle() {
    setBusy("status");
    const response = await fetch(`/api/kiosks/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: status === "active" ? "disabled" : "active" }) });
    setBusy("");
    if (response.ok) router.refresh();
  }

  async function remove() {
    const message = imported
      ? "Remove this kiosk from Guruji? The original voice agent and its configuration will remain unchanged."
      : "Delete this kiosk and its provider resources? This cannot be undone.";
    if (!window.confirm(message)) return;
    setBusy("delete");
    const response = await fetch(`/api/kiosks/${id}`, { method: "DELETE" });
    if (response.ok) { router.push("/admin"); router.refresh(); } else setBusy("");
  }

  return <div className="flex flex-wrap gap-2">
    <Link className="button-primary" href={`/admin/agents/${id}/edit`}><Pencil size={16} /> Edit agent</Link>
    <button className="button-secondary" onClick={async () => { await navigator.clipboard.writeText(publicUrl); setCopied(true); window.setTimeout(() => setCopied(false), 1600); }}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy URL"}</button>
    <button className="button-secondary" disabled={Boolean(busy)} onClick={toggle}>{busy === "status" ? <LoaderCircle className="animate-spin" size={16} /> : <Power size={16} />} {status === "active" ? "Disable" : "Publish"}</button>
    <button className="button-secondary text-red-700" disabled={Boolean(busy)} onClick={remove}>{busy === "delete" ? <LoaderCircle className="animate-spin" size={16} /> : <Trash2 size={16} />} Delete</button>
  </div>;
}
