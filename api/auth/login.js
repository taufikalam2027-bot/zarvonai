import crypto from "node:crypto";
import { issueSession, allowRequest } from "../../lib/server-auth.js";

function getIp(req) {
  return (req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim().slice(0, 80);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const ip = getIp(req);
  if (!allowRequest("login:" + ip, 8, 15 * 60 * 1000)) {
    return res.status(429).json({ error: "Too many attempts. Please wait 15 minutes." });
  }

  const accessCode = process.env.ZARVON_ACCESS_CODE;
  const sessionSecret = process.env.ZARVON_SESSION_SECRET;
  if (!accessCode || accessCode.length < 12 || accessCode.length > 128 || !sessionSecret || sessionSecret.length < 32) {
    return res.status(503).json({ error: "Access protection is not configured. Set a 12–128 character ZARVON_ACCESS_CODE and a ZARVON_SESSION_SECRET of at least 32 characters in Vercel." });
  }

  const submitted = typeof req.body?.accessCode === "string" && req.body.accessCode.length <= 128 ? req.body.accessCode : "";
  const a = Buffer.from(submitted);
  const b = Buffer.from(accessCode);
  const matches = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!matches) return res.status(401).json({ error: "Incorrect access code." });

  try {
    issueSession(res);
    return res.status(200).json({ authenticated: true, expiresIn: 21600 });
  } catch {
    return res.status(503).json({ error: "Could not create a secure session. Check the session secret configuration." });
  }
}