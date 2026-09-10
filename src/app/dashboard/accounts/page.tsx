import { requireUser } from "@/lib/auth";
import { managers } from "@/lib/platform/policy";
import { People } from "@/components/platform/people";
export default async function Page() {
  return <People kind="accounts" user={await requireUser(managers)} />;
}
