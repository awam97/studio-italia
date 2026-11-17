export type Role = "student" | "advisor_admin";

export type User = {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
};

export const demoUsers: User[] = [
  {
    id: "student-001",
    name: "Amina Mohammed",
    email: "student@studio-italia.local",
    password: "student123",
    role: "student",
  },
  {
    id: "advisor-001",
    name: "Giulia Conti",
    email: "advisor@studio-italia.local",
    password: "advisor123",
    role: "advisor_admin",
  },
];

export const roleLabels: Record<Role, string> = {
  student: "Student",
  advisor_admin: "Advisor / Consultant — Admin",
};

export function canManageStudents(role: Role): boolean {
  return role === "advisor_admin";
}
