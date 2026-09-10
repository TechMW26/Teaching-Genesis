export const roles = [
  "superadmin",
  "org_admin",
  "coordinator",
  "teacher",
  "parent",
  "student",
] as const;
export type Role = (typeof roles)[number];
export type Account = {
  id: string;
  email: string;
  name: string;
  role: Role;
  orgId: string;
  active: boolean;
  version: number;
  grade?: string;
  subjects?: string;
  preferredLanguage?: string;
  childIds?: string[];
  classIds?: string[];
  consent?: boolean;
};
export const managers: Role[] = ["superadmin", "org_admin", "coordinator"];
export const educators: Role[] = [...managers, "teacher"];
export function canManage(role: Role) {
  return managers.includes(role);
}
export function canSeeStudent(user: Account, student: Account) {
  return (
    user.orgId === student.orgId &&
    (managers.includes(user.role) ||
      user.id === student.id ||
      (user.role === "parent" && !!user.childIds?.includes(student.id)) ||
      (user.role === "teacher" &&
        !!user.classIds?.some((c) => student.classIds?.includes(c))))
  );
}
export function validKey(value: string) {
  return /^[a-zA-Z0-9_-]{1,100}$/.test(value);
}
export function memoryKey(user: Account) {
  return `guruji_${user.orgId}_${user.id}`;
}
