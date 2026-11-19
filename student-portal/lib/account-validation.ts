import { validEmail } from "./security";

export function parseNewAccount(body: Record<string, unknown>, { requirePassword }: { requirePassword: boolean }) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (name.length < 2 || name.length > 120) return { error: "Name must contain between 2 and 120 characters" };
  if (!validEmail(email)) return { error: "Enter a valid email address" };
  if (requirePassword && (password.length < 12 || password.length > 200)) return { error: "Password must contain between 12 and 200 characters" };
  return { name, email, password };
}
