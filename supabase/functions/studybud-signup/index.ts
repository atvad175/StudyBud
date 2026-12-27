import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Vary": "Origin",
};

const attemptBuckets = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_KEY = 5;
const MAX_TRACKED_KEYS = 5000;
const MAX_BODY_BYTES = 10 * 1024;

const commonPasswords = new Set([
  "password", "password1", "password123", "12345678", "123456789", "1234567890",
  "qwertyuiop", "qwerty123", "iloveyou", "welcome1", "abc12345", "letmein1",
  "studybud", "admin123", "football", "baseball", "sunshine", "princess",
]);

function isAllowedOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();
    if (url.protocol === "http:" && (host === "localhost" || host === "127.0.0.1")) return true;
    if (url.protocol !== "https:") return false;
    if (host === "studybud-five-puce.vercel.app") return true;
    if (host.startsWith("studybud-") && host.endsWith(".vercel.app")) return true;

    const extras = (Deno.env.get("STUDYBUD_ALLOWED_ORIGINS") || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    return extras.some((item) => {
      try {
        const allowed = new URL(item);
        return allowed.protocol === "https:" && allowed.host.toLowerCase() === url.host.toLowerCase();
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}

function jsonResponse(status: number, body: Record<string, unknown>, origin?: string | null) {
  const headers = new Headers(corsHeaders);
  if (origin && isAllowedOrigin(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return new Response(JSON.stringify(body), { status, headers });
}

// Cloudflare sets CF-Connecting-IP for hosted Edge Functions. Do not trust the
// left-most x-forwarded-for value because a caller can type it.
function clientIp(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf.slice(0, 64);
  const forwarded = (req.headers.get("x-forwarded-for") || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return (forwarded[forwarded.length - 1] || "unknown").slice(0, 64);
}

function consumeRateLimit(key: string): boolean {
  const now = Date.now();
  if (attemptBuckets.size >= MAX_TRACKED_KEYS) {
    for (const [bucketKey, state] of attemptBuckets) {
      if (state.resetAt <= now) attemptBuckets.delete(bucketKey);
    }
    while (attemptBuckets.size >= MAX_TRACKED_KEYS) {
      const oldestKey = attemptBuckets.keys().next().value;
      if (oldestKey === undefined) break;
      attemptBuckets.delete(oldestKey);
    }
  }

  const current = attemptBuckets.get(key);
  if (!current || current.resetAt <= now) {
    attemptBuckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  current.count += 1;
  return current.count <= MAX_PER_KEY;
}

function isStrongEnoughPassword(password: string, email: string): string {
  if (password.length < 8 || password.length > 128) {
    return "Password must be between 8 and 128 characters.";
  }
  if (new Set(password).size < 3) {
    return "Choose a stronger password with a mix of characters.";
  }
  const lowerPassword = password.toLowerCase();
  const lowerEmail = email.toLowerCase();
  const localPart = lowerEmail.split("@")[0] || "";
  if (commonPasswords.has(lowerPassword) || (localPart.length >= 4 && lowerPassword.includes(localPart))) {
    return "Choose a password that is not easy to guess.";
  }
  return "";
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    if (origin && !isAllowedOrigin(origin)) return new Response("Origin not allowed", { status: 403 });
    const headers = new Headers(corsHeaders);
    if (origin) headers.set("Access-Control-Allow-Origin", origin);
    return new Response("ok", { headers });
  }
  if (req.method !== "POST") return jsonResponse(405, { error: "Method not allowed." }, origin);
  if (origin && !isAllowedOrigin(origin)) return jsonResponse(403, { error: "Origin not allowed." });
  if (!req.headers.get("apikey")) return jsonResponse(401, { error: "Missing application key." }, origin);
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(500, { error: "Account creation is not configured on the server." }, origin);
  }

  const contentType = (req.headers.get("content-type") || "").toLowerCase();
  if (!contentType.startsWith("application/json")) {
    return jsonResponse(415, { error: "Send JSON with the Content-Type: application/json header." }, origin);
  }

  let rawBody = "";
  try {
    rawBody = await req.text();
  } catch {
    return jsonResponse(400, { error: "Invalid request body." }, origin);
  }
  if (rawBody.length > MAX_BODY_BYTES) {
    return jsonResponse(413, { error: "The request body is too large." }, origin);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse(400, { error: "Invalid request body." }, origin);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse(400, { error: "Invalid request body." }, origin);
  }

  const body = payload as Record<string, unknown>;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const fullName = typeof body.fullName === "string"
    ? body.fullName.replace(/\s+/g, " ").trim()
    : "";

  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) {
    return jsonResponse(400, { error: "Enter a valid email address." }, origin);
  }
  const passwordProblem = isStrongEnoughPassword(password, email);
  if (passwordProblem) return jsonResponse(400, { error: passwordProblem }, origin);
  if (!fullName || fullName.length > 100) {
    return jsonResponse(400, { error: "Enter a name of 1–100 characters." }, origin);
  }

  if (!consumeRateLimit("ip:" + clientIp(req)) || !consumeRateLimit("email:" + email)) {
    return jsonResponse(429, { error: "Too many account attempts. Wait 10 minutes and try once more." }, origin);
  }

  try {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (error) {
      const message = error.message.toLowerCase();
      if (
        message.includes("already registered") ||
        message.includes("already exists") ||
        message.includes("duplicate") ||
        message.includes("email_exists")
      ) {
        return jsonResponse(409, { error: "An account already exists for this email. Choose Sign in instead." }, origin);
      }
      console.error("StudyBud account creation failed:", error.code || "auth_admin_error");
      return jsonResponse(502, { error: "Supabase could not create the account. Try again once; if it persists, the server configuration needs attention." }, origin);
    }

    if (!data.user) {
      console.error("StudyBud account creation returned no user.");
      return jsonResponse(502, { error: "The account service returned no user record." }, origin);
    }

    return jsonResponse(201, { user: { id: data.user.id, email: data.user.email } }, origin);
  } catch (error) {
    console.error("StudyBud account endpoint failed:", error instanceof Error ? error.name : "UnknownError");
    return jsonResponse(500, { error: "The account service failed unexpectedly." }, origin);
  }
});
