"use client";

import { Check, Download, LoaderCircle, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export type ExistingAgent = {
  agentId: string;
  name: string;
  tags: string[];
  createdAt?: string;
  imported: boolean;
  kioskId?: string;
};

export function ImportAgents({ initialAgents, initialError = "" }: { initialAgents: ExistingAgent[]; initialError?: string }) {
  const router = useRouter();
  const [agents, setAgents] = useState<ExistingAgent[]>(initialAgents);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState(initialError);
  const pending = useMemo(() => agents.filter((agent) => !agent.imported), [agents]);

  async function load() {
    try {
      const response = await fetch("/api/import/elevenlabs", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load existing agents");
      setAgents(body.agents || []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load existing agents");
    } finally { setLoading(false); }
  }

  function refresh() {
    setLoading(true); setError(""); void load();
  }

  async function importAll() {
    setImporting(true); setError("");
    try {
      const response = await fetch("/api/import/elevenlabs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentIds: pending.map((agent) => agent.agentId) }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Agent import failed");
      await load();
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Agent import failed");
    } finally { setImporting(false); }
  }

  return <section className="card mt-8 p-5 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="label">Existing agents</p><h2 className="text-xl font-black tracking-[-.035em]">Import configured agents</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-black/45">Read-only migration copies the current configuration into Guruji and links the existing agent ID. No source settings are changed.</p></div>
      <button className="button-secondary" onClick={refresh} disabled={loading || importing}><RefreshCw className={loading ? "animate-spin" : ""} size={16} /> Refresh</button>
    </div>
    {error && <p className="mt-5 rounded-xl bg-amber-100 p-3 text-sm text-amber-900">{error}</p>}
    {loading ? <div className="mt-5 flex items-center gap-2 text-sm text-black/45"><LoaderCircle className="animate-spin" size={16} /> Checking existing agents…</div> : agents.length > 0 ? <div className="mt-5 grid gap-2">{agents.map((agent) => <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/8 bg-white/45 px-4 py-3" key={agent.agentId}><div className="min-w-0"><p className="font-bold">{agent.name}</p><p className="mt-0.5 truncate font-mono text-[11px] text-black/40">{agent.agentId}</p></div><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-black uppercase ${agent.imported ? "bg-[#d9ff7d] text-[#334700]" : "bg-black/6 text-black/50"}`}>{agent.imported && <Check size={12} />}{agent.imported ? "Imported" : "Ready"}</span></div>)}</div> : !error && <p className="mt-5 text-sm text-black/45">No existing agents were found.</p>}
    {pending.length > 0 && <button className="button-primary mt-5" disabled={importing} onClick={importAll}>{importing ? <LoaderCircle className="animate-spin" size={16} /> : <Download size={16} />} {importing ? "Importing configurations…" : `Import ${pending.length} agent${pending.length === 1 ? "" : "s"}`}</button>}
  </section>;
}
