import {normalizeFaceFilterChoice} from '@/lib/face-filters';
import {getSession} from '@/lib/auth';
import {canManage} from '@/lib/platform/policy';
import Link from 'next/link';
import { KioskExperience } from '@/components/kiosk/kiosk-experience';
import { DEFAULT_KIOSK_CALIBRATION } from '@/lib/kiosk-calibration';
import { publicPreviewConfig } from '@/lib/platform/public-preview-config';
import { PreviewReadiness } from '@/components/kiosk/preview-readiness';
import { previewRoles, type PreviewRole } from '@/lib/platform/preview';
export const dynamic = 'force-dynamic';
export const metadata = {title:'Try Guruji · Public teacher kiosk'};
export default async function Preview({searchParams}:{searchParams:Promise<{role?:string}>}) {
  const {role} = await searchParams;
  if (previewRoles.includes(role as PreviewRole)) {
    const [config,user] = await Promise.all([publicPreviewConfig(),getSession()]);
    const canConfigure=!!user && canManage(user.role) && user.orgId===config?.sourceOrgId;
    return <><PreviewReadiness ready={!!config?.ready}/><KioskExperience key={role} previewRole={role as PreviewRole} canConfigure={canConfigure} kiosk={{id:config?.sourceKioskId || 'public-preview',slug:config?.slug || 'public-preview',name:config?.name || 'Ananya',description:'Meet your AI teacher',appearance:{accentColor:'#b9cc8e',welcomeTitle:config?.ready ? 'Let’s start with you.' : 'Ananya’s avatar is preparing…',welcomeSubtitle:'Your teacher will ask about class and subject.'},visual:{provider:'tavus',pipelineMode:'full',status:config?.ready?'ready':'training',faceId:'preview',palId:'preview',imageUrl:config?.imageUrl},calibration:{...DEFAULT_KIOSK_CALIBRATION,...config?.calibration,faceFilter:normalizeFaceFilterChoice(config?.calibration?.faceFilter)}}} /></>;
  }
  return <main className="min-h-screen bg-[#f6f7f2] px-6 py-10 text-[#23291e]">
    <nav className="mx-auto flex max-w-5xl items-center justify-between"><Link href="/preview" className="text-xl font-semibold tracking-widest">GURUJI</Link><Link href="/login" className="rounded-full border border-[#d9dfce] px-5 py-2 text-sm">School sign in ↗</Link></nav>
    <section className="mx-auto max-w-4xl py-20"><p className="text-sm uppercase tracking-[.2em] text-[#64734b]">Meet Ananya, your AI teacher</p><h1 className="mt-5 max-w-2xl text-4xl font-medium leading-tight sm:text-6xl">A little curiosity.<br/>A conversation that helps.</h1><p className="mt-6 max-w-xl text-lg text-[#67705e]">Choose who you’re joining as. Ananya will ask about your class, subject and goals, one step at a time.</p>
    <div className="mt-12 grid gap-4 sm:grid-cols-3">{previewRoles.map((r,i)=><Link key={r} href={`/preview?role=${r}`} className="group rounded-3xl border border-[#dce3d1] bg-white p-7 transition hover:-translate-y-1 hover:border-[#92a76e] hover:shadow-lg"><span className="text-sm text-[#819369]">0{i+1}</span><h2 className="mt-8 text-2xl capitalize">{r}</h2><p className="mt-3 text-sm leading-6 text-[#697260]">{r==='student'?'Understand a topic, practise and explore.':r==='teacher'?'Plan a lesson and support your classroom.':'Support your child’s learning with guidance.'}</p><span className="mt-8 block text-sm font-medium">Continue →</span></Link>)}</div>
    <p className="mt-8 text-sm leading-6 text-[#697260]">No account needed · Five-minute voice preview · Microphone required<br/>This demo does not access school records or carry your conversation into future visits. Young learners should try it with a parent or teacher.</p></section>
  </main>;
}
