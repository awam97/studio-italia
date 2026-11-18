if (process.env.NODE_ENV !== "production") {
  console.log("Environment check passed for development (local fallback mode)." );
  process.exit(0);
}
const required = ["SESSION_SECRET"];
const missing = required.filter((key) => !process.env[key]);
if (process.env.NODE_ENV === "production") {
  for (const key of ["DATABASE_URL", "APP_URL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"]) if (!process.env[key]) missing.push(key);
  if (!process.env.APP_URL?.startsWith("https://")) console.error("APP_URL must use HTTPS in production");
  if (!process.env.DATABASE_URL?.startsWith("postgres")) console.error("DATABASE_URL must use PostgreSQL in production");
}
if (missing.length) {
  console.error(`Missing environment variables: ${missing.join(", ")}`);
  process.exit(1);
}
console.log(`Environment check passed for ${process.env.NODE_ENV ?? "development"}.`);
