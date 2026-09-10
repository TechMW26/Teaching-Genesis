import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { notFound } from "next/navigation";

import { KioskRearExperience } from "@/components/kiosk/kiosk-rear-experience";
import { DEFAULT_KIOSK_CALIBRATION } from "@/lib/kiosk-calibration";
import { getKioskBySlug } from "@/lib/repositories/kiosks";
import type { PublicKioskAgent } from "@/lib/types";

type PageProps = { params: Promise<{ slug: string }> };

export default async function KioskRearPage({ params }: PageProps) {
  if (!(await getSession())) redirect("/login");
  let kiosk;
  try {
    kiosk = await getKioskBySlug((await params).slug);
  } catch {
    return <main className="grid min-h-screen place-items-center bg-[#0d0f0c] p-6 text-center text-white">
      <p>This kiosk is not configured.</p>
    </main>;
  }
  if (!kiosk || kiosk.status !== "active") notFound();
  const publicKiosk: PublicKioskAgent = {
    id: kiosk.id,
    slug: kiosk.slug,
    name: kiosk.name,
    description: kiosk.description,
    appearance: kiosk.appearance,
    visual: kiosk.visual,
    calibration: kiosk.calibration || DEFAULT_KIOSK_CALIBRATION,
  };
  return <KioskRearExperience kiosk={publicKiosk} />;
}
