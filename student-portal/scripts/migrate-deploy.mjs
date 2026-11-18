import { spawn } from "node:child_process";

const databaseUrl = process.env.SUPABASE_DATABASE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("Missing DATABASE_URL or SUPABASE_DATABASE_URL for Prisma migration deployment.");
  process.exit(1);
}

const command = process.platform === "win32" ? (process.env.ComSpec ?? "cmd.exe") : "npx";
const args = process.platform === "win32" ? ["/d", "/s", "/c", "npx prisma migrate deploy"] : ["prisma", "migrate", "deploy"];
const child = spawn(command, args, {
  env: { ...process.env, DATABASE_URL: databaseUrl },
  stdio: "inherit",
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
