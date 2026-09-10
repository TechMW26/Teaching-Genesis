import { History } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { orgRef } from "@/lib/platform/store";
export default async function Page() {
  const u = await requireUser();
  const s = await orgRef(u.orgId, "conversations")
    .orderByChild("userId")
    .equalTo(u.id)
    .limitToLast(100)
    .get();
  const items = Object.values(s.val() || {}) as {
    id: string;
    teacherName: string;
    status: string;
    createdAt: string;
    summary?: string;
  }[];
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR LEARNING JOURNEY</div>
          <h1>Conversations</h1>
          <p>
            Pick up where you left off. Your teachers remember context across
            sessions.
          </p>
        </div>
        <History size={26} />
      </div>
      <section className="panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>AI teacher</th>
                <th>Started</th>
                <th>Status</th>
                <th>Memory</th>
              </tr>
            </thead>
            <tbody>
              {items.reverse().map((i) => (
                <tr key={i.id}>
                  <td>{i.teacherName}</td>
                  <td>{new Date(i.createdAt).toLocaleString()}</td>
                  <td>
                    <span className="badge">{i.status}</span>
                  </td>
                  <td>
                    {i.summary ? "Context saved" : "Provider memory enabled"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!items.length && (
          <div className="empty-state">
            <History size={30} />
            <h3>Your story starts with a conversation</h3>
            <p>
              Sessions with your AI teachers will appear here. Memory is private
              to your account and organisation.
            </p>
          </div>
        )}
      </section>
    </>
  );
}
