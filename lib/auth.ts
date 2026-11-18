import { scryptSync, timingSafeEqual } from "node:crypto";
import { prisma } from "./prisma";
import { demoUsers, type User } from "./roles";

function verifyPassword(password: string, passwordHash: string) {
  const [salt, storedHash] = passwordHash.split(":");
  if (!salt || !storedHash) return false;
  const derivedHash = scryptSync(password, salt, 64);
  const expectedHash = Buffer.from(storedHash, "hex");
  return expectedHash.length === derivedHash.length && timingSafeEqual(expectedHash, derivedHash);
}

export async function authenticate(email: string, password: string): Promise<User | null> {
  if (process.env.NODE_ENV === "production") {
    const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user || !verifyPassword(password, user.passwordHash)) return null;
    return { id: user.id, name: user.name, email: user.email, passwordHash: user.passwordHash, role: user.role === "STUDENT" ? "student" : "advisor_admin" };
  }
  const user = demoUsers.find((item) => item.email === email.trim().toLowerCase());
  return user && verifyPassword(password, user.passwordHash) ? user : null;
}
