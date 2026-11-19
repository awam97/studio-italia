import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, passwordHash: string) {
  try {
    const [salt, storedHash] = passwordHash.split(":");
    if (!salt || !storedHash) return false;
    const derivedHash = scryptSync(password, salt, 64);
    const expectedHash = Buffer.from(storedHash, "hex");
    return expectedHash.length === derivedHash.length && timingSafeEqual(expectedHash, derivedHash);
  } catch {
    return false;
  }
}
