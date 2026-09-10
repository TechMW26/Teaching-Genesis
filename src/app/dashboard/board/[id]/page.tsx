import { requireUser } from "@/lib/auth";
import { orgRef } from "@/lib/platform/store";
import { ClassBoard } from "@/components/platform/class-board";
import { validKey, educators } from "@/lib/platform/policy";
import { notFound } from "next/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const u = await requireUser(educators);
  const { id } = await params;
  if (!validKey(id)) notFound();
  const data = (await orgRef(u.orgId, `records/periods/${id}`).get()).val();
  if (!data) notFound();
  return <ClassBoard title={data.title} content={data.content} />;
}
