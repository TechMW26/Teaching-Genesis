"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Dialog } from "./dialog";
import { Plus, Search, ArrowRight, BookOpen, Printer, X } from "lucide-react";
import type { Module } from "@/lib/platform/modules";
import { canManage, type Account } from "@/lib/platform/policy";
export function ModuleView({
  module: m,
  user,
}: {
  module: Module;
  user: Account;
}) {
  const [items, setItems] = useState<Record<string, string>[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [query, setQuery] = useState("");
  async function load() {
    try {
      const r = await fetch("/api/platform/" + m.key);
      if (!r.ok) throw new Error(await r.text());
      setItems((await r.json()).items);
    } catch {
      setError("Could not load records. Please try again.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/platform/" + m.key, { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error("Load failed");
        setItems((await r.json()).items);
        setLoading(false);
      })
      .catch((e) => {
        if (e.name !== "AbortError") {
          setError("Could not load records.");
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [m.key]);
  useEffect(() => {
    if (!open) return;
    const fn = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [open]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = Object.fromEntries(new FormData(e.currentTarget));
      const r = await fetch("/api/platform/" + m.key, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(await r.text());
      setOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  async function review(id: string, status: string) {
    const r = await fetch("/api/platform/" + m.key, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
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
          <div className="eyebrow">{m.eyebrow.toUpperCase()}</div>
          <h1>{m.name}</h1>
          <p>{m.description}</p>
        </div>
        {m.write.includes(user.role) && (
          <button className="primary-button" onClick={() => setOpen(true)}>
            <Plus size={15} /> Add {m.key === "doubts" ? "question" : "record"}
          </button>
        )}
      </div>
      {error && (
        <div role="alert" className="error-message">
          {error}
        </div>
      )}
      <div className="toolbar">
        <div className="flex items-center gap-2">
          <Search size={15} />
          <input
            className="search-input"
            aria-label="Search records"
            placeholder="Search this workspace…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button
          className="flex items-center gap-2 muted"
          onClick={() => window.print()}
        >
          <Printer size={14} /> Print / save PDF
        </button>
      </div>
      {loading ? (
        <div className="panel quiet-empty">Loading your workspace…</div>
      ) : items.length === 0 ? (
        <div className="panel empty-state">
          <BookOpen size={35} />
          <h3>A fresh page for your school</h3>
          <p>
            {m.write.includes(user.role)
              ? "Add your first record to get this workspace started."
              : "Your school will share records here when they are ready."}
          </p>
        </div>
      ) : (
        <div className="record-grid">
          {items
            .filter((i) =>
              JSON.stringify(i).toLowerCase().includes(query.toLowerCase()),
            )
            .map((i) => (
              <article className="record-card" key={i.id}>
                <span className="badge">
                  {i.status || i.phase || m.eyebrow}
                </span>
                <h3>{i.title}</h3>
                <div className="record-meta">
                  {["grade", "subject", "date", "chapter", "score"]
                    .filter((k) => i[k])
                    .map((k) => (
                      <span key={k}>
                        {k === "score" ? "Mastery: " : ""}
                        {i[k]}
                        {k === "score" ? "%" : ""}
                      </span>
                    ))}
                </div>
                {m.key === "periods" && m.write.includes(user.role) && (
                  <Link
                    className="primary-button mb-4"
                    href={"/dashboard/board/" + i.id}
                  >
                    Open classroom board
                  </Link>
                )}
                <p>{i.content || i.objective || "No additional notes."}</p>
                {i.rubric && user.role !== "student" && (
                  <p className="mt-4">Marking guidance: {i.rubric}</p>
                )}
                <div className="record-meta">
                  <span>By {i.createdByName}</span>
                  <span>{new Date(i.createdAt).toLocaleDateString()}</span>
                </div>
                {canManage(user.role) && i.status && (
                  <div className="record-actions">
                    {["draft", "in_review"].includes(i.status) ? (
                      <button onClick={() => review(i.id, "approved")}>
                        Approve for learning
                      </button>
                    ) : ["open", "escalated", "in_progress"].includes(
                        i.status,
                      ) ? (
                      <button onClick={() => review(i.id, "resolved")}>
                        Mark resolved
                      </button>
                    ) : null}
                  </div>
                )}
              </article>
            ))}
        </div>
      )}
      {open && (
        <Dialog
          label={"Add " + m.name + " record"}
          onClose={() => setOpen(false)}
        >
          <div className="flex justify-between">
            <h2>Add to {m.name}</h2>
            <button aria-label="Close dialog" onClick={() => setOpen(false)}>
              <X size={20} />
            </button>
          </div>
          <form onSubmit={save}>
            <div className="form-grid">
              {m.fields.map((f) => (
                <label key={f.key}>
                  {f.label}
                  {f.type === "textarea" ? (
                    <textarea name={f.key} required={f.required} />
                  ) : f.type === "select" ? (
                    <select name={f.key}>
                      {f.options
                        ?.filter(
                          (v) => v !== "approved" || canManage(user.role),
                        )
                        .map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                    </select>
                  ) : (
                    <input
                      name={f.key}
                      type={f.type || "text"}
                      required={f.required}
                      min={f.key === "score" ? 0 : undefined}
                      max={f.key === "score" ? 100 : undefined}
                    />
                  )}
                </label>
              ))}
            </div>
            <div className="form-actions">
              <button type="button" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button className="primary-button" disabled={busy}>
                {busy ? "Saving…" : "Save record"}
                <ArrowRight size={14} />
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
