import { requireAuth } from "../../../lib/server-auth.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!requireAuth(req, res)) return;

  const apiKey = process.env.TRIPO_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: "Tripo is not configured. Add TRIPO_API_KEY in Vercel." });
  }
  const taskId = typeof req.query?.taskId === "string" ? req.query.taskId : "";
  if (!/^[a-zA-Z0-9_-]{8,100}$/.test(taskId)) {
    return res.status(400).json({ error: "Invalid task ID." });
  }

  try {
    const upstream = await fetch(`https://openapi.tripo3d.ai/v3/tasks/${encodeURIComponent(taskId)}`, {
      headers: { "Authorization": `Bearer ${apiKey}` }
    });
    const payload = await upstream.json();
    if (!upstream.ok || payload.code !== 0 || !payload.data) {
      return res.status(upstream.status || 502).json({
        error: payload.message || payload.suggestion || "Could not retrieve the generation task."
      });
    }
    const task = payload.data;
    return res.status(200).json({
      task_id: task.task_id || taskId,
      status: task.status,
      progress: task.progress ?? null,
      model_url: task.output?.model_url || null,
      error: task.message || null
    });
  } catch {
    return res.status(502).json({ error: "Could not reach the 3D generation provider." });
  }
}