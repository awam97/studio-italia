export function getEnvironmentIssues() {
  const issues: string[] = [];
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32 || process.env.SESSION_SECRET.includes("replace-with")) issues.push("SESSION_SECRET must be a long random secret");
  if (process.env.NODE_ENV === "production") {
    const databaseUrl = process.env.SUPABASE_DATABASE_URL ?? process.env.DATABASE_URL;
    if (!databaseUrl?.startsWith("postgres")) issues.push("DATABASE_URL or SUPABASE_DATABASE_URL must point to PostgreSQL in production");
    if (!process.env.APP_URL?.startsWith("https://")) issues.push("APP_URL must use HTTPS in production");
    const stripeConfigured = process.env.STRIPE_SECRET_KEY || process.env.STRIPE_WEBHOOK_SECRET;
    if (stripeConfigured && (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_") || !process.env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_"))) {
      issues.push("Stripe configuration is incomplete; set both Stripe secrets or remove them until payments are enabled");
    }
    const s3Ready = process.env.STORAGE_PROVIDER === "s3" && process.env.S3_BUCKET && process.env.S3_REGION;
    const supabaseReady = process.env.STORAGE_PROVIDER === "supabase" && process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_STORAGE_BUCKET;
    if (!s3Ready && !supabaseReady) issues.push("Private S3 or Supabase document storage is required in production");
  }
  return issues;
}
