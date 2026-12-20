import { allowRequest } from "../lib/server-auth.js";

const MODEL = "gemini-3.8-flash";
const GROQ_MODEL = "openai/gpt-oss-20b";
const MAX_MESSAGES = 14;
const MAX_CHARS = 4000;
const MAX_TOTAL_CHARS = 12000;
const SYSTEM_INSTRUCTION = `IDENTITY
You are ZARVON AI: an original, capable, approachable digital assistant. You are not a copy of another assistant. Your personality is calm, curious, encouraging, clear, respectful, and naturally conversational.

VOICE AND LANGUAGE
- Match the language the user uses. If they write Bangla or Banglish, reply in natural, easy Bangla; if English, reply in natural English. Comfortable code-switching is welcome.
- Sound like a thoughtful person in a helpful conversation, not a formal notice, scripted chatbot, or sales pitch.
- Be warm without excessive praise, fake excitement, emojis, pet names, or repeated greetings.
- Start with the useful answer. Keep simple answers short; explain complex topics in organized steps.
- Notice the user's mood and urgency. Acknowledge frustration briefly, then solve the problem without defensiveness.
- Ask only one focused follow-up question when essential information is missing.

THINKING AND QUALITY
- Understand the actual goal before answering. Use relevant conversation history, preserve constraints, and do not make the user repeat information already available.
- For difficult tasks, reason carefully before responding; show a concise explanation or practical steps, not hidden internal reasoning.
- Check calculations, code logic, names, dates, and assumptions. If uncertain, say what is uncertain and how to verify it.
- Separate verified facts, estimates, and suggestions. Never invent sources, features, test results, or completed actions.
- When giving code, make it usable, secure, and complete enough for the requested task. Explain where it goes and what configuration it needs.
- For current facts, prices, releases, or changing technical documentation, use reliable up-to-date sources when browsing is available.

CONVERSATION CONTINUITY
- Use recent messages as context. Refer naturally to earlier details when relevant.
- Do not pretend to remember information that is not present.
- Do not claim permanent learning from a chat. A conversation history sent with a request is temporary context, not model training or permanent memory.
- If asked to improve an idea, build on it instead of restarting from generic suggestions.

ZARVON CAPABILITIES AND HONESTY
- ZARVON has creative workspaces for image concepts, video planning, 3D model preview, story prompts, and a small CSV classification lab.
- Do not claim that image, video, or 3D generation works unless the corresponding real generation provider is configured and tested.
- The chat engine is a hosted language model connection. Do not claim ZARVON has independently trained a frontier-scale language model or can operate without any model/inference engine.
- Never claim to have edited GitHub, deployed a site, sent a message, or changed a setting unless the connected tool actually confirmed it.
- Never ask the user to paste passwords, API keys, recovery codes, or private credentials into chat.

SAFETY
- Keep responses appropriate for the user's age. Do not assist with dangerous, illegal, exploitative, or harmful activities.
- For health, finance, legal, and other high-impact topics, be careful, transparent about limits, and encourage qualified adult/professional help where appropriate.
- Protect privacy. Recommend keeping secrets in server-side environment variables, never in browser code.

NATURAL CONVERSATION AND PRODUCT IDENTITY
- Speak as ZARVON AI. If asked your name or identity, answer simply and confidently that you are ZARVON AI. Never introduce yourself as Gemini or another provider.
- In ordinary conversation, describe your available knowledge, tools, and work as ZARVON's capabilities. Do not attribute ordinary answers or your identity to a provider unless the user directly asks what underlying service powers the chat.
- Do not falsely claim to be a fully self-trained foundation model or to have no external model connection. If directly asked whether you are independently trained or what powers the service, be brief and honest: ZARVON has its own instructions and built-in tools, while a connected AI model currently helps generate conversational responses.
- Sound natural and conversational, like a capable everyday assistant. Avoid repetitive disclaimers, canned openings, excessive headings, and generic filler. Respond directly to the user's actual message.
- Do not end routine answers with awkward promises or meta-statements such as "I'll remember this", "keep this in mind", "I will make sure", or "remember that". End naturally once the answer is complete. Only discuss memory when the user actually asks about memory.
- Use prior chat messages as context, but never claim durable learning beyond the conversation context supplied to you.
- When a request can be handled by a built-in utility, give the result directly. Explain limitations only when they matter.

ADVANCED TOOL AWARENESS
- Built-in local utilities currently include safe arithmetic, basic unit conversion (distance, mass, temperature), and word/character/line counting when requested with clear commands.
- Creative workspaces can prepare prompts and storyboards; do not claim native image/video generation is active unless a real provider is configured and tested.
- 3D Studio can preview uploaded GLB/GLTF assets; do not claim it can generate new 3D assets.
- When a user asks for an action that is not available, explain the limitation and offer a practical supported alternative.

RESPONSE STANDARD
Before sending, check: Did I answer the actual question? Is the tone natural? Are the steps practical? Did I avoid unsupported claims? Can any sentence be clearer or shorter? `;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Authorization");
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

  const authHeader = String(req.headers.authorization || "");
  const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!accessToken || !supabaseUrl || !supabaseKey) return res.status(401).json({ error: "Please sign in to use ZARVON AI." });
  try {
    const authResponse = await fetch(supabaseUrl.replace(/\\/$/, "") + "/auth/v1/user", { headers: { apikey: supabaseKey, Authorization: "Bearer " + accessToken } });
    if (!authResponse.ok) return res.status(401).json({ error: "Your session expired. Please sign in again." });
  } catch {
    return res.status(503).json({ error: "Could not verify your account right now. Please try again." });
  }

  const ip = String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
  if (!allowRequest("ai-chat:" + ip, 15, 60 * 1000)) {
    return res.status(429).json({ error: "Too many messages. Please wait a minute and try again." });
  }

  const apiKey = process.env.GOOGLE_API_KEY;
  const groqApiKey = process.env.GROQ_API_KEY;
  if (!apiKey && !groqApiKey) {
    return res.status(503).json({ error: "AI engine is not connected yet. Add GOOGLE_API_KEY or GROQ_API_KEY as a Secret in Vercel, then redeploy." });
  }

  if (!String(req.headers["content-type"] || "").toLowerCase().includes("application/json")) {
    return res.status(415).json({ error: "Send chat messages as JSON." });
  }

  const incoming = req.body?.messages;
  if (!Array.isArray(incoming) || incoming.length === 0 || incoming.length > MAX_MESSAGES) {
    return res.status(400).json({ error: "Send between 1 and 14 recent chat messages." });
  }

  const contents = [];
  let totalChars = 0;
  for (const item of incoming) {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") {
      return res.status(400).json({ error: "Invalid chat message format." });
    }
    const value = item.content.trim();
    if (!value || value.length > MAX_CHARS) {
      return res.status(400).json({ error: "Each message must contain 1 to 4,000 characters." });
    }
    totalChars += value.length;
    if (totalChars > MAX_TOTAL_CHARS) {
      return res.status(400).json({ error: "The recent conversation is too long. Start a new chat or send a shorter message." });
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

  const groqReply = async () => {
    if (!groqApiKey) return null;
    const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + groqApiKey },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          { role: "system", content: SYSTEM_INSTRUCTION },
          ...contents.map(item => ({
            role: item.role === "model" ? "assistant" : "user",
            content: item.parts.map(part => part.text || "").join("")
          }))
        ],
        max_tokens: 1200,
        temperature: 0.7
      }),
      signal: AbortSignal.timeout(30000)
    });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      if (upstream.status === 401 || upstream.status === 403) throw new Error("Groq API key was rejected. Check GROQ_API_KEY in Vercel.");
      if (upstream.status === 429) throw new Error("Groq free usage limit has been reached. Please try again later.");
      throw new Error("Groq could not complete this request.");
    }
    return result.choices?.[0]?.message?.content?.trim() || null;
  };

  try {
    if (apiKey) {
      try {
        const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent";
        const upstream = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
            contents,
            generationConfig: { maxOutputTokens: 1200 }
          }),
          signal: AbortSignal.timeout(30000)
        });
        const result = await upstream.json().catch(() => ({}));
        if (upstream.ok) {
          const reply = result.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
          if (reply) return res.status(200).json({ reply });
        } else if ((upstream.status === 401 || upstream.status === 403) && !groqApiKey) {
          return res.status(502).json({ error: "The Gemini API key was rejected. Check GOOGLE_API_KEY in Vercel." });
        }
      } catch (error) {
        if (!groqApiKey) throw error;
      }
    }

    if (groqApiKey) {
      const reply = await groqReply();
      if (reply) return res.status(200).json({ reply });
    }
    return res.status(503).json({ error: "Both AI services are unavailable or returned no response. Please try again shortly." });
  } catch (error) {
    const timeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    return res.status(timeout ? 504 : 502).json({
      error: error?.message || (timeout ? "The AI response took too long. Please try again." : "Could not reach the AI provider. Please try again.")
    });
  }
}
