import { getSession } from "../../lib/server-auth.js";
export default function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Method not allowed"});}
  const user=getSession(req);
  return res.status(200).json({authenticated:Boolean(user),user});
}
