export type Role = "student" | "advisor_admin" | "it_admin";

export type User = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
};

export const demoUsers: User[] = [
  {
    id: "student-001",
    name: "Amina Mohammed",
    email: "student@studio-italia.local",
    passwordHash: "04c9a90bf73127ce5795265293994343:5fd0809fce4baace678c4ec73b38170bca38d79cc23df4769a74b9031241050a9a7bbbd27928df1122818c93e3fb1f3c64bde051aaa18c0ee4db2d0c9ccd873a",
    role: "student",
  },
  {
    id: "advisor-001",
    name: "Giulia Conti",
    email: "advisor@studio-italia.local",
    passwordHash: "3a4db7fd99fd234d3170a63b3b2f4078:323d032020921ca32a10ccf403fe856bd6308d0b5ce041463849e1c1c31bc709c2cee0f695efa6bdb0f01ebaa39711171675d3994b85d9288c965566dfeccb11",
    role: "advisor_admin",
  },
  {
    id: "it-admin-001",
    name: "Studio Italia IT Admin",
    email: "itadmin@studio-italia.local",
    passwordHash: "04c9a90bf73127ce5795265293994343:5fd0809fce4baace678c4ec73b38170bca38d79cc23df4769a74b9031241050a9a7bbbd27928df1122818c93e3fb1f3c64bde051aaa18c0ee4db2d0c9ccd873a",
    role: "it_admin",
  },
];

export const roleLabels: Record<Role, string> = {
  student: "Student",
  advisor_admin: "Advisor / Consultant — Admin",
  it_admin: "IT Administrator",
};

export function canManageStudents(role: Role): boolean {
  return role === "advisor_admin";
}
