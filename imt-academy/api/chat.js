/* global process */
import { json } from "./_airtable.js";
import { SYSTEM } from "./_knowledge.js";

// Website chat assistant: answers parents' questions from the site content, then points them to the tutoring request form.
// Env: ANTHROPIC_API_KEY (required), CHAT_MODEL (optional).

const MODEL = process.env.CHAT_MODEL || "claude-haiku-5-5";
const MAX_TURNS = 20;
const MAX_CHARS = 1500;

export async function POST(request) {
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: "not_configured" }, 503);
  let messages;
  try {
    ({ messages } = await request.json());
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  if (!Array.isArray(messages) || !messages.length || messages.length > MAX_TURNS * 2) return json({ error: "bad_request" }, 400);
  const clean = messages.map((m) => ({
    role: m?.role === "assistant" ? "assistant" : "user",
    content: String(m?.content || "").slice(0, MAX_CHARS),
  })).filter((m) => m.content.trim());
  if (!clean.length || clean[clean.length - 1].role !== "user") return json({ error: "bad_request" }, 400);

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: MODEL, max_tokens: 600, system: SYSTEM, messages: clean }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${data?.error?.message || res.statusText}`);
    const reply = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
    return json({ reply });
  } catch (e) {
    console.error("chat failed", e);
    return json({ error: "failed" }, 502);
  }
}
