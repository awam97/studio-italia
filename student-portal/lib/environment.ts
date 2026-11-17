export function getEnvironmentIssues() {
  const issues: string[] = [];
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32 || process.env.SESSION_SECRET.includes("replace-with")) issues.push("SESSION_SECRET must be a long random secret");
  if (process.env.NODE_ENV === "production") {
    issues.push("Production authentication must be connected to the user database; demo authentication is disabled");
    if (!process.env.DATABASE_URL?.startsWith("postgres")) issues.push("DATABASE_URL must point to PostgreSQL in production");
    if (!process.env.APP_URL?.startsWith("https://")) issues.push("APP_URL must use HTTPS in production");
    if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_")) issues.push("STRIPE_SECRET_KEY is required in production");
    if (!process.env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_")) issues.push("STRIPE_WEBHOOK_SECRET is required in production");
    if (process.env.STORAGE_PROVIDER !== "s3" || !process.env.S3_BUCKET || !process.env.S3_REGION) issues.push("S3 document storage is required in production");
  }
  return issues;
}
