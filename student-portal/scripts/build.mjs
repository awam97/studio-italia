import { spawn } from "node:child_process";

const npxProgram = process.platform === "win32" ? (process.env.ComSpec ?? "cmd.exe") : "npx";

function npxArgs(args) {
  return process.platform === "win32" ? ["/d", "/s", "/c", `npx ${args.join(" ")}`] : args;
}

function run(program, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { env: process.env, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (signal) return reject(new Error(`${program} ${args.join(" ")} stopped with ${signal}`));
      if (code !== 0) return reject(new Error(`${program} ${args.join(" ")} exited with ${code}`));
      resolve();
    });
  });
}

try {
  await run(npxProgram, npxArgs(["prisma", "generate"]));
  if (process.env.NODE_ENV === "production") await run(process.execPath, ["scripts/check-env.mjs"]);
  if (process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production") await run(process.execPath, ["scripts/migrate-deploy.mjs"]);
  await run(npxProgram, npxArgs(["next", "build"]));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
