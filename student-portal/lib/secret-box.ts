import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { getSessionSecret } from "./session";

// Encrypts small secrets (such as OAuth refresh tokens) at rest with AES-256-GCM
// and a key derived from SESSION_SECRET. Each purpose gets its own key.

function keyFor(purpose: string) {
  return createHash("sha256").update(`studio-italia:${purpose}:${getSessionSecret()}`).digest();
}

export function sealSecret(purpose: string, value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor(purpose), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${encrypted.toString("base64url")}`;
}

/** Returns "" when the value cannot be decrypted, for example after SESSION_SECRET changed. */
export function openSecret(purpose: string, value: string) {
  try {
    const [version, iv, tag, encrypted] = value.split(":");
    if (version !== "v1" || !iv || !tag || !encrypted) return "";
    const decipher = createDecipheriv("aes-256-gcm", keyFor(purpose), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(encrypted, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}
