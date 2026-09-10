import "server-only";

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cert, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";

import { serverEnv } from "@/lib/server-env";

function parseServiceAccount(): ServiceAccount {
  const configuredPath = serverEnv.firebaseServiceAccountPath;
  const localDevelopmentPath = join(
    process.env.HOME || "/tmp",
    ".config/genesis/firebase-service-account.json",
  );
  const credentialPath = configuredPath ||
    (process.env.NODE_ENV !== "production" && existsSync(localDevelopmentPath)
      ? localDevelopmentPath
      : undefined);
  const raw = serverEnv.firebaseServiceAccountJson
    ? serverEnv.firebaseServiceAccountJson
    : serverEnv.firebaseServiceAccountBase64
      ? Buffer.from(serverEnv.firebaseServiceAccountBase64, "base64").toString("utf8")
      : credentialPath
        ? readFileSync(/* turbopackIgnore: true */ credentialPath, "utf8")
      : undefined;

  if (!raw) {
    throw new Error(
      "Genesis data credentials are not configured",
    );
  }

  const account = JSON.parse(raw) as ServiceAccount & { private_key?: string };
  if (account.private_key) {
    account.private_key = account.private_key.replace(/\\n/g, "\n");
  }
  return account;
}

export function getAdminDatabase() {
  const app =
    getApps()[0] ??
    initializeApp({
      credential: cert(parseServiceAccount()),
      databaseURL: serverEnv.databaseUrl,
    });

  return getDatabase(app);
}
