"use client";

/* Local blob previews cannot use the Next image optimizer. */
/* eslint-disable @next/next/no-img-element */

import { TEACHER_PROMPT } from "@/lib/platform/teacher-prompt";
import { upload } from "@vercel/blob/client";
import { ArrowRight, Check, ImagePlus, LoaderCircle, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { VoiceCombobox, type VoiceOption } from "@/components/admin/voice-combobox";
import type { KioskAgent } from "@/lib/types";

type Voice = VoiceOption;
type Model = { model_id: string; name: string; description?: string };
type LlmModel = {
  model_id: string;
  name: string;
  deprecated?: boolean;
  warning?: boolean;
  replacement_model_id?: string;
};

const DEFAULT_LLM_MODELS: LlmModel[] = [
  { model_id: "tavus-gemma-4", name: "Gemma 4" },
  { model_id: "tavus-gpt-5.6-sol", name: "GPT-5.6 Sol" },
  { model_id: "tavus-gpt-5.6-terra", name: "GPT-5.6 Terra" },
  { model_id: "tavus-gemini-2.5-flash", name: "Gemini 2.5 Flash" },
];
const DEFAULT_SPEECH_MODELS = [
  { model_id: "eleven_v3_conversational", name: "Eleven v3 Conversational through Guruji" },
];
const LANGUAGES = [["en", "English"], ["hi", "Hindi"], ["es", "Spanish"], ["fr", "French"], ["de", "German"], ["ar", "Arabic"], ["ja", "Japanese"]];

function slugify(value: string) { return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60); }

