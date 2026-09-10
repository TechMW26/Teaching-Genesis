import { requireUser } from "@/lib/auth";
import { People } from "@/components/platform/people";
export default async function Page() {
  return (
    <People kind="organisations" user={await requireUser(["superadmin"])} />
  );
}
