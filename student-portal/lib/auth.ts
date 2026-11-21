import { prisma } from "./prisma";
import { readLocalData } from "./local-repository";
import { verifyPassword } from "./password";
import { demoUsers, type User } from "./roles";

export async function authenticate(email: string, password: string): Promise<User | null> {
  if (process.env.NODE_ENV === "production") {
    const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user || !verifyPassword(password, user.passwordHash)) return null;
    return { id: user.id, name: user.name, email: user.email, passwordHash: user.passwordHash, role: user.role === "STUDENT" ? "student" : user.role === "IT_ADMIN" ? "it_admin" : "advisor_admin" };
  }
  const normalizedEmail = email.trim().toLowerCase();
  const data = await readLocalData();
  const localUser = data.users.find((item) => item.email === normalizedEmail);
  const fallbackUser = demoUsers.find((item) => item.email === normalizedEmail);
  const passwordHash = localUser?.passwordHash ?? fallbackUser?.passwordHash;
  if (!passwordHash || !verifyPassword(password, passwordHash)) return null;
  if (localUser) return { id: localUser.id, name: localUser.name, email: localUser.email, passwordHash, role: localUser.role };
  return fallbackUser ?? null;
}
