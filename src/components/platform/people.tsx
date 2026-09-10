"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Dialog } from "./dialog";
import { Plus, Building2, Users, X } from "lucide-react";
import type { Account } from "@/lib/platform/policy";
type Item = {
  id: string;
  name: string;
  email?: string;
  role?: string;
  board?: string;
  active: boolean;
  grade?: string;
  subjects?: string;
  preferredLanguage?: string;
  classIds?: string[];
  childIds?: string[];
  consent?: boolean;
};
export function People({
  kind,
  user,
}: {
  kind: "accounts" | "organisations";
  user: Account;
}) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]),
    [open, setOpen] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [editing, setEditing] = useState<Item | null>(null);
  async function load() {
    const r = await fetch("/api/platform/" + kind);
    if (!r.ok) {
      setError("Unable to load records");
      return;
    }
    setItems((await r.json()).items);
  }
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/platform/" + kind, { signal: c.signal })
      .then((r) => r.json())
      .then((d) => setItems(d.items || []))
      .catch((e) => {
        if (e.name !== "AbortError") setError("Unable to load records");
      });
    return () => c.abort();
  }, [kind]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const body =
      kind === "accounts"
        ? {
            ...data,
            classIds: String(data.classIds || "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            childIds: String(data.childIds || "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            consent: data.consent === "on",
          }
        : data;
    try {
      const r = await fetch("/api/platform/" + kind, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? { ...body, id: editing.id } : body),
      });
      if (!r.ok) throw new Error(await r.text());
      setOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }
  async function toggle(i: Item) {
    const r = await fetch("/api/platform/" + kind, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: i.id, active: !i.active }),
    });
    if (!r.ok) {
      setError(await r.text());
      return;
    }
    await load();
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {kind === "accounts"
              ? "THE PEOPLE BEHIND THE PROGRESS"
              : "SUPERADMIN CONTROL ROOM"}
          </div>
          <h1>{kind === "accounts" ? "People & access" : "Organisations"}</h1>
          <p>
            {kind === "accounts"
              ? "The right workspace for every teacher, learner and family."
              : "Give every school its own secure learning community."}
          </p>
        </div>
        <button
          className="primary-button"
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus size={15} />
          Add {kind === "accounts" ? "member" : "organisation"}
        </button>
      </div>
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      <section className="panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>{kind === "accounts" ? "Email" : "Board"}</th>
                <th>{kind === "accounts" ? "Role" : "Status"}</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td>
                    <strong>{i.name}</strong>
                    <div className="text-[9px] mt-2 text-gray-400">{i.id}</div>
                  </td>
                  <td>{i.email || i.board}</td>
                  <td>
                    <span className="badge">
                      {i.role?.replace("_", " ") ||
                        (i.active ? "Active" : "Suspended")}
                    </span>
                  </td>
                  <td>
                    <div className="flex gap-4">
                      {i.id !== user.id &&
                        i.role !== "superadmin" &&
                        user.role !== "coordinator" && (
                          <button
                            onClick={() => {
                              setEditing(i);
                              setOpen(true);
                            }}
                          >
                            Edit
                          </button>
                        )}
                      {kind === "organisations" && (
                        <button
                          onClick={async () => {
                            const r = await fetch("/api/auth/organisation", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ orgId: i.id }),
                            });
                            if (r.ok) {
                              router.replace("/dashboard");
                              router.refresh();
                            } else setError(await r.text());
                          }}
                        >
                          Open workspace
                        </button>
                      )}
                      {i.id !== user.id &&
                        i.id !== user.orgId &&
                        i.role !== "superadmin" &&
                        user.role !== "coordinator" && (
                          <button onClick={() => toggle(i)}>
                            {i.active ? "Suspend" : "Activate"}
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!items.length && (
          <div className="empty-state">
            {kind === "accounts" ? <Users /> : <Building2 />}
            <p>No records yet.</p>
          </div>
        )}
      </section>
      {open && (
        <Dialog
          label="Add member or organisation"
          onClose={() => setOpen(false)}
        >
          <div className="flex justify-between">
            <h2>
              {kind === "accounts"
                ? "Add school member"
                : "Create organisation"}
            </h2>
            <button onClick={() => setOpen(false)} aria-label="Close">
              <X />
            </button>
          </div>
          <form onSubmit={save}>
            <div className="form-grid">
              <label>
                Name
                <input name="name" defaultValue={editing?.name} required />
              </label>
              {kind === "accounts" ? (
                <>
                  <label>
                    Email
                    <input
                      type="email"
                      name="email"
                      defaultValue={editing?.email}
                      disabled={!!editing}
                      required
                    />
                  </label>
                  <label>
                    Initial password (share privately)
                    <input
                      type="password"
                      name="password"
                      minLength={12}
                      required={!editing}
                      disabled={!!editing}
                      autoComplete="new-password"
                    />
                  </label>
                  <label>
                    Role
                    <select
                      name="role"
                      defaultValue={editing?.role}
                      disabled={!!editing}
                    >
                      {[
                        "teacher",
                        "student",
                        "parent",
                        ...(user.role !== "coordinator" ? ["coordinator"] : []),
                        ...(user.role === "superadmin" ? ["org_admin"] : []),
                      ].map((r) => (
                        <option key={r} value={r}>
                          {r.replace("_", " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Class / grade
                    <input name="grade" defaultValue={editing?.grade} /></label><label>Subjects<input name="subjects" defaultValue={editing?.subjects} /></label><label>Preferred language<input name="preferredLanguage" defaultValue={editing?.preferredLanguage} />
                  </label>
                  <label>
                    Class IDs (comma separated, shared by teachers and their
                    students)
                    <input
                      name="classIds"
                      defaultValue={editing?.classIds?.join(", ")}
                      placeholder="class-8-a"
                    />
                  </label>
                  <label>
                    Linked child account IDs (parents only)
                    <input
                      name="childIds"
                      defaultValue={editing?.childIds?.join(", ")}
                    />
                  </label>
                  <label className="flex! flex-row! items-center">
                    <input
                      type="checkbox"
                      name="consent"
                      defaultChecked={editing?.consent}
                      className="w-auto!"
                    />
                    Verified parental consent for student AI conversations
                  </label>
                </>
              ) : (
                <>
                  <label>
                    Curriculum board
                    <input name="board" defaultValue="CBSE" />
                  </label>
                  <label>
                    Teaching mode
                    <select name="mode">
                      <option value="co-teach">Co-teach</option>
                      <option value="solo">Solo with adult facilitator</option>
                      <option value="relief">Relief</option>
                    </select>
                  </label>
                </>
              )}
            </div>
            <div className="form-actions">
              <button type="button" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button className="primary-button" disabled={busy}>
                {busy ? "Saving…" : editing ? "Save changes" : "Create"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
