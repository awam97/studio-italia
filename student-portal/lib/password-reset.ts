import { createHash, randomBytes, randomUUID } from "node:crypto";
import { hashPassword, verifyPassword } from "./password";
import { prisma } from "./prisma";

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export const PASSWORD_MIN_LENGTH = 12;

export function validNewPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= PASSWORD_MIN_LENGTH && value.length <= 200;
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// Returns a raw token to put in the reset link, or null when no account uses
// this email. Callers must answer the same way in both cases.
export async function createPasswordResetToken(email: string): Promise<{ token: string; name: string; email: string } | null> {
  const normalized = email.trim().toLowerCase();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  if (process.env.NODE_ENV === "production") {
    const user = await prisma.user.findUnique({ where: { email: normalized }, select: { id: true, name: true, email: true } });
    if (!user) return null;
    await prisma.$transaction([
      // Only the newest link works.
      prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
      prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } }),
      prisma.auditLog.create({ data: { actorId: user.id, action: "PASSWORD_RESET_REQUESTED", entity: "User", entityId: user.id } }),
    ]);
    return { token, name: user.name, email: user.email };
  }
  const { readLocalData, saveLocalData } = await import("./local-repository");
  const data = await readLocalData();
  const user = data.users.find((item) => item.email.toLowerCase() === normalized);
  if (!user) return null;
  data.passwordResetTokens = [...(data.passwordResetTokens ?? []).filter((item) => item.userId !== user.id), { id: `reset-${randomUUID()}`, userId: user.id, tokenHash, expiresAt: expiresAt.toISOString(), createdAt: new Date().toISOString() }];
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: user.id, action: "PASSWORD_RESET_REQUESTED", entity: "User", entityId: user.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { token, name: user.name, email: user.email };
}

export async function isPasswordResetTokenValid(token: string) {
  const tokenHash = hashToken(token);
  if (process.env.NODE_ENV === "production") {
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    return Boolean(record && !record.usedAt && record.expiresAt > new Date());
  }
  const { readLocalData } = await import("./local-repository");
  const record = (await readLocalData()).passwordResetTokens?.find((item) => item.tokenHash === tokenHash);
  return Boolean(record && !record.usedAt && new Date(record.expiresAt) > new Date());
}

export async function resetPasswordWithToken(token: string, newPassword: string): Promise<{ ok: true } | { error: "INVALID_TOKEN" }> {
  const tokenHash = hashToken(token);
  const passwordHash = hashPassword(newPassword);
  if (process.env.NODE_ENV === "production") {
    const now = new Date();
    const done = await prisma.$transaction(async (tx) => {
      // Claim the token atomically so it can only be used once.
      const claimed = await tx.passwordResetToken.updateMany({ where: { tokenHash, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
      if (claimed.count !== 1) return false;
      const record = await tx.passwordResetToken.findUnique({ where: { tokenHash }, select: { userId: true } });
      if (!record) return false;
      await tx.user.update({ where: { id: record.userId }, data: { passwordHash, mustChangePassword: false } });
      await tx.passwordResetToken.deleteMany({ where: { userId: record.userId, tokenHash: { not: tokenHash } } });
      await tx.auditLog.create({ data: { actorId: record.userId, action: "PASSWORD_RESET_COMPLETED", entity: "User", entityId: record.userId } });
      return true;
    });
    return done ? { ok: true } : { error: "INVALID_TOKEN" };
  }
  const { readLocalData, saveLocalData } = await import("./local-repository");
  const data = await readLocalData();
  const record = data.passwordResetTokens?.find((item) => item.tokenHash === tokenHash);
  const user = record ? data.users.find((item) => item.id === record.userId) : undefined;
  if (!record || !user || record.usedAt || new Date(record.expiresAt) <= new Date()) return { error: "INVALID_TOKEN" };
  record.usedAt = new Date().toISOString();
  user.passwordHash = passwordHash;
  delete user.mustChangePassword;
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: user.id, action: "PASSWORD_RESET_COMPLETED", entity: "User", entityId: user.id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { ok: true };
}

// Used on first sign-in, when an account was created with a temporary password.
export async function setOwnPassword(userId: string, newPassword: string): Promise<{ ok: true } | { error: "NOT_FOUND" | "SAME_PASSWORD" }> {
  const passwordHash = hashPassword(newPassword);
  if (process.env.NODE_ENV === "production") {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, passwordHash: true } });
    if (!user) return { error: "NOT_FOUND" };
    if (verifyPassword(newPassword, user.passwordHash)) return { error: "SAME_PASSWORD" };
    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: false } }),
      prisma.auditLog.create({ data: { actorId: userId, action: "TEMPORARY_PASSWORD_REPLACED", entity: "User", entityId: userId } }),
    ]);
    return { ok: true };
  }
  const { readLocalData, saveLocalData } = await import("./local-repository");
  const data = await readLocalData();
  const user = data.users.find((item) => item.id === userId);
  if (!user) return { error: "NOT_FOUND" };
  if (user.passwordHash && verifyPassword(newPassword, user.passwordHash)) return { error: "SAME_PASSWORD" };
  user.passwordHash = passwordHash;
  delete user.mustChangePassword;
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: userId, action: "TEMPORARY_PASSWORD_REPLACED", entity: "User", entityId: userId, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { ok: true };
}
