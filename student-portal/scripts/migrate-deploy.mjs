import { spawn } from "node:child_process";

const migrationVariable = ["MIGRATION_DATABASE_URL", "DIRECT_DATABASE_URL", "SUPABASE_DIRECT_DATABASE_URL", "SUPABASE_DATABASE_URL", "DATABASE_URL"].find((key) => process.env[key]);
const databaseUrl = migrationVariable ? process.env[migrationVariable] : undefined;
if (!databaseUrl) {
  console.error("Missing a migration database URL. Set MIGRATION_DATABASE_URL to the direct PostgreSQL connection string.");
  process.exit(1);
}

console.log(`Applying Prisma migrations with ${migrationVariable}.`);

const command = process.platform === "win32" ? (process.env.ComSpec ?? "cmd.exe") : "npx";
const args = process.platform === "win32" ? ["/d", "/s", "/c", "npx prisma migrate deploy"] : ["prisma", "migrate", "deploy"];
const child = spawn(command, args, {
  env: { ...process.env, DATABASE_URL: databaseUrl },
  stdio: "inherit",
});

const timeoutMs = Number(process.env.MIGRATION_TIMEOUT_MS ?? 90000);
const timeout = setTimeout(() => {
  console.error(`Prisma migration deployment timed out after ${timeoutMs}ms. Use a direct PostgreSQL connection in MIGRATION_DATABASE_URL; pooled Supabase connections are not suitable for migrations.`);
  if (process.platform === "win32" && child.pid) spawn(process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", `taskkill /pid ${child.pid} /t /f`], { stdio: "ignore" });
  else child.kill("SIGTERM");
}, timeoutMs);

child.on("exit", (code, signal) => {
  clearTimeout(timeout);
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
