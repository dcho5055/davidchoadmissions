/* global process, Buffer */
import { createHmac, timingSafeEqual } from "node:crypto";
import { SYSTEM } from "./_knowledge.js";

// SMS assistant: Twilio posts each incoming text here; we reply with a short answer from the same knowledge as the website chat.
// Env: ANTHROPIC_API_KEY, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN (required); SMS_WEBHOOK_URL, CHAT_MODEL (optional).
// Twilio handles STOP / START / HELP keywords itself.

const MODEL = process.env.CHAT_MODEL || "claude-haiku-5-5";
const WEBHOOK_URL = process.env.SMS_WEBHOOK_URL || "https://imtacademy.net/api/sms";
const HISTORY = 10;

const SMS_RULES = `

You are now answering by text message (SMS), not on the website.
- Keep each reply under 450 characters, plain text, no markdown or emoji lists.
- Instead of the [[APPLY]] token, when the person is ready to start, give the request form link: https://imtacademy.net/start/ (English) or https://imtacademy.net/ko/start/ (Korean).
- If they ask for David personally, or the question needs him, say David will text or email them back soon.`;

function twiml(text) {
  const esc = String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const body = text ? `<Response><Message>${esc}</Message></Response>` : "<Response/>";
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>${body}`, { headers: { "content-type": "text/xml" } });
}

function validSignature(signature, params) {
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!token || !signature) return false;
  const data = WEBHOOK_URL + Object.keys(params).sort().map((k) => k + params[k]).join("");
  const expected = createHmac("sha1", token).update(Buffer.from(data, "utf-8")).digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function history(us, them, currentSid) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const auth = "Basic " + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
  const base = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json?PageSize=${HISTORY}`;
  const get = (q) => fetch(`${base}&${q}`, { headers: { authorization: auth } }).then((r) => (r.ok ? r.json() : { messages: [] }));
  const [inbound, outbound] = await Promise.all([
    get(`From=${encodeURIComponent(them)}&To=${encodeURIComponent(us)}`),
    get(`From=${encodeURIComponent(us)}&To=${encodeURIComponent(them)}`),
  ]);
  return [...(inbound.messages || []), ...(outbound.messages || [])]
    .filter((m) => m.sid !== currentSid && m.body)
    .sort((x, y) => Date.parse(x.date_created) - Date.parse(y.date_created))
    .slice(-HISTORY)
    .map((m) => ({ role: m.from === them ? "user" : "assistant", content: m.body.slice(0, 1500) }));
}

export async function POST(request) {
  const params = Object.fromEntries(new URLSearchParams(await request.text()));
  if (!validSignature(request.headers.get("x-twilio-signature"), params)) return new Response("forbidden", { status: 403 });

  const text = String(params.Body || "").trim().slice(0, 1500);
  if (!text) return twiml("");

  try {
    let msgs = await history(params.To, params.From, params.MessageSid).catch(() => []);
    // Claude needs alternating turns that start with the user.
    msgs = [...msgs, { role: "user", content: text }].reduce((acc, m) => {
      const last = acc[acc.length - 1];
      if (last && last.role === m.role) last.content += "\n" + m.content;
      else acc.push({ ...m });
      return acc;
    }, []);
    while (msgs.length && msgs[0].role !== "user") msgs.shift();

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: MODEL, max_tokens: 400, system: SYSTEM + SMS_RULES, messages: msgs }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${data?.error?.message || res.statusText}`);
    const reply = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n")
      .replace(/\[\[APPLY\]\]/g, "https://imtacademy.net/start/").trim();
    return twiml(reply || "Thanks for your message! David will get back to you soon.");
  } catch (e) {
    console.error("sms failed", e);
    return twiml("Thanks for your message! David will get back to you soon. You can also email dcho5055@gmail.com.");
  }
}
