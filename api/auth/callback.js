import { clearOAuthState, getCookie, issueSession, safeCompare } from "../../lib/server-auth.js";

function redirectError(res) { res.writeHead(302,{Location:"/?authError=google"}); res.end(); }
export default async function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).end();}
  const stateCookie=getCookie(req,"zarvon_oauth_state");
  const state=typeof req.query?.state==="string"?req.query.state:"";
  clearOAuthState(res,req);
  if(!stateCookie||!state||!safeCompare(stateCookie,state)||req.query?.error) return redirectError(res);
  const code=typeof req.query?.code==="string"?req.query.code:"";
  const clientId=process.env.GOOGLE_CLIENT_ID, clientSecret=process.env.GOOGLE_CLIENT_SECRET;
  if(!code||!clientId||!clientSecret||!process.env.ZARVON_ADMIN_EMAIL) return redirectError(res);
  const host=req.headers["x-forwarded-host"]||req.headers.host;
  const proto=req.headers["x-forwarded-proto"]||"https";
  const redirectUri=process.env.GOOGLE_REDIRECT_URI||`${proto}://${host}/api/auth/callback`;
  try {
    const tokenResponse=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code,client_id:clientId,client_secret:clientSecret,redirect_uri:redirectUri,grant_type:"authorization_code"})});
    if(!tokenResponse.ok) return redirectError(res);
    const tokens=await tokenResponse.json();
    if(typeof tokens.id_token!=="string") return redirectError(res);
    const verifyResponse=await fetch("https://oauth2.googleapis.com/tokeninfo?id_token="+encodeURIComponent(tokens.id_token));
    if(!verifyResponse.ok) return redirectError(res);
    const claims=await verifyResponse.json();
    if(claims.aud!==clientId||claims.iss!=="https://accounts.google.com"||claims.email_verified!=="true"||!claims.email) return redirectError(res);
    issueSession(res,{email:claims.email,name:claims.name||claims.email,picture:claims.picture||""},req);
    res.writeHead(302,{Location:"/"});res.end();
  } catch { return redirectError(res); }
}
