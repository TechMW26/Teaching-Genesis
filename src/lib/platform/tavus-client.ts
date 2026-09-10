import "server-only";
export async function tavusRequest<T>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
): Promise<T> {
  const r = await fetch("https://tavusapi.com/v2/" + path, {
    method,
    headers: {
      "x-api-key": process.env.TAVUS_API_KEY || "",
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(45000),
    cache: "no-store",
  });
  if (!r.ok)
    throw new Error(
      `Teacher service returned ${r.status}. Please retry or check the provider configuration.`,
    );
  const t = await r.text();
  return (t ? JSON.parse(t) : {}) as T;
}
