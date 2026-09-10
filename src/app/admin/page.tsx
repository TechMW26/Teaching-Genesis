/* Provider-hosted portraits are intentionally rendered without Next's proxy. */
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowUpRight, Bot, CircleAlert, Clock3, Plus, Radio } from "lucide-react";

import { ImportAgents, type ExistingAgent } from "@/components/admin/import-agents";
import { getAvatarCutoutUrl } from "@/lib/avatar-cutouts";
import { listElevenAgents } from "@/lib/elevenlabs";
import { listKiosks } from "@/lib/repositories/kiosks";

function StatusPill({ status }: { status: string }) {
  const active = status === "active" || status === "ready";
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider ${active ? "bg-[#d9ff7d] text-[#334700]" : "bg-black/6 text-black/55"}`}><span className={`size-1.5 rounded-full ${active ? "bg-[#5f8500]" : "bg-black/35"}`} />{status.replaceAll("_", " ")}</span>;
}

export default async function AdminPage() {
  let kiosks = [] as Awaited<ReturnType<typeof listKiosks>>;
  let configurationError = "";
  try { kiosks = await listKiosks(); } catch { configurationError = "Guruji data services are not configured"; }
  let existingAgents: ExistingAgent[] = [];
  let importError = "";
  try {
    const agents = await listElevenAgents();
    existingAgents = agents.map((agent) => {
      const kiosk = kiosks.find((item) => item.elevenLabs.agentId === agent.agent_id);
      return {
        agentId: agent.agent_id,
        name: agent.name,
        tags: agent.tags || [],
        createdAt: agent.created_at_unix_secs ? new Date(agent.created_at_unix_secs * 1000).toISOString() : undefined,
        imported: Boolean(kiosk),
        kioskId: kiosk?.id,
      };
    });
  } catch {
    importError = "Connect Guruji voice credentials to load and import existing agents.";
  }

  return <main className="px-5 py-8 sm:px-9 sm:py-10">
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div><p className="text-xs font-black uppercase tracking-[.16em] text-black/40">Your fleet</p><h1 className="mt-2 text-4xl font-black tracking-[-.055em] sm:text-5xl">Kiosk agents</h1><p className="mt-3 text-black/50">Create, publish and monitor every embodied agent.</p></div>
        <Link className="button-primary" href="/admin/agents/new"><Plus size={17} /> New agent</Link>
      </div>

      <ImportAgents initialAgents={existingAgents} initialError={importError} />

      {configurationError && <div className="mt-8 flex gap-3 rounded-2xl border border-amber-900/15 bg-amber-100/65 p-5 text-amber-950"><CircleAlert className="mt-0.5 shrink-0" size={20} /><div><p className="font-bold">Guruji setup required</p><p className="mt-1 text-sm opacity-70">{configurationError}. Complete the private environment setup described in the project guide.</p></div></div>}

      {!configurationError && kiosks.length === 0 && <section className="card mt-10 grid min-h-96 place-items-center p-8 text-center"><div><span className="mx-auto grid size-16 place-items-center rounded-full bg-[#dfff91]"><Bot size={27} /></span><h2 className="mt-6 text-2xl font-black tracking-[-.04em]">No agents yet</h2><p className="mx-auto mt-2 max-w-sm leading-7 text-black/50">Your first kiosk can be configured and published in a few minutes.</p><Link href="/admin/agents/new" className="button-primary mt-6">Build the first one <ArrowUpRight size={16} /></Link></div></section>}

      {kiosks.length > 0 && <div className="mt-9 grid gap-5 xl:grid-cols-2">{kiosks.map((kiosk) => <Link key={kiosk.id} href={`/admin/agents/${kiosk.id}`} className="card group grid grid-cols-[96px_1fr] gap-5 p-4 transition hover:-translate-y-0.5 hover:shadow-xl sm:grid-cols-[128px_1fr]">
        <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-[#171a14]">{getAvatarCutoutUrl(kiosk.slug) || kiosk.visual.imageUrl ? <img className="h-full w-full object-contain object-bottom" src={getAvatarCutoutUrl(kiosk.slug) || kiosk.visual.imageUrl} alt="" /> : <span className="grid h-full place-items-center text-white/30"><Bot /></span>}<span className="absolute bottom-2 left-2 rounded-full bg-black/70 p-1.5 text-[#c8ff45]"><Radio size={13} /></span></div>
        <div className="min-w-0 py-2"><div className="flex items-center justify-between gap-3"><StatusPill status={kiosk.status} /><ArrowUpRight className="text-black/25 transition group-hover:text-black" size={18} /></div><h2 className="mt-5 truncate text-2xl font-black tracking-[-.04em]">{kiosk.name}</h2><p className="mt-1 truncate text-sm text-black/45">/kiosk/{kiosk.slug}</p><div className="mt-5 flex flex-wrap gap-2"><StatusPill status={kiosk.visual.status} /><span className="inline-flex items-center gap-1 text-xs font-semibold text-black/40"><Clock3 size={13} /> {new Date(kiosk.createdAt).toLocaleDateString()}</span></div></div>
      </Link>)}</div>}
    </div>
  </main>;
}
