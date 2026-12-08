/* global process, Buffer */
import { createHmac, timingSafeEqual } from "node:crypto";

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

// ---------- admin session cookie (separate from the portal's) ----------
const ADMIN_COOKIE = "imt_admin";
const ADMIN_DAYS = 7;
const cookie = (value, age) => `${ADMIN_COOKIE}=${value}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
const signAdmin = (payload) => sign(`admin-v1|${payload}`);
export const clearAdminCookie = cookie("", 0);
// Only call with an email that Google has just verified and isAdmin() accepts.
export function adminCookie(email) {
  const payload = `${Buffer.from(email).toString("base64url")}.${Date.now() + ADMIN_DAYS * 864e5}`;
  return cookie(`${payload}.${signAdmin(payload)}`, ADMIN_DAYS * 86400);
}
// The signed-in admin's email, or null.
export function readAdmin(request) {
  const m = (request.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${ADMIN_COOKIE}=([^;]+)`));
  if (!m) return null;
  const [e, exp, sig] = m[1].split(".");
  if (!e || !sig || !(Number(exp) > Date.now())) return null;
  const a = Buffer.from(signAdmin(`${e}.${exp}`));
  const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const email = Buffer.from(e, "base64url").toString();
  return isAdmin(email) ? email : null;
}
