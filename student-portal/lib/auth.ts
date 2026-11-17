import { demoUsers, type User } from "./roles";

export function authenticate(email: string, password: string): User | null {
  return (
    demoUsers.find(
      (user) => user.email === email.trim().toLowerCase() && user.password === password,
    ) ?? null
  );
}
