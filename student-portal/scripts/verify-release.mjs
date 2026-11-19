const baseUrl = process.env.BASE_URL?.replace(/\/$/, "");

if (!baseUrl) {
  console.error("Set BASE_URL to the deployed HTTPS URL before running the release gate.");
  process.exit(1);
}

let response;
try {
  response = await fetch(`${baseUrl}/api/health`, { headers: { accept: "application/json" } });
} catch (error) {
  console.error(`Could not reach ${baseUrl}/api/health: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}

let body;
try {
  body = await response.json();
} catch {
  console.error(`The health endpoint returned non-JSON content (HTTP ${response.status}).`);
  process.exit(1);
}

const failures = [];
if (response.status !== 200) failures.push(`health endpoint returned HTTP ${response.status}`);
if (body.status !== "ok") failures.push(`service status is ${body.status ?? "unknown"}`);
if (body.checks?.environment !== "passed") failures.push("environment check did not pass");
if (body.checks?.database !== "passed") failures.push("database check did not pass");
if (body.checks?.payments !== "live") failures.push("Stripe is not using a live secret key");
if (body.checks?.demoAccounts !== "not-detected") failures.push("demo accounts are still present or could not be checked");
if (body.checks?.launch !== "ready") failures.push(`launch gate is ${body.checks?.launch ?? "unknown"}`);
if (Array.isArray(body.launchIssues) && body.launchIssues.length) failures.push(...body.launchIssues.map((issue) => `health: ${issue}`));

if (failures.length) {
  console.error("Release gate failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Release gate passed for ${baseUrl}: production checks are ready.`);
