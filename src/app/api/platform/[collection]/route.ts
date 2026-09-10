import { updateAccountRecord } from "@/lib/platform/account-updates";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { rootRef, orgRef, clean } from "@/lib/platform/store";
import { getModule } from "@/lib/platform/modules";
import {
  canSeeStudent,
  managers,
  roles,
  validKey,
  type Account,
} from "@/lib/platform/policy";
import { hashPassword } from "@/lib/platform/password";
import { apiError } from "@/lib/http";
type Ctx = { params: Promise<{ collection: string }> };
export async function GET(_: Request, { params }: Ctx) {
  try {
    const u = await requireUser();
    const { collection } = await params;
    if (collection === "organisations") {
      if (u.role !== "superadmin")
        throw new Response("Forbidden", { status: 403 });
      const s = await rootRef("organisations").get();
      return Response.json({ items: Object.values(s.val() || {}) });
    }
    if (collection === "accounts") {
      if (!managers.includes(u.role))
        throw new Response("Forbidden", { status: 403 });
      const s = await rootRef("accounts")
        .orderByChild("orgId")
        .equalTo(u.orgId)
        .limitToFirst(500)
        .get();
      return Response.json({
        items: Object.values(s.val() || {}).map((v) => {
          const { passwordHash, ...a } = v as Account & {
            passwordHash: string;
          };
          void passwordHash;
          return a;
        }),
      });
    }
    const m = getModule(collection);
    if (!m || !m.read.includes(u.role))
      throw new Response("Forbidden", { status: 403 });
    const query = orgRef(u.orgId, `records/${collection}`)
      .orderByKey()
      .limitToLast(200);
    const s = await query.get();
    const items = Object.values(s.val() || {}) as Record<string, unknown>[];
    const studentIds = [
      ...new Set(items.map((i) => String(i.studentId || "")).filter(Boolean)),
    ];
    const studentMap = new Map(
      await Promise.all(
        studentIds.map(
          async (id) =>
            [id, (await rootRef(`accounts/${id}`).get()).val()] as const,
        ),
      ),
    );
    const result = [];
    for (const item of items) {
      if (
        !managers.includes(u.role) &&
        ["curriculum", "values", "careers"].includes(collection) &&
        ["student", "parent"].includes(u.role) &&
        item.status !== "approved"
      )
        continue;
      if (item.studentId) {
        const student = studentMap.get(String(item.studentId));
        if (!student || !canSeeStudent(u, student)) continue;
      }
      if (
        collection === "doubts" &&
        ["student", "parent"].includes(u.role) &&
        item.createdBy !== u.id
      )
        continue;
      if (collection === "assessments" && u.role === "student") {
        const { rubric, ...safe } = item;
        void rubric;
        result.push(safe);
      } else result.push(item);
    }
    return Response.json({ items: result.reverse() });
  } catch (e) {
    return apiError(e);
  }
}
export async function POST(request: Request, { params }: Ctx) {
  try {
    const u = await requireUser();
    const { collection } = await params;
    const raw = await request.json();
    if (collection === "organisations") {
      if (u.role !== "superadmin")
        throw new Response("Forbidden", { status: 403 });
      const input = z
        .object({
          name: z.string().min(2).max(100),
          board: z.string().max(100).default("CBSE"),
          mode: z.enum(["solo", "co-teach", "relief"]).default("co-teach"),
        })
        .parse(raw);
      const id = randomUUID();
      const item = {
        ...input,
        id,
        active: true,
        createdAt: new Date().toISOString(),
      };
      await rootRef(`organisations/${id}`).set(item);
      return Response.json({ item }, { status: 201 });
    }
    if (collection === "accounts") {
      if (!managers.includes(u.role))
        throw new Response("Forbidden", { status: 403 });
      const input = z
        .object({
          email: z.email(),
          name: z.string().min(2).max(100),
          password: z.string().min(12).max(128),
          role: z.enum(roles),
          grade: z.string().max(30).default(""),
          subjects: z.string().max(200).default(""),
          preferredLanguage: z.string().max(60).default(""),
          classIds: z.array(z.string().regex(/^[\w-]{1,100}$/)).default([]),
          childIds: z.array(z.string().regex(/^[\w-]{1,100}$/)).default([]),
          consent: z.boolean().default(false),
        })
        .parse(raw);
      if (
        input.role === "superadmin" ||
        (u.role !== "superadmin" && input.role === "org_admin") ||
        (u.role === "coordinator" &&
          input.role !== "student" &&
          input.role !== "parent" &&
          input.role !== "teacher")
      )
        throw new Response("Cannot assign this role", { status: 403 });
      for (const id of input.childIds) {
        const child = (await rootRef(`accounts/${id}`).get()).val();
        if (!child || child.orgId !== u.orgId || child.role !== "student")
          throw new Response("Invalid child link", { status: 400 });
      }
      const id = randomUUID();
      const key = createHash("sha256")
        .update(input.email.trim().toLowerCase())
        .digest("hex");
      const ref = rootRef(`emailIndex/${key}`);
      const claim = await ref.transaction((v) => v ?? id);
      if (claim.snapshot.val() !== id)
        throw new Response("Email already registered", { status: 409 });
      const { password, ...data } = input;
      const item = {
        ...data,
        email: input.email.toLowerCase(),
        id,
        orgId: u.orgId,
        active: true,
        version: 1,
      };
      try {
        await rootRef(`accounts/${id}`).set({
          ...item,
          passwordHash: hashPassword(password),
        });
      } catch (e) {
        await ref.transaction((v) => (v === id ? null : v));
        throw e;
      }
      return Response.json({ item }, { status: 201 });
    }
    const m = getModule(collection);
    if (!m || !m.write.includes(u.role))
      throw new Response("Forbidden", { status: 403 });
    const body = z.record(z.string(), z.string().max(20000)).parse(raw);
    const allowed = new Set(m.fields.map((f) => f.key));
    const data: Record<string, string> = {};
    for (const [k, v] of Object.entries(body)) {
      if (allowed.has(k)) data[k] = v;
    }
    for (const f of m.fields) {
      if (f.required && !data[f.key]?.trim())
        throw new Response(`${f.label} is required`, { status: 400 });
      if (f.options && !f.options.includes(data[f.key]))
        throw new Response("Invalid choice", { status: 400 });
    }
    if (
      data.score &&
      (!Number.isFinite(+data.score) || +data.score < 0 || +data.score > 100)
    )
      throw new Response("Score must be 0–100", { status: 400 });
    if (data.status === "approved" && !managers.includes(u.role))
      throw new Response("Coordinator approval required", { status: 403 });
    if (u.role === "student" && collection === "doubts") data.status = "open";
    if (data.studentId) {
      if (!validKey(data.studentId))
        throw new Response("Invalid student", { status: 400 });
      const student = (await rootRef(`accounts/${data.studentId}`).get()).val();
      if (!student || student.role !== "student" || !canSeeStudent(u, student))
        throw new Response("Student access denied", { status: 403 });
    }
    const ref = orgRef(u.orgId, `records/${collection}`).push();
    const item = clean({
      ...data,
      id: ref.key,
      createdBy: u.id,
      createdByName: u.name,
      createdAt: new Date().toISOString(),
      ...(data.status === "approved" ? { reviewedBy: u.id } : {}),
    });
    await ref.set(item);
    await orgRef(u.orgId, "audit").push({
      actor: u.id,
      action: `create:${collection}`,
      recordId: ref.key,
      at: new Date().toISOString(),
    });
    return Response.json({ item }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}
export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const u = await requireUser(managers);
    const { collection } = await params;
    const data = z
      .object({
        id: z.string().regex(/^[\w-]{1,100}$/),
        name: z.string().min(2).max(100).optional(),
        grade: z.string().max(30).optional(),
        subjects: z.string().max(200).optional(),
        preferredLanguage: z.string().max(60).optional(),
        classIds: z.array(z.string().regex(/^[\w-]{1,100}$/)).optional(),
        childIds: z.array(z.string().regex(/^[\w-]{1,100}$/)).optional(),
        consent: z.boolean().optional(),
        active: z.boolean().optional(),
        status: z
          .enum([
            "draft",
            "in_review",
            "approved",
            "resolved",
            "in_progress",
            "open",
          ])
          .optional(),
      })
      .parse(await request.json());
    if (collection === "organisations") {
      if (
        u.role !== "superadmin" ||
        (data.active !== undefined && data.id === u.orgId)
      )
        throw new Response("Forbidden", { status: 403 });
      await rootRef(`organisations/${data.id}`).update(
        clean({ active: data.active, name: data.name }),
      );
    } else if (collection === "accounts") {
      const ref = rootRef(`accounts/${data.id}`);
      const target = (await ref.get()).val();
      if (
        !target ||
        target.orgId !== u.orgId ||
        target.role === "superadmin" ||
        target.id === u.id ||
        u.role === "coordinator"
      )
        throw new Response("Forbidden", { status: 403 });
      for (const id of data.childIds || []) {
        const child = (await rootRef(`accounts/${id}`).get()).val();
        if (!child || child.orgId !== u.orgId || child.role !== "student")
          throw new Response("Invalid child link", { status: 400 });
      }
      const patch = clean({
        name: data.name,
        active: data.active,
        grade: data.grade,
        subjects: data.subjects,
        preferredLanguage: data.preferredLanguage,
        classIds: data.classIds,
        childIds: data.childIds,
        consent: data.consent,
      });
      const updated = await ref.transaction((v) =>
        updateAccountRecord(v, patch),
      );
      if (!updated.committed || !updated.snapshot.exists())
        throw new Response("Account changed. Please retry.", { status: 409 });
    } else {
      const m = getModule(collection);
      if (!m || !data.status)
        throw new Response("Invalid update", { status: 400 });
      const ref = orgRef(u.orgId, `records/${collection}/${data.id}`);
      if (!(await ref.get()).exists())
        throw new Response("Not found", { status: 404 });
      await ref.update({
        status: data.status,
        reviewedBy: u.id,
        updatedAt: new Date().toISOString(),
      });
    }
    return Response.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
