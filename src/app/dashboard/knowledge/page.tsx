import { requireUser } from "@/lib/auth";
import { listKiosks } from "@/lib/repositories/kiosks";
import { Knowledge } from "@/components/platform/knowledge";
export default async function Page() {
  return (
    <Knowledge
      user={await requireUser()}
      teachers={(await listKiosks()).map((t) => ({ id: t.id, name: t.name }))}
    />
  );
}
