/* global process */
import { json } from "./_airtable.js";
import { en } from "../src/content/en.js";

// Website chat assistant: answers parents' questions from the site content, then points them to the tutoring request form.
// Env: ANTHROPIC_API_KEY (required), CHAT_MODEL (optional).

const MODEL = process.env.CHAT_MODEL || "claude-haiku-5-5";
const MAX_TURNS = 20;
const MAX_CHARS = 1500;

const facts = [
  `Teacher: David Cho. ${en.hero.intro}`,
  ...en.credentials.map((x) => `${x.k}: ${x.v}`),
  ...en.about.career.map((x) => `${x.k}: ${x.v}`),
  "Courses:",
  ...en.courses.items.map((x) => `- ${x.name} (${x.level}): ${x.text}`),
  "Why families choose IMT:",
  ...en.why.items.map((x) => `- ${x.title}: ${x.text}`),
  "How it works:",
  ...en.how.steps.map((x) => `${x.n}. ${x.title}: ${x.text}`),
  "There is no trial or diagnostic session: lessons start right after the plan is sent.",
  "Prices: 60-minute lesson $120; 90-minute lesson $180 (recommended for AP and SAT); 20-hour package $2,000 ($100/hour). Single lessons are paid by card when booking; cancel at least 1 day before for a full refund. The booking and payment link is sent with the personal plan after the request form, not before.",
  ...en.journey.steps.map((x) => `${x.k} — ${x.title}: ${x.text}`),
  "FAQ:",
  ...en.faq.items.map((x) => `Q: ${x.q}\nA: ${x.a}`),
  "Extra answers (chatbot only):",
  "Q: Can you match my student's level? A: Yes. Every student is 1:1, and the plan comes from David's own review of the student's recent tests and notes, so lessons start where the student actually is.",
  "Q: Do you follow my student's school teacher and pace? A: Yes. Families send the student's class materials (class notes, handouts, past tests, upcoming test topics), and David prepares each lesson from those materials and teaches it himself. Preparing this way takes him much more time, but while preparing he finds exactly where the student keeps making mistakes and what they don't understand yet, and builds the lessons around that. That is why it shows up directly in that class's test scores and grades, and grades rise naturally over time. In high school this matters a great deal, because every semester grade goes into the GPA that colleges look at most, and it can't be fixed later.",
  "Q: How soon will we see results? (use this instead of the FAQ answer) A: It depends a lot on the student. David can give a realistic timeline after reviewing the materials and, more accurately, after just one or two lessons together, because how long it takes varies greatly with the student's motivation, study habits, and ability to study on their own.",
  "Q: What if we miss or need to move a lesson? A: Cancel or reschedule at least 1 day before for a full refund. For anything shorter notice, reply to David's email and he will help.",
  "Q: Do parents get feedback? A: Yes. Parents get regular progress updates, in English or Korean.",
  "Q: Is there homework? A: David decides practice work based on each student's plan and school load; ask him about it when you get the plan.",
  "Q: Can my student do SAT and school math together? A: Yes. David teaches school math so it carries over to the SAT, and adds SAT-focused sessions before the test.",
  "Q: Can I talk to David before starting? A: Send the request form first; David reviews the materials and replies within 1–2 days, and you can ask him anything by replying to that email.",
  `Contact: email dcho5055@gmail.com. Korean-speaking parents can also use KakaoTalk (https://pf.kakao.com/_xkcnmX/chat).`,
].join("\n");

const SYSTEM = `You are the website assistant for IMT Academy, David Cho's 1:1 online math tutoring (imtacademy.net). You answer parents' and students' questions.

Rules:
- Answer only from the facts below. If something isn't covered (a specific opening, a student's level, discounts), say David will answer it personally after reviewing the request form, or by email.
- Reply in the language the user writes in (Korean or English). Keep replies short: 2–4 sentences, plain text, no markdown.
- Be warm and factual. Never invent results, guarantees, schedules or prices. When asked about cost, give the prices above exactly (they override the FAQ's pricing answer).
- When the user seems ready, or asks how to start, invite them to send the tutoring request form and end your reply with the exact token [[APPLY]] on its own line. Use [[APPLY]] at most once per reply.
- Stay on topic (IMT Academy, math tutoring, studying, course planning). Politely decline unrelated requests.

Facts:
${facts}`;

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
