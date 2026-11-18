import { spawn } from "node:child_process";

const migrationVariable = ["MIGRATION_DATABASE_URL", "DIRECT_DATABASE_URL", "SUPABASE_DIRECT_DATABASE_URL", "SUPABASE_DATABASE_URL", "DATABASE_URL"].find((key) => process.env[key]);
const databaseUrl = migrationVariable ? process.env[migrationVariable] : undefined;
if (!databaseUrl) {
  console.error("Missing a migration database URL. Set MIGRATION_DATABASE_URL to the direct PostgreSQL connection string.");
  process.exit(1);
}

console.log(`Applying Prisma migrations with ${migrationVariable}.`);

const timeoutMs = Number(process.env.MIGRATION_TIMEOUT_MS ?? 90000);
const baselineMigration = process.env.MIGRATION_BASELINE_MIGRATION ?? "20261118000000_initial";
const allowExistingSchemaBaseline = process.env.MIGRATION_BASELINE_EXISTING_SCHEMA === "1";

function runPrisma(args) {
  return new Promise((resolve) => {
    const command = process.platform === "win32" ? (process.env.ComSpec ?? "cmd.exe") : "npx";
    const commandArgs = process.platform === "win32" ? ["/d", "/s", "/c", `npx prisma ${args.join(" ")}`] : ["prisma", ...args];
    const child = spawn(command, commandArgs, {
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    let timedOut = false;
    const forward = (stream, chunk) => {
      output += chunk.toString();
      stream.write(chunk);
    };
    child.stdout.on("data", (chunk) => forward(process.stdout, chunk));
    child.stderr.on("data", (chunk) => forward(process.stderr, chunk));
    const timeout = setTimeout(() => {
      timedOut = true;
      console.error(`Prisma migration command timed out after ${timeoutMs}ms. Use an IPv4-compatible Supabase session pooler for Vercel, or a direct PostgreSQL connection where IPv6 is available.`);
      if (process.platform === "win32" && child.pid) spawn(process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", `taskkill /pid ${child.pid} /t /f`], { stdio: "ignore" });
      else child.kill("SIGTERM");
    }, timeoutMs);
    child.on("error", (error) => {
      clearTimeout(timeout);
      resolve({ code: 1, output: `${output}\n${error.message}`, timedOut });
    });
    child.on("exit", (code, signal) => {
      clearTimeout(timeout);
      resolve({ code: signal ? 1 : code ?? 1, output, timedOut });
    });
  });
}

const firstAttempt = await runPrisma(["migrate", "deploy"]);
if (firstAttempt.code === 0) process.exit(0);

if (!allowExistingSchemaBaseline || !firstAttempt.output.includes("P3005")) process.exit(firstAttempt.code);

console.warn(`Existing schema detected. Marking the verified baseline migration ${baselineMigration} as applied before retrying.`);
const baselineAttempt = await runPrisma(["migrate", "resolve", "--applied", baselineMigration]);
if (baselineAttempt.code !== 0) process.exit(baselineAttempt.code);

const retryAttempt = await runPrisma(["migrate", "deploy"]);
process.exit(retryAttempt.code);
