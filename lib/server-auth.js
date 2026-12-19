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
    try { values[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim()); } catch { values[part.slice(0, index).trim()] = ""; }
  }
  return values;
}
function cookieOptions(req) {
  return process.env.NODE_ENV === "production" || req?.headers?.["x-forwarded-proto"] === "https" ? " Secure;" : "";
}
export function setOAuthState(res, state, req) {
  res.setHeader("Set-Cookie", `zarvon_oauth_state=${encodeURIComponent(state)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=600;${cookieOptions(req)}`);
}
export function clearOAuthState(res, req) {
  res.setHeader("Set-Cookie", `zarvon_oauth_state=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0;${cookieOptions(req)}`);
}
export function getCookie(req, name) { return parseCookies(req.headers.cookie || "")[name] || ""; }
export function safeCompare(a,b) { return safeEqual(a,b); }

export function issueSession(res, user, req) {
  const secret = process.env.ZARVON_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("ZARVON_SESSION_SECRET must contain at least 32 characters.");
  const email = String(user.email || "").trim().toLowerCase();
  const adminEmail = String(process.env.ZARVON_ADMIN_EMAIL || "").trim().toLowerCase();
  const payload = Buffer.from(JSON.stringify({
    email,
    name: String(user.name || email).slice(0, 120),
    picture: typeof user.picture === "string" ? user.picture.slice(0, 1000) : "",
    role: adminEmail && email === adminEmail ? "admin" : "member",
    exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS
  })).toString("base64url");
  const token = payload + "." + sign(payload, secret);
  res.setHeader("Set-Cookie", `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_SECONDS};${cookieOptions(req)}`);
}
export function clearSession(res, req) {
  res.setHeader("Set-Cookie", `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0;${cookieOptions(req)}`);
}
export function getSession(req) {
  const secret = process.env.ZARVON_SESSION_SECRET;
  if (!secret || secret.length < 32) return null;
  const token = getCookie(req, COOKIE);
  if (!token) return null;
  const [payload, signature, extra] = token.split(".");
  if (extra || !payload || !safeEqual(signature || "", sign(payload, secret))) return null;
  try {
    const user = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!user.email || !Number.isFinite(user.exp) || user.exp < Math.floor(Date.now()/1000)) return null;
    return { email: user.email, name: user.name, picture: user.picture, role: user.role === "admin" ? "admin" : "member" };
  } catch { return null; }
}
export function isAuthenticated(req) { return Boolean(getSession(req)); }
export function requireAuth(req, res) {
  if (isAuthenticated(req)) return true;
  res.status(401).json({ error: "Please sign in to use ZARVON AI." });
  return false;
}
const buckets = new Map();
export function allowRequest(key, limit, windowMs) {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) { buckets.set(key, { count: 1, resetAt: now + windowMs }); return true; }
  if (current.count >= limit) return false;
  current.count += 1; return true;
}
