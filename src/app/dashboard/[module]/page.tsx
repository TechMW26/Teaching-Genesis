import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getModule } from "@/lib/platform/modules";
import { ModuleView } from "@/components/platform/module-view";
export default async function Page({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const user = await requireUser();
  const m = getModule((await params).module);
  if (!m || !m.read.includes(user.role)) notFound();
  return <ModuleView key={m.key} module={m} user={user} />;
}
