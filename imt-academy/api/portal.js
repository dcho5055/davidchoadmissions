/* global process, Buffer */
import { createHmac, timingSafeEqual } from "node:crypto";
import { BASE_ID, airtable, json } from "./_airtable.js";

// Student/parent portal at imtacademy.net/portal/ — sign in with Google.
// Google OAuth web client ID (public value). Env GOOGLE_CLIENT_ID overrides it.
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "306794189841-701895v913vkrm6ob9qp01rj652a3ag2.apps.googleusercontent.com";
// Session cookies are signed with PORTAL_SECRET, or a key derived from AIRTABLE_TOKEN when that isn't set.
// Access: Airtable "Logins" table. An Active login linked to Students sees those students.
// A Google account that isn't registered yet can sign up; it is saved inactive until David approves.

const T = {
  students: "tbl4YgL5fnWvWInUC",
  sessions: "tblUG4CQwZ501iJjL",
  requests: "tbl3HOsgDVhKaQ8Q2",
  logins: "tbls7FP7NuRYsKzan",
};
const REQ_FILES_FIELD = "fldXeMMzUKBN0MayR"; // Requests → Files
const COOKIE = "imt_portal";
const SESSION_DAYS = 30;
const MAX_BASE64 = 4_300_000;
const ALLOWED = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/;
const UPLOAD_WINDOW_MS = 2 * 60 * 60 * 1000;

const api = (table, qs = "") => `https://api.airtable.com/v0/${BASE_ID}/${table}${qs}`;
const str = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isRec = (id) => /^rec[A-Za-z0-9]{14}$/.test(id || "");
const q = (s) => String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'");

