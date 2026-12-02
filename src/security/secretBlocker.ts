// src/security/secretBlocker.ts
import path from "node:path";
import { SecurityError } from "./errors.js";

const BLOCKED_EXTENSIONS = new Set([".pem", ".key", ".p12", ".pfx", ".jks", ".keystore"]);
const BLOCKED_NAMES = new Set([
  ".env",
  ".env.local",
  ".env.production",
  ".env.development",
  "id_rsa",
  "id_ed25519",
  "id_ecdsa",
]);

export function isSecretFile(fileName: string): boolean {
  const base = path.basename(fileName).toLowerCase();
  if (BLOCKED_NAMES.has(base)) return true;
  if (base.startsWith(".env")) return true;
  const ext = path.extname(base);
  return BLOCKED_EXTENSIONS.has(ext);
}

export function assertNotSecret(fileName: string): void {
  if (isSecretFile(fileName)) {
    throw new SecurityError("E_SECRET_BLOCKED", `Blocked secret file: ${fileName}`);
  }
}
