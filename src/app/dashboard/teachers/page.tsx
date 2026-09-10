import Link from "next/link";
import { Plus, GraduationCap, ArrowUpRight } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listKiosks } from "@/lib/repositories/kiosks";
import { canManage } from "@/lib/platform/policy";
export default async function Page() {
  const u = await requireUser();
  const items = await listKiosks();
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">PERSONAL GUIDANCE, EVERY DAY</div>
          <h1>Your AI teachers</h1>
          <p>
            A familiar face for every subject. Start a conversation and keep
            learning.
          </p>
        </div>
        {canManage(u.role) && (
          <Link href="/admin/agents/new" className="primary-button">
            <Plus size={15} />
            Create teacher
          </Link>
        )}
      </div>
      <div className="record-grid">
        {items
          .filter((t) => canManage(u.role) || t.status === "active")
          .map((t, i) => (
            <article className="record-card" key={t.id}>
              <div className={`teacher-illustration tone-${i % 3}`}>
                <GraduationCap size={48} />
              </div>
              <h3>{t.name}</h3>
              <p>{t.description}</p>
              <div className="record-meta">
                <span className="badge">{t.visual.status}</span>
                <span>{t.elevenLabs.language.toUpperCase()}</span>
                <span>Remembers your learning journey</span>
              </div>
              <div className="flex gap-4 items-center mt-5">
                {t.visual.status === "ready" && t.status === "active" && (
                  <Link className="primary-button" href={`/kiosk/${t.slug}`}>
                    Start conversation
                    <ArrowUpRight size={14} />
                  </Link>
                )}
                {canManage(u.role) && (
                  <Link href={`/admin/agents/${t.id}`} className="muted">
                    Manage teacher
                  </Link>
                )}
              </div>
            </article>
          ))}
      </div>
      {!items.length && (
        <div className="panel empty-state">
          <GraduationCap size={40} />
          <h3>Meet your next great teacher</h3>
          <p>Your school’s AI teaching team will appear here.</p>
        </div>
      )}
    </>
  );
}
