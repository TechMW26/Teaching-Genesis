"use client";

import { Button } from "@heroui/react/button";
import { useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setError("");
    const data = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: data.get("email"), password: data.get("password") }) });
    const body = (await response.json()) as { error?: string };
    if (!response.ok) { setError(body.error || "Could not sign in"); setLoading(false); return; }
    router.replace("/dashboard"); router.refresh();
  }
  return <form className="mt-9" onSubmit={submit}>
    <label className="label" htmlFor="email">Email address</label>
    <input className="field" id="email" name="email" type="email" autoFocus autoComplete="username" required />
    <label className="label mt-4" htmlFor="password">Password</label>
    <input className="field" id="password" name="password" type="password" autoComplete="current-password" required />
    {error && <p className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
    <Button type="submit" className="button-primary mt-5 w-full" isDisabled={loading}>{loading ? <LoaderCircle className="animate-spin" size={17} /> : <ArrowRight size={17} />} Sign in to Guruji</Button>
  </form>;
}
