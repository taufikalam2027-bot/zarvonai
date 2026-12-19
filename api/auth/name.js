import crypto from "node:crypto";
import { allowRequest, issueNameSession } from "../../lib/server-auth.js";
export default function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed"});}
 const host=req.headers["x-forwarded-host"]||req.headers.host,origin=req.headers.origin;
 if(origin&&host){try{if(new URL(origin).host!==host)return res.status(403).json({error:"Invalid request origin."});}catch{return res.status(403).json({error:"Invalid request origin."});}}
 const ip=String(req.headers["x-forwarded-for"]||"unknown").split(",")[0].trim();
 if(!allowRequest("name-login:"+ip,30,15*60*1000))return res.status(429).json({error:"Too many attempts. Please wait and try again."});
 const body=req.body||{},name=typeof body.name==="string"?body.name.trim().replace(/\s+/g," "):"";
 if(name.length<2||name.length>50||/[<>\u0000-\u001f]/.test(name))return res.status(400).json({error:"Enter a name between 2 and 50 characters."});
 let role="member";
 if(body.adminMode===true){
  const expected=process.env.ZARVON_ADMIN_PASSWORD,provided=typeof body.adminPassword==="string"?body.adminPassword:"";
  if(!expected||expected.length<16)return res.status(503).json({error:"Owner/Admin password has not been configured yet."});
  const a=Buffer.from(provided),b=Buffer.from(expected);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(401).json({error:"Incorrect Owner/Admin password."});
  role="admin";
 }
 try{issueNameSession(res,{name,role},req);return res.status(200).json({authenticated:true,user:{name,role}});}
 catch{return res.status(503).json({error:"Secure sign-in is not configured. Set ZARVON_SESSION_SECRET in Vercel."});}
}
