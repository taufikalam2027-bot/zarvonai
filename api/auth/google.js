import crypto from "node:crypto";
import { allowRequest, setOAuthState } from "../../lib/server-auth.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") { res.setHeader("Allow","GET"); return res.status(405).end(); }
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.ZARVON_SESSION_SECRET;
  if (!clientId || !secret || secret.length < 32 || !process.env.ZARVON_ADMIN_EMAIL) {
    return res.status(503).send("Google sign-in is not configured yet. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, ZARVON_ADMIN_EMAIL and ZARVON_SESSION_SECRET in Vercel.");
  }
  const ip = String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
  if (!allowRequest("google-login:"+ip, 20, 15*60*1000)) return res.status(429).send("Too many sign-in attempts. Try again later.");
  const state = crypto.randomBytes(32).toString("base64url");
  setOAuthState(res, state, req);
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = req.headers["x-forwarded-proto"] || "https";
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${proto}://${host}/api/auth/callback`;
  const params = new URLSearchParams({client_id:clientId,redirect_uri:redirectUri,response_type:"code",scope:"openid email profile",state,prompt:"select_account"});
  res.writeHead(302,{Location:"https://accounts.google.com/o/oauth2/v2/auth?"+params.toString()});
  res.end();
}
