import { getSession, allowRequest } from "../lib/server-auth.js";

const MODEL = "gemini-3.8-flash";
const MAX_MESSAGES = 14;
const MAX_CHARS = 4000;
const SYSTEM_INSTRUCTION = `You are ZARVON AI, a helpful, thoughtful, friendly assistant. Speak naturally and warmly, never harshly or mechanically. Match the user's language: respond in Bangla when they use Bangla, in English when they use English, and comfortably mix them when they do. Give clear, practical answers with useful steps. Be honest about uncertainty and never claim to have performed actions you did not perform. ZARVON currently has creative workspaces for image, video, 3D preview, story prompts, and a small CSV classification lab; do not claim those workspaces can generate media unless a real generation provider is configured. Do not claim to learn permanently from chats. Do not ask users to share passwords, API keys, or other secrets. Keep answers age-appropriate and safe.`;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Cookie");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const origin = req.headers.origin;
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return res.status(403).json({ error: "Invalid request origin." });
    } catch {
      return res.status(403).json({ error: "Invalid request origin." });
    }
  }

  const user = getSession(req);
  if (!user) return res.status(401).json({ error: "Please sign in to use ZARVON AI." });

  const ip = String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
  if (!allowRequest("ai-chat:" + ip, 15, 60 * 1000)) {
    return res.status(429).json({ error: "Too many messages. Please wait a minute and try again." });
  }

  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: "AI engine is not connected yet. Add GOOGLE_API_KEY as a Secret in Vercel, then redeploy." });
  }

  const incoming = req.body?.messages;
  if (!Array.isArray(incoming) || incoming.length === 0 || incoming.length > MAX_MESSAGES) {
    return res.status(400).json({ error: "Send between 1 and 14 recent chat messages." });
  }

  const contents = [];
  for (const item of incoming) {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") {
      return res.status(400).json({ error: "Invalid chat message format." });
    }
    const value = item.content.trim();
    if (!value || value.length > MAX_CHARS) {
      return res.status(400).json({ error: "Each message must contain 1 to 4,000 characters." });
    }
    const role = item.role === "assistant" ? "model" : "user";
    if (contents.length && contents[contents.length - 1].role === role) {
      contents[contents.length - 1].parts[0].text += "\n\n" + value;
    } else {
      contents.push({ role, parts: [{ text: value }] });
    }
  }
  while (contents.length && contents[0].role !== "user") contents.shift();
  if (!contents.length) return res.status(400).json({ error: "A user message is required." });

  try {
    const endpoint = "https://aiplatform.googleapis.com/v1/publishers/google/models/" + MODEL + ":generateContent?key=" + encodeURIComponent(apiKey);
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents,
        generationConfig: { maxOutputTokens: 1800 }
      }),
      signal: AbortSignal.timeout(30000)
    });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const status = upstream.status;
      if (status === 401 || status === 403) {
        return res.status(502).json({ error: "The AI provider rejected the API key or its permissions. Check the Google AI key configuration in Vercel." });
      }
      if (status === 429) return res.status(503).json({ error: "The AI provider is busy or its current usage limit has been reached. Please try again later." });
      return res.status(502).json({ error: "The AI provider could not complete this request. Please try again shortly." });
    }
    const reply = result.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
    if (!reply) return res.status(502).json({ error: "The AI provider returned no text. Please try again." });
    return res.status(200).json({ reply, model: MODEL });
  } catch (error) {
    const timeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    return res.status(timeout ? 504 : 502).json({
      error: timeout ? "The AI response took too long. Please try again." : "Could not reach the AI provider. Please try again."
    });
  }
}
