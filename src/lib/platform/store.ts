import "server-only";
import { getAdminDatabase } from "@/lib/firebase/admin";
import { validKey } from "./policy";
export const ROOT = "teachingGenesis";
export function rootRef(path = "") {
  return getAdminDatabase().ref(`${ROOT}/${path}`);
}
export function orgRef(orgId: string, path = "") {
  if (!validKey(orgId))
    throw new Response("Invalid organisation", { status: 400 });
  return rootRef(`orgData/${orgId}/${path}`);
}
export async function values<T>(path: string, limit = 200): Promise<T[]> {
  const s = await rootRef(path).orderByKey().limitToLast(limit).get();
  return s.exists() ? Object.values(s.val()) : [];
}
export function clean<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}
