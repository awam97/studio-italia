if (process.env.NODE_ENV !== "production") {
  console.log("Environment check passed for development (local fallback mode)." );
  process.exit(0);
}
const required = ["SESSION_SECRET"];
const missing = required.filter((key) => !process.env[key]);
if (process.env.NODE_ENV === "production") {
  if (!process.env.DATABASE_URL && !process.env.SUPABASE_DATABASE_URL) missing.push("DATABASE_URL or SUPABASE_DATABASE_URL");
  if (!process.env.APP_URL) missing.push("APP_URL");
  const stripeSecretKey = process.env.STUDIO_ITALIA_STRIPE_SECRET_KEY?.trim() || process.env.STRIPE_SECRET_KEY?.trim();
  const stripeWebhookSecret = process.env.STUDIO_ITALIA_STRIPE_WEBHOOK_SECRET?.trim() || process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const stripeConfigured = stripeSecretKey || stripeWebhookSecret;
  if (stripeConfigured && (!stripeSecretKey?.startsWith("sk_") || !stripeWebhookSecret?.startsWith("whsec_"))) missing.push("complete Stripe configuration or remove Stripe variables until payments are enabled");
  if (!process.env.APP_URL?.startsWith("https://")) console.error("APP_URL must use HTTPS in production");
  const databaseUrl = process.env.SUPABASE_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!databaseUrl?.startsWith("postgres")) console.error("DATABASE_URL or SUPABASE_DATABASE_URL must use PostgreSQL in production");
  const s3Ready = process.env.STORAGE_PROVIDER === "s3" && process.env.S3_BUCKET && process.env.S3_REGION;
  const supabaseReady = process.env.STORAGE_PROVIDER === "supabase" && process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_STORAGE_BUCKET;
  if (!s3Ready && !supabaseReady) missing.push("private document storage configuration");
}
if (missing.length) {
  console.error(`Missing environment variables: ${missing.join(", ")}`);
  process.exit(1);
}
console.log(`Environment check passed for ${process.env.NODE_ENV ?? "development"}.`);
