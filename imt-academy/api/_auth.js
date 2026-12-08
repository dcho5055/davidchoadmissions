/* global process */
import { createHmac } from "node:crypto";

// Shared sign-in helpers for /api/portal and /api/admin. Files starting with "_" are not exposed as routes.
// Google OAuth web client ID (public value). Env GOOGLE_CLIENT_ID overrides it.
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "306794189841-701895v913vkrm6ob9qp01rj652a3ag2.apps.googleusercontent.com";

// Google accounts that may open imtacademy.net/admin/. Env ADMIN_EMAILS (comma-separated) overrides the default.
const ADMINS = (process.env.ADMIN_EMAILS || "dcho5055@gmail.com").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
export const isAdmin = (email) => ADMINS.includes(String(email || "").toLowerCase());

export function sign(payload) {
  const secret = process.env.PORTAL_SECRET || (process.env.AIRTABLE_TOKEN && createHmac("sha256", process.env.AIRTABLE_TOKEN).update("imt-portal-session-v1").digest("hex"));
  if (!secret) throw new Error("no signing secret");
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export async function verifyGoogle(credential) {
  const clientId = GOOGLE_CLIENT_ID;
  if (!clientId || typeof credential !== "string" || credential.length > 4096) return null;
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!res.ok) return null;
  const t = await res.json();
  const okIss = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
  if (t.aud !== clientId || !okIss || String(t.email_verified) !== "true" || !(Number(t.exp) * 1000 > Date.now())) return null;
  return { email: String(t.email).toLowerCase(), sub: String(t.sub), name: t.name || "" };
}