export function CreateAgentForm({ agent }: { agent?: KioskAgent } = {}) {
  const router = useRouter();
  const editing = Boolean(agent);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<Voice | undefined>(() => agent ? {
    voice_id: agent.visual.tavusVoiceId || (agent.visual.pipelineMode === "full" ? agent.elevenLabs.voiceId : ""),
    name: agent.visual.pipelineMode === "full" ? agent.elevenLabs.voiceName || agent.visual.tavusVoiceId || "Selected voice" : "",
  } : undefined);
  const [voiceHasMore, setVoiceHasMore] = useState(false);
  const [voiceNextPageToken, setVoiceNextPageToken] = useState("");
  const [llms, setLlms] = useState<LlmModel[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [catalogError, setCatalogError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogFetchedAt, setCatalogFetchedAt] = useState("");
  const [name, setName] = useState(agent?.name || "");
  const [slug, setSlug] = useState(agent?.slug || "");
  const [slugTouched, setSlugTouched] = useState(Boolean(agent));
  const [image, setImage] = useState<File>();
  const [error, setError] = useState("");
  const [stage, setStage] = useState("");
  const preview = useMemo(() => image ? URL.createObjectURL(image) : agent?.visual.imageUrl || "", [agent?.visual, image]);
  const llmOptions = useMemo(() => {
    const options = llms.length ? llms : DEFAULT_LLM_MODELS;
    const selectedModel = agent?.visual.llmModel || (agent?.visual.pipelineMode === "full" ? agent.elevenLabs.llm : "tavus-gemma-4");
    return agent && selectedModel && !options.some((model) => model.model_id === selectedModel)
      ? [{ model_id: selectedModel, name: selectedModel }, ...options]
      : options;
  }, [agent, llms]);
  const speechOptions = useMemo(() => {
    const options = models.length ? models : DEFAULT_SPEECH_MODELS;
    const selectedModel = agent?.elevenLabs.ttsModelId || "eleven_v3_conversational";
    return agent && !options.some((model) => model.model_id === selectedModel)
      ? [{ model_id: selectedModel, name: selectedModel }, ...options]
      : options;
  }, [agent, models]);

  useEffect(() => { fetch("/api/catalog/tavus").then(async (response) => {
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Could not load the Guruji catalog");
    setVoices(body.voices || []); setVoiceHasMore(Boolean(body.voiceHasMore)); setVoiceNextPageToken(body.voiceNextPageToken || ""); setLlms(body.llms || []); setModels(body.speechModels || []);
    setCatalogFetchedAt(body.fetchedAt || new Date().toISOString());
  }).catch((reason) => setCatalogError(reason.message)).finally(() => setCatalogLoading(false)); }, []);

  function onName(event: ChangeEvent<HTMLInputElement>) { setName(event.target.value); if (!slugTouched) setSlug(slugify(event.target.value)); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    const form = new FormData(event.currentTarget);
    try {
      if (!form.get("voiceId")) throw new Error("Choose a voice before publishing");
      let imageUrl: string | undefined;
      if (image) {
        setStage("Uploading portrait…");
        const blob = await upload(`avatars/${image.name}`, image, { access: "public", handleUploadUrl: "/api/uploads/avatar" });
        imageUrl = blob.url;
      }
      setStage(editing ? "Saving Guruji agent…" : "Creating Guruji agent…");
      const payload = {
        name, slug, description: form.get("description"), language: form.get("language"), llm: form.get("llm"),
        voiceId: form.get("voiceId"), voiceName: selectedVoice?.name,
        ttsModelId: form.get("ttsModelId"), firstMessage: form.get("firstMessage"), systemPrompt: form.get("systemPrompt"),
        knowledgeName: form.get("knowledgeName"), knowledgeText: form.get("knowledgeText"), imageUrl,
        accentColor: agent?.appearance.accentColor || "#c8ff45", welcomeTitle: agent?.appearance.welcomeTitle || "How can I help?", welcomeSubtitle: agent?.appearance.welcomeSubtitle || "Tap below and start speaking naturally.", publish: true,
        ...(agent ? { knowledgeBase: agent.elevenLabs.knowledgeBase } : {}),
      };
      if (agent && !imageUrl) payload.imageUrl = agent.visual.imageUrl;
      const response = await fetch(agent ? `/api/kiosks/${agent.id}` : "/api/kiosks", { method: agent ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || (editing ? "Agent update failed" : "Agent creation failed"));
      setStage(editing ? "Saved" : "Published"); router.push(`/admin/agents/${body.kiosk.id}`); router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : (editing ? "Agent update failed" : "Agent creation failed")); setStage(""); }
  }

  return <form onSubmit={submit} className="mt-9 grid gap-6 xl:grid-cols-[1fr_340px]">
    <div className="grid gap-6">
      <section className="card p-6 sm:p-8"><Step number="01" title="Identity" description="The agent and its school kiosk URL." />
        <div className="mt-7 grid gap-5 sm:grid-cols-2"><Field label="Agent name"><input className="field" value={name} onChange={onName} required placeholder="Ananya, Science Teacher" /></Field><Field label="Public URL slug"><div className="flex items-center rounded-[14px] border border-black/10 bg-white/70 pl-3 text-sm text-black/35"><span>/kiosk/</span><input className="min-w-0 flex-1 bg-transparent px-1 py-3 text-black outline-none" value={slug} onChange={(event) => { setSlugTouched(true); setSlug(slugify(event.target.value)); }} required /></div></Field></div>
        <div className="mt-5"><Field label="Description"><input className="field" defaultValue={agent?.description} name="description" placeholder="Patient, curious teaching for Classes 6–10" /></Field></div>
      </section>

      <section className="card p-6 sm:p-8"><Step number="02" title="Intelligence & personality" description="Configure the intelligence profile that powers this Guruji agent." />
        <div className="mt-7 grid gap-5 sm:grid-cols-2"><Field label="Language"><select className="field" name="language" defaultValue={agent?.elevenLabs.language || "en"}>{LANGUAGES.map(([code, label]) => <option value={code} key={code}>{label}</option>)}</select></Field><Field label="LLM model"><select className="field" key={catalogFetchedAt || "loading"} name="llm" defaultValue={agent?.visual.llmModel || (agent?.visual.pipelineMode === "full" ? agent.elevenLabs.llm : "tavus-gemma-4")} required disabled={catalogLoading}><option value="" disabled>{catalogLoading ? "Loading live models…" : "Choose an LLM model"}</option>{!catalogLoading && llmOptions.map((model) => <option value={model.model_id} key={model.model_id} disabled={model.deprecated && model.model_id !== agent?.visual.llmModel}>{model.name} — {model.model_id}{model.deprecated ? " (deprecated)" : model.warning ? " (migration recommended)" : ""}</option>)}</select></Field></div>
        <div className="mt-5"><Field label="First message"><input className="field" name="firstMessage" defaultValue={agent?.elevenLabs.firstMessage || "Hello! How can I help you today?"} required /></Field></div>
        <div className="mt-5"><Field label="System prompt / personality"><textarea className="field min-h-40 resize-y" name="systemPrompt" defaultValue={agent?.elevenLabs.systemPrompt || TEACHER_PROMPT || "You are a warm, concise and knowledgeable kiosk concierge. Speak naturally, ask one question at a time, and never invent facts that are not in your knowledge base."} required /></Field></div>
      </section>

      <section className="card relative z-20 p-6 sm:p-8"><Step number="03" title="Voice" description="Choose the exact live voice and speech engine used by this Guruji agent." />
        {catalogError && <p className="mt-5 rounded-xl bg-amber-100 p-3 text-sm text-amber-900">The live model catalog is unavailable. Complete the private voice setup to load account-specific models and voices.</p>}
        <div className="mt-7 grid gap-5 sm:grid-cols-2"><VoiceCombobox key={catalogFetchedAt || "loading"} disabled={catalogLoading} error={catalogError} initialHasMore={voiceHasMore} initialNextPageToken={voiceNextPageToken} initialSelectedVoice={agent?.elevenLabs.voiceId ? { voice_id: agent.elevenLabs.voiceId, name: agent.elevenLabs.voiceName || agent.elevenLabs.voiceId } : undefined} initialVoices={voices} onSelect={setSelectedVoice} /><Field label="Live speech engine"><select className="field" key={catalogFetchedAt || "loading"} name="ttsModelId" defaultValue={agent?.elevenLabs.ttsModelId || "eleven_v3_conversational"} required disabled={catalogLoading}><option value="" disabled>{catalogLoading ? "Loading speech models…" : "Choose a speech model"}</option>{!catalogLoading && speechOptions.map((model) => <option key={model.model_id} value={model.model_id}>{model.name} — {model.model_id}</option>)}</select></Field></div>
        <p className="mt-3 text-xs leading-5 text-black/40">{catalogFetchedAt ? `Live API catalog synced ${new Date(catalogFetchedAt).toLocaleString()}. ` : ""}Official names are followed by the exact API identifiers sent when the agent is created.</p>
      </section>

      <section className="card p-6 sm:p-8"><Step number="04" title="Knowledge" description="Give the Guruji agent the information it needs to answer accurately." />
        {agent && agent.elevenLabs.knowledgeBase.length > 0 && <div className="mt-7 rounded-2xl border border-black/8 bg-white/45 p-4"><p className="label">Attached sources</p><div className="flex flex-wrap gap-2">{agent.elevenLabs.knowledgeBase.map((source) => <span className="rounded-full bg-black/6 px-3 py-1.5 text-xs font-bold" key={source.id}>{source.name}</span>)}</div><p className="mt-3 text-xs leading-5 text-black/40">Existing sources stay attached. Add text below to append another source.</p></div>}
        <div className="mt-7"><Field label="Document name"><input className="field" name="knowledgeName" placeholder="Company handbook" /></Field></div>
        <div className="mt-5"><Field label="Knowledge text"><textarea className="field min-h-52 resize-y" name="knowledgeText" placeholder="Paste policies, product information, FAQs or visitor instructions…" /></Field></div>
      </section>

      <section className="card p-6 sm:p-8"><Step number="05" title="Visual agent" description="Upload a clear portrait and Guruji will bring the agent to life." />
        <label className="mt-7 grid cursor-pointer place-items-center overflow-hidden rounded-2xl border border-dashed border-black/20 bg-white/45 p-7 text-center hover:bg-white/70">
          {preview ? <img src={preview} className="mb-4 max-h-72 rounded-xl object-cover" alt="Portrait preview" /> : <ImagePlus className="mb-4 text-black/35" size={32} />}
          <span className="font-bold">{image ? image.name : "Choose a portrait"}</span><span className="mt-1 text-xs text-black/40">JPG, PNG or WebP · max 10 MB · front-facing</span>
          <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImage(event.target.files?.[0])} />
        </label>
      </section>
    </div>

    <aside className="h-fit xl:sticky xl:top-8"><div className="rounded-3xl bg-[#11130f] p-6 text-white shadow-2xl"><Sparkles className="text-[#c8ff45]" /><h2 className="mt-6 text-2xl font-black tracking-[-.04em]">{editing ? "Ready to save?" : "Ready to come alive?"}</h2><p className="mt-3 text-sm leading-6 text-white/45">{editing ? "Saving updates the Guruji kiosk and its connected live agent configuration." : "Publishing creates the complete Guruji agent, its knowledge, visual identity and live kiosk record."}</p><ul className="mt-6 grid gap-3 text-sm">{["Private Guruji control plane", "Unique school kiosk URL", "Guruji live voice session", "Guruji visual presence"].map((item) => <li className="flex items-center gap-2" key={item}><span className="grid size-5 place-items-center rounded-full bg-[#c8ff45] text-black"><Check size={12} /></span>{item}</li>)}</ul>{error && <p className="mt-5 rounded-xl bg-red-400/15 p-3 text-sm text-red-100">{error}</p>}<button className="mt-7 flex w-full items-center justify-center gap-2 rounded-full bg-[#c8ff45] px-5 py-3 font-black text-black disabled:opacity-50" disabled={Boolean(stage) || catalogLoading}>{stage ? <><LoaderCircle className="animate-spin" size={17} /> {stage}</> : catalogLoading ? <><LoaderCircle className="animate-spin" size={17} /> Loading catalog…</> : <>{editing ? "Save changes" : "Create & publish"} <ArrowRight size={17} /></>}</button></div></aside>
  </form>;
}

function Step({ number, title, description }: { number: string; title: string; description: string }) { return <div className="flex gap-4"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#11130f] text-xs font-black text-[#c8ff45]">{number}</span><div><h2 className="text-xl font-black tracking-[-.035em]">{title}</h2><p className="mt-1 text-sm text-black/45">{description}</p></div></div>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label><span className="label">{label}</span>{children}</label>; }
