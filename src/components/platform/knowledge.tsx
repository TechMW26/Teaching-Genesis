"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  Upload,
  FileText,
  RefreshCw,
  Check,
  Library,
  Download,
} from "lucide-react";
import { canManage, educators, type Account } from "@/lib/platform/policy";
type Book = {
  id: string;
  name: string;
  subject: string;
  grade: string;
  status: string;
  reviewStatus: string;
  size: number;
};
export function Knowledge({
  user,
  teachers,
}: {
  user: Account;
  teachers: { id: string; name: string }[];
}) {
  const [items, setItems] = useState<Book[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    const r = await fetch("/api/knowledge");
    if (r.ok) setItems((await r.json()).items);
    else setError("Could not load your library.");
  }
  useEffect(() => {
    void load();
  }, []);
  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/knowledge", {
        method: "POST",
        body: new FormData(form),
      });
      if (!r.ok) throw new Error(await r.text());
      form.reset();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }
  async function action(id: string, action: string) {
    setError("");
    const r = await fetch("/api/knowledge", {
      method: action === "delete" ? "DELETE" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    if (!r.ok) setError(await r.text());
    else await load();
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">TRUSTED KNOWLEDGE. BETTER TEACHING.</div>
          <h1>Knowledge library</h1>
          <p>Your school’s books and curriculum, ready for every AI teacher.</p>
        </div>
        <Library size={27} className="text-[#8da175]" />
      </div>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {educators.includes(user.role) && (
        <section className="panel mb-6">
          <div className="section-heading">
            <div>
              <h2>Add a book to the shelf</h2>
              <p>
                PDF, DOCX or TXT · Up to 4 MB · Reviewed before use in student
                conversations
              </p>
            </div>
            <Upload size={21} />
          </div>
          <form onSubmit={upload} className="form-grid sm:grid-cols-4">
            <label className="sm:col-span-2">
              Book document
              <input
                name="file"
                type="file"
                accept=".pdf,.docx,.txt"
                required
              />
            </label>
            <label>
              Subject
              <input name="subject" required placeholder="Science" />
            </label>
            <label>
              Class / grade
              <input name="grade" required placeholder="Class 8" />
            </label>
            <label>
              Teacher
              <select name="teacherId">
                <option value="">All teachers in this school</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="sm:col-span-4">
              <button className="primary-button" disabled={busy}>
                {busy ? "Uploading & indexing…" : "Upload book"}
                <Upload size={14} />
              </button>
            </div>
          </form>
          <p className="muted mt-4">
            Document retrieval currently supports English best. Review source
            accuracy and language suitability before approval.
          </p>
        </section>
      )}
      <div className="record-grid">
        {items.map((b) => (
          <article className="record-card" key={b.id}>
            <FileText size={28} className="text-[#92a478]" />
            <h3>{b.name}</h3>
            <div className="record-meta">
              <span>{b.subject}</span>
              <span>{b.grade}</span>
              <span>{Math.ceil(b.size / 1024)} KB</span>
            </div>
            <span className="badge">
              {b.status} · {b.reviewStatus}
            </span>
            <div className="record-actions">
              {educators.includes(user.role) && (
                <button onClick={() => action(b.id, "refresh")}>
                  <RefreshCw size={13} />
                  Refresh status
                </button>
              )}
              {canManage(user.role) && (
                <>
                  <button
                    onClick={() =>
                      action(
                        b.id,
                        b.reviewStatus === "approved" ? "revoke" : "approve",
                      )
                    }
                  >
                    <Check size={13} />
                    {b.reviewStatus === "approved"
                      ? "Revoke approval"
                      : "Approve book"}
                  </button>
                  <button onClick={() => action(b.id, "delete")}>Remove</button>
                </>
              )}
              <a href={`/api/knowledge/file/${b.id}`} className="text-xs">
                <Download size={13} />
                Download
              </a>
            </div>
          </article>
        ))}
      </div>
      {!items.length && (
        <section className="panel empty-state">
          <Library size={35} />
          <h3>A library full of possibilities</h3>
          <p>
            Uploaded books will appear here with their processing and review
            status.
          </p>
        </section>
      )}
    </>
  );
}
