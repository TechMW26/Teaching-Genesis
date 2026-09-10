import { Wifi, ShieldCheck } from "lucide-react";
export default function Page() {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ANYWHERE ENGINE & GUARDRAIL</div>
          <h1>Platform readiness</h1>
          <p>
            A clear view of what works today and what needs a connected service
            or a physical pod.
          </p>
        </div>
        <Wifi size={25} />
      </div>
      <section className="panel feature-list">
        {[
          [
            "Connected teaching",
            "Available",
            "AI teacher creation, authenticated kiosks, book retrieval and per-account conversation memory run through the connected cloud services. Live AI sessions require internet.",
          ],
          [
            "Offline classroom resources",
            "Manual download available",
            "Approved books can be downloaded and lesson plans or worksheets printed before class. Full offline speech recognition, AI inference and device synchronisation require a local pod runtime and are not supplied by cloud Tavus.",
          ],
          [
            "Parent communication",
            "Dashboard available",
            "Linked parents can view their child’s records and save meeting messages. WhatsApp voice notes and IVR delivery need a messaging provider and approved sender configuration.",
          ],
          [
            "Physical pod & wall board",
            "Kiosk display available",
            "The inherited front/rear kiosk display supports browser-based presentation. Tamper detection, battery diagnostics, unattended start, room hardware and device-level kill switches require hardware integration.",
          ],
          [
            "Safety & content approval",
            "Application controls available",
            "School-scoped records, explicit student consent, book approval and a named-adult concern log are available. Schools remain responsible for consent verification, curriculum review and responding to concerns. Camera-based emotion inference is excluded.",
          ],
          [
            "Control Room integrations",
            "Organisation management available",
            "Superadmin can create, open and suspend organisations. UDISE+, DIKSHA and department-specific exports need authorised integration credentials and data mappings.",
          ],
        ].map(([name, status, desc]) => (
          <article key={name}>
            <div className="flex justify-between gap-3">
              <h3>{name}</h3>
              <span className="badge">{status}</span>
            </div>
            <p>{desc}</p>
          </article>
        ))}
      </section>
      <div className="muted flex gap-2 mt-5">
        <ShieldCheck size={15} /> AI-generated teaching content needs human
        review before classroom use.
      </div>
    </>
  );
}
