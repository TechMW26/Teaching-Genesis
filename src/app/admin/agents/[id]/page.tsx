/* Provider-hosted portraits are intentionally rendered without Next's proxy. */
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Bot, BrainCircuit, Globe2, Mic2, ScanFace } from "lucide-react";
import { notFound } from "next/navigation";

import { AgentActions } from "@/components/admin/agent-actions";
import { VisualTrainingButton } from "@/components/admin/visual-training-button";
import { getAvatarCutoutUrl } from "@/lib/avatar-cutouts";
import { formatModelName } from "@/lib/model-names";
import { getKiosk } from "@/lib/repositories/kiosks";

type PageProps = { params: Promise<{ id: string }> };

export default async function AgentDetailPage({ params }: PageProps) {
  let kiosk;
  try { kiosk = await getKiosk((await params).id); } catch { return <main className="p-9"><p>Guruji data services are not configured. Complete the private environment setup and reload.</p></main>; }
  if (!kiosk) notFound();
  const fullPipeline = kiosk.visual.pipelineMode === "full";
  const llmId = fullPipeline ? kiosk.visual.llmModel || "tavus-gemma-4" : kiosk.elevenLabs.llm;
  const speechId = fullPipeline ? "eleven_v3_conversational" : kiosk.elevenLabs.ttsModelId;
  const portraitUrl = getAvatarCutoutUrl(kiosk.slug) || kiosk.visual.imageUrl;
  return <main className="px-5 py-8 sm:px-9 sm:py-10"><div className="mx-auto max-w-7xl">
    <Link className="inline-flex items-center gap-2 text-sm font-bold text-black/50 hover:text-black" href="/admin"><ArrowLeft size={16} /> All agents</Link>
    <div className="mt-7 flex flex-wrap items-end justify-between gap-5"><div><div className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-black uppercase ${kiosk.status === "active" ? "bg-[#d9ff7d] text-[#334700]" : "bg-black/10"}`}>{kiosk.status}</span>{kiosk.elevenLabs.source === "imported" && <span className="rounded-full bg-black/6 px-2.5 py-1 text-xs font-black uppercase text-black/50">Imported</span>}<span className="text-xs text-black/35">/kiosk/{kiosk.slug}</span></div><h1 className="mt-3 text-4xl font-black tracking-[-.055em] sm:text-5xl">{kiosk.name}</h1><p className="mt-3 max-w-2xl text-black/50">{kiosk.description || "No description provided."}</p></div><AgentActions id={kiosk.id} slug={kiosk.slug} status={kiosk.status} imported={kiosk.elevenLabs.source === "imported"} /></div>
    <div className="mt-10 grid gap-6 lg:grid-cols-[350px_1fr]">
      <section className="card overflow-hidden"><div className="aspect-[4/5] bg-[#121510]">{portraitUrl ? <img src={portraitUrl} alt={kiosk.name} className="h-full w-full object-contain object-bottom" /> : <div className="grid h-full place-items-center text-white/20"><Bot size={60} /></div>}</div><div className="p-6"><div className="flex items-center justify-between"><span className="label !mb-0">Visual status</span><span className="rounded-full bg-black/5 px-2.5 py-1 text-xs font-bold capitalize">{kiosk.visual.status.replaceAll("_", " ")}</span></div>{kiosk.visual.error && <p className="mt-3 text-sm leading-6 text-red-700">{kiosk.visual.error}</p>}{kiosk.visual.imageUrl && kiosk.visual.status !== "ready" && <VisualTrainingButton kioskId={kiosk.id} status={kiosk.visual.status} />}{kiosk.status === "active" && <div className="mt-5 grid gap-2"><Link className="button-primary w-full" target="_blank" href={`/kiosk/${kiosk.slug}`}>Open front screen <ArrowUpRight size={16} /></Link><Link className="button-secondary w-full" target="_blank" href={`/kiosk/${kiosk.slug}/back`}>Open rear screen <ArrowUpRight size={16} /></Link></div>}</div></section>
      <div className="grid content-start gap-5 sm:grid-cols-2">
        <Info icon={BrainCircuit} label="LLM model" value={formatModelName(llmId.replace(/^tavus-/, ""))} detail={`API ID: ${llmId} · ${kiosk.elevenLabs.systemPrompt}`} />
        <Info icon={Mic2} label="Voice & speech model" value={kiosk.elevenLabs.voiceName || "Custom voice"} detail={fullPipeline ? `Voice API ID: ${kiosk.elevenLabs.voiceId} · ElevenLabs via Guruji · ${formatModelName(speechId)} · Speech API ID: ${speechId}` : `Voice API ID: ${kiosk.elevenLabs.voiceId} · ${formatModelName(speechId)} · Model API ID: ${speechId}`} />
        <Info icon={Globe2} label="Language" value={kiosk.elevenLabs.language.toUpperCase()} detail={kiosk.elevenLabs.firstMessage} />
        <Info icon={ScanFace} label="Knowledge" value={`${kiosk.elevenLabs.knowledgeBase.length} source${kiosk.elevenLabs.knowledgeBase.length === 1 ? "" : "s"}`} detail={kiosk.elevenLabs.knowledgeBase.map((item) => item.name).join(", ") || "No knowledge document attached"} />
      </div>
    </div>
  </div></main>;
}

function Info({ icon: Icon, label, value, detail }: { icon: typeof BrainCircuit; label: string; value: string; detail: string }) { return <section className="card min-h-56 p-6"><Icon className="text-black/35" /><p className="label mt-8">{label}</p><h2 className="break-words text-xl font-black tracking-[-.03em]">{value}</h2><p className="mt-3 line-clamp-4 text-sm leading-6 text-black/45">{detail}</p></section>; }
