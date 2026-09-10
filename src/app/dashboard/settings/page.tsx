import { requireUser } from "@/lib/auth";
import { Settings } from "@/components/platform/settings";
export default async function Page() {
  return <Settings user={await requireUser()} />;
}