// ---------- session cookie ----------
function sign(payload) {
  const secret = process.env.PORTAL_SECRET || (process.env.AIRTABLE_TOKEN && createHmac("sha256", process.env.AIRTABLE_TOKEN).update("imt-portal-session-v1").digest("hex"));
  if (!secret) throw new Error("no signing secret");
  return createHmac("sha256", secret).update(payload).digest("base64url");
}
function makeCookie(loginId) {
  const exp = Date.now() + SESSION_DAYS * 864e5;
  const payload = `${loginId}.${exp}`;
  return `${COOKIE}=${payload}.${sign(payload)}; Path=/api/portal; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
}
const clearCookie = `${COOKIE}=; Path=/api/portal; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
function readSession(request) {
  const m = (request.headers.get("cookie") || "").match(new RegExp(`${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [id, exp, sig] = m[1].split(".");
  if (!isRec(id) || !(Number(exp) > Date.now()) || !sig) return null;
  const a = Buffer.from(sign(`${id}.${exp}`));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}
function withCookie(res, cookie) {
  res.headers.append("set-cookie", cookie);
  return res;
}

// ---------- Google ----------
async function verifyGoogle(credential) {
  const clientId = GOOGLE_CLIENT_ID;
  if (!clientId || typeof credential !== "string" || credential.length > 4096) return null;
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!res.ok) return null;
  const t = await res.json();
  const okIss = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
  if (t.aud !== clientId || !okIss || String(t.email_verified) !== "true" || !(Number(t.exp) * 1000 > Date.now())) return null;
  return { email: String(t.email).toLowerCase(), sub: String(t.sub), name: t.name || "" };
}

// ---------- data ----------
async function getLogin(id) {
  try {
    return await airtable(api(T.logins, `/${id}`));
  } catch {
    return null;
  }
}
async function byIds(table, ids, extra = "") {
  if (!ids?.length) return [];
  const ors = ids.slice(0, 100).map((id) => `RECORD_ID()='${id}'`).join(",");
  const f = encodeURIComponent(extra ? `AND(OR(${ors}), ${extra})` : `OR(${ors})`);
  const data = await airtable(api(table, `?filterByFormula=${f}`));
  return data.records || [];
}
// Students this login may see.
async function allowedStudents(login) {
  if (!login?.fields?.Active) return [];
  return byIds(T.students, login.fields.Students, "{Active}");
}

function me(login) {
  const f = login.fields;
  return { email: f.Login, name: f.Name || "", role: f.Role || "", active: Boolean(f.Active) };
}

async function studentData(st) {
  const s = st.fields;
  const [sessions, requests] = await Promise.all([
    byIds(T.sessions, s.Sessions, "{Show in portal}"),
    byIds(T.requests, s.Requests),
  ]);
  return {
    student: { id: st.id, name: s.Student, school: s.School || "", course: s.Course || "", lang: s["Portal language"] === "English" ? "en" : "ko" },
    sessions: sessions
      .map((r) => ({
        id: r.id,
        date: r.fields.Date || r.createdTime,
        title: r.fields.Session || "",
        topics: r.fields["Topics covered"] || "",
        struggles: r.fields.Struggles || "",
        homework: r.fields["Next steps - Student"] || "",
        next: r.fields["Next session"] || "",
        report: r.fields["Parent report (KO)"] || "",
      }))
      .sort((a, b) => b.date.localeCompare(a.date)),
    requests: requests
      .map((r) => ({
        id: r.id,
        text: r.fields.Request || "",
        by: r.fields["Submitted by"] || "",
        date: r.fields.Submitted || r.createdTime,
        testDate: r.fields["Test date"] || "",
        status: r.fields.Status || "New",
        files: (r.fields.Files || []).map((f) => f.filename),
        note: r.fields["David note"] || "",
      }))
      .sort((a, b) => b.date.localeCompare(a.date)),
  };
}

// GET /api/portal?config        → { clientId }
// GET /api/portal[?s=recStudent] → { me, students:[{id,name}], data } or 401
export async function GET(request) {
  const url = new URL(request.url);
  if (url.searchParams.has("config")) return json({ clientId: GOOGLE_CLIENT_ID });
  try {
    const id = readSession(request);
    const login = id && (await getLogin(id));
    if (!login) return withCookie(json({ error: "signed_out" }, 401), clearCookie);
    if (!login.fields.Active) return json({ me: me(login), pending: true, signupNote: login.fields["Sign-up note"] || "" });
    const students = await allowedStudents(login);
    if (!students.length) return json({ me: me(login), pending: true, signupNote: login.fields["Sign-up note"] || "" });
    const want = url.searchParams.get("s");
    const st = students.find((s) => s.id === want) || students[0];
    return json({ me: me(login), students: students.map((s) => ({ id: s.id, name: s.fields.Student })), data: await studentData(st) });
  } catch (e) {
    console.error(e);
    return json({ error: "server_error" }, 502);
  }
}

export async function POST(request) {
  let b;
  try {
    b = await request.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  try {
    // Sign in (or sign up) with a Google ID token.
    if (b?.action === "google") {
      const g = await verifyGoogle(b.credential);
      if (!g) return json({ error: "bad_google_token" }, 401);
      const f = encodeURIComponent(`LOWER({Login})='${q(g.email)}'`);
      const found = (await airtable(api(T.logins, `?maxRecords=1&filterByFormula=${f}`))).records?.[0];
      let login;
      if (found) {
        if (found.fields["Google user ID"] && found.fields["Google user ID"] !== g.sub) return json({ error: "account_mismatch" }, 403);
        login = await airtable(api(T.logins, `/${found.id}`), {
          method: "PATCH",
          body: JSON.stringify({ fields: { "Google user ID": g.sub, "Last login": new Date().toISOString(), ...(found.fields.Name ? {} : { Name: g.name }) } }),
        });
      } else {
        login = await airtable(api(T.logins), {
          method: "POST",
          body: JSON.stringify({ fields: { Login: g.email, Name: g.name, "Google user ID": g.sub, Active: false, "Last login": new Date().toISOString() } }),
        });
      }
      return withCookie(json({ ok: true }), makeCookie(login.id));
    }

    if (b?.action === "logout") return withCookie(json({ ok: true }), clearCookie);

    const id = readSession(request);
    const login = id && (await getLogin(id));
    if (!login) return json({ error: "signed_out" }, 401);

    // A not-yet-approved user tells David who they are.
    if (b.action === "signup") {
      if (login.fields.Active) return json({ ok: true });
      const role = b.role === "Parent" ? "Parent" : "Student";
      const note = [`Student name: ${str(b.studentName, 100)}`, str(b.note, 1000)].filter(Boolean).join("\n");
      await airtable(api(T.logins, `/${login.id}`), { method: "PATCH", body: JSON.stringify({ fields: { Role: role, "Sign-up note": note } }) });
      return json({ ok: true });
    }

    const students = await allowedStudents(login);
    const st = students.find((s) => s.id === b.studentId);
    if (!st) return json({ error: "forbidden" }, 403);

    // Attach one file to a request this student just created.
    if (b.action === "upload") {
      const { recordId, filename, contentType, data } = b;
      if (!isRec(recordId)) return json({ error: "bad_request" }, 400);
      if (!ALLOWED.test(contentType || "")) return json({ error: "bad_type" }, 400);
      if (typeof data !== "string" || !data.length || data.length > MAX_BASE64) return json({ error: "too_large" }, 413);
      const rec = await airtable(api(T.requests, `/${recordId}`));
      if (!(rec.fields.Student || []).includes(st.id)) return json({ error: "forbidden" }, 403);
      if (Date.now() - Date.parse(rec.createdTime) > UPLOAD_WINDOW_MS) return json({ error: "expired" }, 403);
      await airtable(`https://content.airtable.com/v0/${BASE_ID}/${recordId}/${REQ_FILES_FIELD}/uploadAttachment`, {
        method: "POST",
        body: JSON.stringify({ contentType, file: data, filename: String(filename || "file").replace(/[^\w.\- ]+/g, "_").slice(0, 120) }),
      });
      return json({ ok: true });
    }

    // New "what I want to learn next" request.
    const text = str(b.text, 4000);
    if (!text) return json({ error: "missing_fields" }, 400);
    const fields = {
      Request: text,
      Student: [st.id],
      Submitted: new Date().toISOString(),
      "Submitted by": login.fields.Role === "Parent" ? "Parent" : "Student",
      Status: "New",
    };
    if (/^\d{4}-\d{2}-\d{2}$/.test(str(b.testDate))) fields["Test date"] = b.testDate;
    const rec = await airtable(api(T.requests), { method: "POST", body: JSON.stringify({ fields }) });
    return json({ id: rec.id });
  } catch (e) {
    console.error(e);
    return json({ error: "server_error" }, 502);
  }
}
