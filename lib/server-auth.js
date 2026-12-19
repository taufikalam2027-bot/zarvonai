import crypto from "node:crypto";

const COOKIE = "zarvon_session";
const SESSION_SECONDS = 6 * 60 * 60;

function sign(value, secret) {
  return crypto.createHmac("sha256", secret).update(value).digest("base64url");
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function parseCookies(header = "") {
  const values = {};
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    const raw = part.slice(index + 1).trim();
    try { values[key] = decodeURIComponent(raw); } catch { values[key] = ""; }
  }
  return values;
}

export function issueSession(res) {
  const secret = process.env.ZARVON_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("ZARVON_SESSION_SECRET must contain at least 32 characters.");
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const value = String(expires);
  const token = value + "." + sign(value, secret);
  const secure = process.env.NODE_ENV === "production" ? " Secure;" : "";
  res.setHeader("Set-Cookie", `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${SESSION_SECONDS};${secure}`);
}

export function clearSession(res) {
  const secure = process.env.NODE_ENV === "production" ? " Secure;" : "";
  res.setHeader("Set-Cookie", `${COOKIE}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0;${secure}`);
}

export function isAuthenticated(req) {
  const secret = process.env.ZARVON_SESSION_SECRET;
  if (!secret || secret.length < 32) return false;
  const token = parseCookies(req.headers.cookie || "")[COOKIE];
  if (!token) return false;
  const [expires, signature, extra] = token.split(".");
  if (extra || !/^\d+$/.test(expires || "") || Number(expires) < Math.floor(Date.now() / 1000)) return false;
  return safeEqual(signature || "", sign(expires, secret));
}

export function requireAuth(req, res) {
  if (isAuthenticated(req)) return true;
  res.status(401).json({ error: "Please sign in to use ZARVON AI." });
  return false;
}

// Basic per-instance throttling. For a distributed deployment, use a shared KV/database limiter.
const buckets = new Map();
export function allowRequest(key, limit, windowMs) {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}
