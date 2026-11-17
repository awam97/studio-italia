import { scryptSync, timingSafeEqual } from "node:crypto";
import { demoUsers, type User } from "./roles";

export function authenticate(email: string, password: string): User | null {
  const user = demoUsers.find((item) => item.email === email.trim().toLowerCase());
  if (!user) return null;
  const [salt, storedHash] = user.passwordHash.split(":");
  const derivedHash = scryptSync(password, salt, 64);
  const expectedHash = Buffer.from(storedHash, "hex");
  return expectedHash.length === derivedHash.length && timingSafeEqual(expectedHash, derivedHash) ? user : null;
}
