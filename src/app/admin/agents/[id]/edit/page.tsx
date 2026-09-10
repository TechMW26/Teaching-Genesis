import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";

import { CreateAgentForm } from "@/components/admin/create-agent-form";
import { getKiosk } from "@/lib/repositories/kiosks";

type PageProps = { params: Promise<{ id: string }> };

export default async function EditAgentPage({ params }: PageProps) {
  let kiosk;
  try {
    kiosk = await getKiosk((await params).id);
  } catch {
    return <main className="p-9"><p>Guruji data services are not configured. Complete the private environment setup and reload.</p></main>;
  }
  if (!kiosk) notFound();

  return <main className="px-5 py-8 sm:px-9 sm:py-10"><div className="mx-auto max-w-7xl">
    <Link className="inline-flex items-center gap-2 text-sm font-bold text-black/50 hover:text-black" href={`/admin/agents/${kiosk.id}`}><ArrowLeft size={16} /> Agent details</Link>
    <p className="mt-7 text-xs font-black uppercase tracking-[.16em] text-black/40">Agent studio</p>
    <h1 className="mt-2 text-4xl font-black tracking-[-.055em] sm:text-5xl">Edit {kiosk.name}</h1>
    <p className="mt-3 max-w-2xl text-black/50">Update the intelligence, voice, knowledge, visual identity and public kiosk experience from one place.</p>
    {kiosk.elevenLabs.source === "imported" && <p className="mt-5 rounded-2xl border border-black/8 bg-white/55 p-4 text-sm leading-6 text-black/55">This agent was imported. Changes are only sent to the connected live agent when you press Save changes.</p>}
    <CreateAgentForm agent={kiosk} />
  </div></main>;
}
