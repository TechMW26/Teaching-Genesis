import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  GraduationCap,
  BookOpen,
  Users,
  MessageCircle,
  CalendarDays,
  Sparkles,
  Library,
  ShieldCheck,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { orgRef, rootRef } from "@/lib/platform/store";
import { canManage } from "@/lib/platform/policy";
export default async function Dashboard() {
  const u = await requireUser();
  const [teachers, books, people, periods] = await Promise.all([
    orgRef(u.orgId, "kiosks").get(),
    orgRef(u.orgId, "books").get(),
    canManage(u.role)
      ? rootRef("accounts")
          .orderByChild("orgId")
          .equalTo(u.orgId)
          .limitToFirst(500)
          .get()
      : Promise.resolve(null),
    orgRef(u.orgId, "records/periods").orderByKey().limitToLast(4).get(),
  ]);
  const teacherList = Object.values(teachers.val() || {}) as {
    id: string;
    name: string;
    description: string;
    slug: string;
    status: string;
    visual?: { status: string };
  }[];
  const periodList = Object.values(periods.val() || {}) as {
    title: string;
    subject: string;
    date: string;
    phase: string;
  }[];
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR SCHOOL, IN SYNC</div>
          <h1>
            Hello, {u.name.split(" ")[0]} <span className="wave">✺</span>
          </h1>
          <p>
            A clear view of your learning community. Let’s make today count.
          </p>
        </div>
        <span className="date-chip">
          <CalendarDays size={15} />
          {new Date().toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "Asia/Kolkata",
          })}
        </span>
      </div>
      <section className="welcome-banner">
        <div>
          <span className="banner-tag">
            <Sparkles size={13} /> A TEACHER FOR EVERY LEARNER
          </span>
          <h2>
            Big possibilities.
            <br />
            One conversation away.
          </h2>
          <p>
            Bring lessons to life with an AI teacher that knows
            <br className="desktop-only" /> your curriculum and remembers each
            learning journey.
          </p>
          <Link className="white-button" href="/dashboard/teachers">
            Meet your AI teachers <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-book">
            <BookOpen size={91} strokeWidth={1} />
            <span>LEARN · WONDER · GROW</span>
          </div>
          <span className="art-spark spark-one">✦</span>
          <span className="art-spark spark-two">✧</span>
          <span className="art-pill">
            <span /> Made for curious minds
          </span>
        </div>
      </section>
      <div className="stat-grid">
        {[
          [
            GraduationCap,
            "AI teachers",
            teacherList.length,
            "Your teaching companions",
          ],
          [
            Library,
            "Knowledge sources",
            books.numChildren(),
            "Books that power learning",
          ],
          [
            Users,
            canManage(u.role) ? "School members" : "Your workspace",
            people?.numChildren() ?? 1,
            canManage(u.role)
              ? "Connected by one purpose"
              : u.role.replace("_", " "),
          ],
          [
            BookOpen,
            "Recent periods",
            periods.numChildren(),
            "Ready for the classroom",
          ],
        ].map(([Icon, title, count, sub]) => {
          const I = Icon as typeof BookOpen;
          return (
            <div className="stat-card" key={String(title)}>
              <div className="stat-top">
                <span>{String(title)}</span>
                <I size={18} />
              </div>
              <strong>{String(count).padStart(2, "0")}</strong>
              <small>{String(sub)}</small>
            </div>
          );
        })}
      </div>
      <div className="overview-grid">
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Your AI teachers</h2>
              <p>Familiar faces. Personal guidance.</p>
            </div>
            <Link href="/dashboard/teachers">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {teacherList.length ? (
            <div className="teacher-mini-grid">
              {teacherList.slice(0, 3).map((t, i) => (
                <Link
                  href={`/kiosk/${t.slug}`}
                  className="teacher-mini"
                  key={t.id}
                >
                  <div className={`teacher-illustration tone-${i % 3}`}>
                    <GraduationCap size={44} strokeWidth={1.2} />
                    <span className="teacher-label">AI TEACHER</span>
                  </div>
                  <strong>{t.name}</strong>
                  <p>{t.description || "Your personal learning companion"}</p>
                  <span className="text-link">
                    {t.visual?.status === "ready"
                      ? "Start learning"
                      : "Avatar training"}{" "}
                    <ArrowUpRight size={14} />
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <GraduationCap size={34} />
              <h3>Your teaching team starts here</h3>
              <p>
                Create a teacher, add approved books and open a learning
                conversation.
              </p>
              {canManage(u.role) && (
                <Link href="/admin/agents/new" className="primary-button">
                  Create AI teacher <ArrowRight size={15} />
                </Link>
              )}
            </div>
          )}
        </section>
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Make room for learning</h2>
              <p>A good place to begin.</p>
            </div>
          </div>
          <div className="quick-links">
            {[
              [
                Library,
                "Build your library",
                "Upload books and trusted resources",
                "knowledge",
              ],
              [
                MessageCircle,
                "Leave no doubt behind",
                "Ask, explore and understand",
                "doubts",
              ],
              [
                ShieldCheck,
                "Learning with care",
                "Review concerns and next steps",
                canManage(u.role) ? "safety" : "platform",
              ],
            ].map(([Icon, title, sub, url]) => {
              const I = Icon as typeof BookOpen;
              return (
                <Link href={"/dashboard/" + url} key={String(title)}>
                  <span className="quick-icon">
                    <I size={19} />
                  </span>
                  <div>
                    <strong>{String(title)}</strong>
                    <small>{String(sub)}</small>
                  </div>
                  <ArrowUpRight size={16} />
                </Link>
              );
            })}
          </div>
          <div className="note-card">
            <span>THE GURUJI WAY</span>
            <p>
              “The best learning starts
              <br />
              with a little curiosity.”
            </p>
            <span className="note-flower">✳</span>
          </div>
        </section>
      </div>
      <section className="panel mt-6">
        <div className="section-heading">
          <div>
            <h2>On the learning calendar</h2>
            <p>Plan the period. Make every moment meaningful.</p>
          </div>
          <Link href="/dashboard/periods">
            Open Class Live <ArrowRight size={14} />
          </Link>
        </div>
        {periodList.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Subject</th>
                  <th>Date</th>
                  <th>Phase</th>
                </tr>
              </thead>
              <tbody>
                {periodList.reverse().map((p, i) => (
                  <tr key={i}>
                    <td>{p.title}</td>
                    <td>{p.subject}</td>
                    <td>{p.date}</td>
                    <td>
                      <span className="badge">{p.phase}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="quiet-empty">
            No periods planned yet. Your upcoming classes will appear here.
          </div>
        )}
      </section>
    </>
  );
}
