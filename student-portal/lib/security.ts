const loginAttempts = new Map<string, { count: number; resetAt: number }>();

export function getClientKey(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local-client";
}

export function isLoginRateLimited(key: string) {
  const now = Date.now();
  const current = loginAttempts.get(key);
  if (!current || current.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return false;
  }
  current.count += 1;
  return current.count > 10;
}

const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

// Per-instance limiter for unauthenticated endpoints such as password reset.
export function isRateLimited(bucket: string, key: string, limit: number, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const id = `${bucket}:${key}`;
  const current = rateLimitBuckets.get(id);
  if (!current || current.resetAt <= now) {
    rateLimitBuckets.set(id, { count: 1, resetAt: now + windowMs });
    return false;
  }
  current.count += 1;
  return current.count > limit;
}

export function validEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function validIsoDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const allowedOrigins = new Set([new URL(request.url).origin]);
    if (process.env.APP_URL?.startsWith("http")) allowedOrigins.add(new URL(process.env.APP_URL).origin);
    return allowedOrigins.has(origin);
  } catch {
    return false;
  }
}
