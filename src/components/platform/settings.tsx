"use client";
import { useState, type FormEvent } from "react";
import type { Account } from "@/lib/platform/policy";
export function Settings({ user }: { user: Account }) {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    try {
      const r = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const d = await r.json();
      setMessage(
        r.ok
          ? "Password changed. Other sessions have been signed out."
          : d.error,
      );
      if (r.ok) form.reset();
    } catch {
      setMessage("Unable to update password. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR ACCOUNT</div>
          <h1>Account settings</h1>
          <p>
            {user.name} · {user.email} · {user.role.replace("_", " ")}
          </p>
        </div>
      </div>
      <section className="panel max-w-xl">
        <h2 className="text-lg mb-5">Change your password</h2>
        <form onSubmit={submit} className="form-grid">
          <label>
            Current password
            <input
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            New password
            <input
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
            />
          </label>
          <p className="muted">
            Use at least 12 characters. Changing your password revokes your
            other sessions.
          </p>
          {message && (
            <p role="status" className="muted">
              {message}
            </p>
          )}
          <button className="primary-button" disabled={busy}>
            {busy ? "Updating…" : "Update password"}
          </button>
        </form>
      </section>
    </>
  );
}
