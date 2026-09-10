import { ZodError } from "zod";

export async function apiError(error: unknown) {
  if (error instanceof Response) return error.headers.get("content-type")?.includes("application/json") ? error : Response.json({error: await error.text()}, {status:error.status});
  if (error instanceof ZodError) {
    return Response.json(
      { error: "Invalid request", issues: error.issues },
      { status: 400 },
    );
  }
  const rawMessage = error instanceof Error ? error.message : "Unexpected server error";
  const paymentRequired = /Tavus 402|payment required/i.test(rawMessage);
  const message = paymentRequired
    ? "Genesis visual service credits or an active plan are required"
    : rawMessage
    .replace(/ELEVENLABS_API_KEY is not configured/gi, "Genesis voice credentials are not configured")
    .replace(/TAVUS_API_KEY is not configured/gi, "Genesis visual credentials are not configured")
    .replace(/ELEVENLABS_API_KEY/gi, "Genesis voice credentials")
    .replace(/TAVUS_API_KEY/gi, "Genesis visual credentials")
    .replace(/FIREBASE_[A-Z0-9_]+/g, "Genesis data credentials")
    .replace(/BLOB_READ_WRITE_TOKEN/gi, "Genesis media credentials")
    .replace(/ElevenLabs/gi, "Genesis voice")
    .replace(/Tavus/gi, "Genesis visual")
    .replace(/Firebase/gi, "Genesis data")
    .replace(/Vercel/gi, "Genesis hosting")
    .replace(/Daily/gi, "Genesis video")
    .replace(/Phoenix/gi, "Genesis visual engine")
    .replace(/WebRTC/gi, "Genesis live");
  const configurationError = rawMessage.includes("is not configured");
  return Response.json({ error: message }, { status: configurationError ? 503 : paymentRequired ? 402 : 500 });
}
