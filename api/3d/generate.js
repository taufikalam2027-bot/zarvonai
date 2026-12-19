import { requireAuth, allowRequest } from "../../lib/server-auth.js";

function getIp(req) {
  return (req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim().slice(0, 80);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!requireAuth(req, res)) return;

  const ip = getIp(req);
  if (!allowRequest("3d-minute:" + ip, 2, 60 * 1000) ||
      !allowRequest("3d-daily:" + ip, 10, 24 * 60 * 60 * 1000)) {
    return res.status(429).json({ error: "Generation limit reached for now. Please try again later." });
  }

  const apiKey = process.env.TRIPO_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: "Tripo is not configured. Add TRIPO_API_KEY in Vercel." });
  }

  const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
  if (!prompt || prompt.length > 1024) {
    return res.status(400).json({ error: "Enter a prompt between 1 and 1024 characters." });
  }

  try {
    const upstream = await fetch("https://openapi.tripo3d.ai/v3/generation/text-to-model", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        prompt,
        model: "v3.1-20260211",
        texture: true,
        pbr: true,
        texture_quality: "detailed",
        geometry_quality: "detailed"
      })
    });
    const payload = await upstream.json();
    if (!upstream.ok || payload.code !== 0 || !payload.data?.task_id) {
      return res.status(upstream.status || 502).json({
        error: payload.message || payload.suggestion || "The 3D provider could not start the task."
      });
    }
    return res.status(202).json({ task_id: payload.data.task_id, status: "queued" });
  } catch {
    return res.status(502).json({ error: "Could not reach the 3D generation provider. Please try again." });
  }
}