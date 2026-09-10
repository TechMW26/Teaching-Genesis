export default function Page() {
  const routes = [
    [
      "POST",
      "/api/auth/login",
      "Email/password sign-in. Sets an HTTP-only session cookie.",
    ],
    [
      "POST",
      "/api/auth/organisation",
      "Superadmin switches the active organisation.",
    ],
    [
      "GET / POST",
      "/api/kiosks",
      "List or create AI teachers in the current organisation; Guruji request shape retained.",
    ],
    [
      "GET / PATCH / DELETE",
      "/api/kiosks/{id}",
      "Read, update or remove a teacher. Manager access only.",
    ],
    [
      "POST",
      "/api/kiosks/{id}/visual",
      "Train or reconcile the Tavus visual avatar.",
    ],
    [
      "POST / DELETE",
      "/api/public/kiosks/{slug}/tavus-session",
      "Start or end the signed-in user’s private session. Historical URL retained; authentication required.",
    ],
    [
      "GET / POST / PATCH / DELETE",
      "/api/knowledge",
      "List, upload, refresh, approve or remove book documents. POST uses multipart file, grade and subject.",
    ],
    [
      "GET / POST / PATCH",
      "/api/platform/{collection}",
      "Organisation-scoped academic records. Collections include curriculum, periods, doubts, assessments, mastery, values, careers, parents, attendance, staff, resources and safety.",
    ],
    [
      "GET / POST / PATCH",
      "/api/platform/accounts",
      "Manage members and revoke access. Elevated role assignment is restricted.",
    ],
    [
      "GET / POST / PATCH",
      "/api/platform/organisations",
      "Superadmin organisation lifecycle.",
    ],
  ];
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">DEVELOPER REFERENCE</div>
          <h1>Platform API</h1>
          <p>
            Guruji-compatible teacher APIs, with server-enforced organisation
            and account permissions.
          </p>
        </div>
      </div>
      <section className="panel feature-list">
        {routes.map(([method, path, desc]) => (
          <article key={path}>
            <span className="badge">{method}</span>
            <h3 className="mt-3 font-mono text-sm!">{path}</h3>
            <p>{desc}</p>
          </article>
        ))}
      </section>
    </>
  );
}
