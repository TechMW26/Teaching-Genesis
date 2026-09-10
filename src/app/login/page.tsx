import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { getSession } from "@/lib/auth";

export default async function LoginPage() {
  if (await getSession()) redirect("/dashboard");
  return <main className="grid-noise grid min-h-screen place-items-center px-5">
    <section className="card w-full max-w-md p-8 sm:p-10">
      <div className="mb-12 flex items-center gap-3 font-black tracking-[-.04em]"><span className="grid size-9 place-items-center rounded-full bg-[#10120f] text-[#c8ff45]">G</span> GURUJI</div>
      <p className="text-xs font-black uppercase tracking-[.18em] text-black/45">Your learning workspace</p>
      <h1 className="mt-3 text-4xl font-black tracking-[-.055em]">Welcome back.</h1>
      <p className="mt-3 leading-7 text-black/55">Sign in to your school, classes and AI teachers.</p>
      <LoginForm />
      <Link href="/preview" className="mt-6 block text-center text-sm underline underline-offset-4">Try the public AI teacher preview →</Link>
    </section>
  </main>;
}