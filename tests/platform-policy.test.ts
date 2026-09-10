import { describe, it, expect } from "vitest";
import {
  canSeeStudent,
  memoryKey,
  canManage,
  validKey,
  type Account,
} from "@/lib/platform/policy";
import { hashPassword, checkPassword } from "@/lib/platform/password";
const student: Account = {
  id: "student-a",
  email: "s@example.test",
  name: "S",
  role: "student",
  orgId: "school-a",
  active: true,
  version: 1,
  classIds: ["8A"],
};
describe("tenant policy", () => {
  it("requires same organisation even for managers", () => {
    expect(
      canSeeStudent(
        { ...student, role: "superadmin", orgId: "school-b" },
        student,
      ),
    ).toBe(false);
  });
  it("parents only read linked children", () => {
    expect(
      canSeeStudent(
        { ...student, id: "parent", role: "parent", childIds: [student.id] },
        student,
      ),
    ).toBe(true);
    expect(
      canSeeStudent({ ...student, id: "parent", role: "parent" }, student),
    ).toBe(false);
  });
  it("teachers need matching classes", () => {
    expect(
      canSeeStudent({ ...student, id: "teacher", role: "teacher" }, student),
    ).toBe(true);
    expect(
      canSeeStudent(
        { ...student, id: "teacher", role: "teacher", classIds: ["9A"] },
        student,
      ),
    ).toBe(false);
  });
  it("scopes persistent memory by user and tenant", () => {
    expect(memoryKey(student)).not.toBe(
      memoryKey({ ...student, orgId: "school-b" }),
    );
    expect(memoryKey(student)).not.toBe(memoryKey({ ...student, id: "other" }));
  });
  it("rejects database path injection", () => {
    expect(validKey("../accounts")).toBe(false);
    expect(validKey("a/b")).toBe(false);
    expect(validKey("school-8_A")).toBe(true);
  });
  it("keeps learners out of administration", () => {
    expect(canManage("parent")).toBe(false);
    expect(canManage("student")).toBe(false);
    expect(canManage("coordinator")).toBe(true);
  });
});
describe("password storage", () => {
  it("salts passwords and verifies without plain text storage", () => {
    const a = hashPassword("test-password-123"),
      b = hashPassword("test-password-123");
    expect(a).not.toBe(b);
    expect(checkPassword("test-password-123", a)).toBe(true);
    expect(checkPassword("wrong", a)).toBe(false);
    expect(checkPassword("wrong", "malformed")).toBe(false);
  });
});
