import "server-only";

function read(name: string) {
  return process.env[name]?.trim();
}

export const serverEnv = {
  get appUrl() {
    return read("APP_URL") ?? "http://localhost:3000";
  },
  get databaseUrl() {
    return (
      read("FIREBASE_DATABASE_URL") ??
      "https://genesis-7428d-default-rtdb.asia-southeast1.firebasedatabase.app/"
    );
  },
  get firebaseServiceAccountJson() {
    return read("FIREBASE_SERVICE_ACCOUNT_JSON");
  },
  get firebaseServiceAccountBase64() {
    return read("FIREBASE_SERVICE_ACCOUNT_BASE64");
  },
  get firebaseServiceAccountPath() {
    return read("FIREBASE_SERVICE_ACCOUNT_PATH");
  },
  get elevenLabsApiKey() {
    return read("ELEVENLABS_API_KEY");
  },
  get tavusApiKey() {
    return read("TAVUS_API_KEY");
  },
  get adminPassword() {
    return read("ADMIN_PASSWORD");
  },
  get adminEmail() {
    return read("ADMIN_EMAIL");
  },
  get authSecret() {
    return read("AUTH_SECRET");
  },
  get tavusWebhookSecret() {
    return read("TAVUS_WEBHOOK_SECRET");
  },
};

export function requireEnv(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(`${name} is not configured`);
  }
  return value;
}
