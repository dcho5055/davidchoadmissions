/* global Buffer */
import { timingSafeEqual } from "node:crypto";
import { BASE_ID, airtable } from "./_airtable.js";
import { sign } from "./_auth.js";

// Sign-in session for parents, students and tutors. The cookie's path covers /api/portal and /api/portal/tutor.
const LOGINS = "tbls7FP7NuRYsKzan";
const COOKIE = "imt_portal";
const SESSION_DAYS = 30;
const isRec = (id) => /^rec[A-Za-z0-9]{14}$/.test(id || "");

export function makeCookie(loginId) {
  const exp = Date.now() + SESSION_DAYS * 864e5;
  const payload = `${loginId}.${exp}`;
  return `${COOKIE}=${payload}.${sign(payload)}; Path=/api/portal; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
}
export const clearCookie = `${COOKIE}=; Path=/api/portal; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
export function readSession(request) {
  const m = (request.headers.get("cookie") || "").match(new RegExp(`${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [id, exp, sig] = m[1].split(".");
  if (!isRec(id) || !(Number(exp) > Date.now()) || !sig) return null;
  const a = Buffer.from(sign(`${id}.${exp}`));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}
export function withCookie(res, cookie) {
  res.headers.append("set-cookie", cookie);
  return res;
}

export async function getLogin(id) {
  try {
    return await airtable(`https://api.airtable.com/v0/${BASE_ID}/${LOGINS}/${id}`);
  } catch {
    return null;
  }
}
