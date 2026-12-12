/* global process, Buffer */
import { BASE_ID, airtable, json } from "../_airtable.js";
import { getLogin, readSession } from "../_session.js";
import { GRADES_TABLE, alertEmails, cleanRows, findAlerts, parseRows, summary } from "../_grades.js";

// School grades in the portal (imtacademy.net/portal/). A student or parent uploads screenshots of the school's grade
// page (e.g. Schoology); Claude reads the courses and grades; the student checks the numbers and confirms. When a course's
// percent dropped 1 point or more since the last confirmed upload, the record is flagged and the Airtable automation "Grade alert → email" emails
// David (and the parent if "Grade alert to parent" is ticked). The student is then asked for that course's detail page.
// Env: ANTHROPIC_API_KEY, ANTHROPIC_MODEL (optional).

const STUDENTS = "tbl4YgL5fnWvWInUC";
// Grade alert emails are paused: drops are still recorded ("Alert courses"), but Alert is not ticked, so the
// Airtable automation "Grade alert → email David and parent" sends nothing. Set to true to turn emails back on.
const ALERTS_ON = false;
const SHOTS_FIELD = "fldX6TonDxpZmsZXf"; // Grade reports → Screenshots
const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const MAX_BASE64 = 4_300_000;
const ALLOWED = /^image\/(jpeg|png|webp)$/;
const WINDOW_MS = 2 * 60 * 60 * 1000; // a report can be changed for 2 hours after it was started
const MAX_SHOTS = 4;

const api = (table, rest = "") => `https://api.airtable.com/v0/${BASE_ID}/${table}${rest}`;
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isRec = (id) => typeof id === "string" && /^rec[A-Za-z0-9]{14}$/.test(id);

// { login, student } when the signed-in parent/student may see this student, otherwise null.
async function access(request, studentId) {
  const id = readSession(request);
  const login = id && (await getLogin(id));
  if (!login?.fields.Active || !["Parent", "Student"].includes(login.fields.Role)) return null;
  if (!isRec(studentId) || !(login.fields.Students || []).includes(studentId)) return null;
  const student = await airtable(api(STUDENTS, `/${studentId}`));
  // Only students subscribed to the grade tracking service (admin page → "Grade tracking").
  return student.fields.Active && student.fields["Grade tracking"] ? { login, student } : null;
}

async function reportsOf(student) {
  const ids = student.fields["Grade reports"] || [];
  const out = [];
  for (let i = 0; i < ids.length; i += 50) {
    const f = encodeURIComponent(`OR(${ids.slice(i, i + 50).map((x) => `RECORD_ID()='${x}'`).join(",")})`);
    out.push(...((await airtable(api(GRADES_TABLE, `?filterByFormula=${f}`))).records || []));
  }
  return out;
}

// ---------- reading the screenshots ----------
async function images(rec) {
  const out = [];
  for (const a of (rec.fields.Screenshots || []).slice(0, MAX_SHOTS)) {
    const type = /^image\/(jpeg|png|webp|gif)$/.test(a.type || "") ? a.type : "image/jpeg";
    const r = await fetch(a.url);
    if (!r.ok) continue;
    out.push({ type: "image", source: { type: "base64", media_type: type, data: Buffer.from(await r.arrayBuffer()).toString("base64") } });
  }
  return out;
}

const OVERVIEW = `These are screenshots of a U.S. student's school grade page (e.g. Schoology, PowerSchool, Canvas).
List every course with its current overall grade exactly as shown. Do not guess: if a course shows no grade, leave it out.
Answer with JSON only, no other text:
{"rows":[{"course":"Algebra 2 Honors","percent":87.5,"letter":"B+"}],"note":"one short sentence about anything unclear, or empty"}
percent: a number without %, or null if not shown. letter: as shown (A, A-, B+ ...), or "" if not shown.
If the images are not a grade page, answer {"rows":[],"note":"not a grade page"}.`;

const DETAIL = (course) => `These are screenshots of the detail grade page of one course (${course}) from a U.S. school system.
Write a short summary in Korean for the teacher, using only what is visible:
1. 영역별 점수와 비중 (예: Tests 40% — 72%, Quizzes 30% — 91%, Homework 30% — 60%)
2. 낮은 점수나 0점·미제출(missing) 과제 목록 (날짜, 이름, 점수)
3. 최근 흐름 한 줄
Do not diagnose causes. If something is unreadable, say so. Plain text, no markdown headings.`;

async function claude(content, maxTokens) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, messages: [{ role: "user", content }] }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${data?.error?.message || res.statusText}`);
  return (data.content || []).filter((x) => x.type === "text").map((x) => x.text).join("\n").trim();
}

export function parseOverview(text) {
  const m = String(text).match(/\{[\s\S]*\}/);
  try {
    const o = JSON.parse(m ? m[0] : "{}");
    return { rows: cleanRows(o.rows), note: str(o.note, 500) };
  } catch {
    return { rows: [], note: "" };
  }
}

// ---------- actions ----------
async function own(rec, studentId) {
  if (!(rec.fields.Student || []).includes(studentId)) return "forbidden";
  if (Date.now() - Date.parse(rec.createdTime) > WINDOW_MS) return "expired";
  return "";
}

const actions = {
  async start(b, { login, student }) {
    const detail = b.kind === "detail";
    const course = str(b.course, 80);
    if (detail && !course) return json({ error: "missing_course" }, 400);
    const now = new Date().toISOString();
    const rec = await airtable(api(GRADES_TABLE), {
      method: "POST",
      body: JSON.stringify({ fields: {
        Report: `${student.fields.Student} — ${detail ? course : "grades"} — ${now.slice(0, 10)}`,
        Student: [student.id],
        Kind: detail ? "Course detail" : "Overview",
        ...(detail ? { Course: course } : {}),
        Status: "Uploading",
        Submitted: now,
        "Submitted by": login.fields.Role === "Parent" ? "Parent" : "Student",
      } }),
    });
    return json({ id: rec.id });
  },

  async upload(b, { student }) {
    const { recordId, filename, contentType, data } = b;
    if (!isRec(recordId)) return json({ error: "bad_request" }, 400);
    if (!ALLOWED.test(contentType || "")) return json({ error: "bad_type" }, 400);
    if (typeof data !== "string" || !data.length || data.length > MAX_BASE64) return json({ error: "too_large" }, 413);
    const rec = await airtable(api(GRADES_TABLE, `/${recordId}`));
    const bad = await own(rec, student.id);
    if (bad) return json({ error: bad }, 403);
    if ((rec.fields.Screenshots || []).length >= MAX_SHOTS) return json({ error: "too_many" }, 400);
    await airtable(`https://content.airtable.com/v0/${BASE_ID}/${recordId}/${SHOTS_FIELD}/uploadAttachment`, {
      method: "POST",
      body: JSON.stringify({ contentType, file: data, filename: String(filename || "grades.jpg").replace(/[^\w.\- ]+/g, "_").slice(0, 120) }),
    });
    return json({ ok: true });
  },

  // Overview: returns the rows for the student to check. Course detail: saves a summary for David and finishes.
  async read(b, { student }) {
    if (!process.env.ANTHROPIC_API_KEY) return json({ error: "not_configured" }, 503);
    if (!isRec(b.recordId)) return json({ error: "bad_request" }, 400);
    const rec = await airtable(api(GRADES_TABLE, `/${b.recordId}`));
    const bad = await own(rec, student.id);
    if (bad) return json({ error: bad }, 403);
    const imgs = await images(rec);
    if (!imgs.length) return json({ error: "no_images" }, 400);

    if (rec.fields.Kind === "Course detail") {
      const note = await claude([...imgs, { type: "text", text: DETAIL(rec.fields.Course || "") }], 3000);
      await airtable(api(GRADES_TABLE, `/${rec.id}`), { method: "PATCH", body: JSON.stringify({ fields: { "AI note": note.slice(0, 20000), Status: "Confirmed" } }) });
      return json({ done: true });
    }

    const { rows, note } = parseOverview(await claude([...imgs, { type: "text", text: OVERVIEW }], 2000));
    await airtable(api(GRADES_TABLE, `/${rec.id}`), {
      method: "PATCH",
      body: JSON.stringify({ fields: { Grades: JSON.stringify(rows), "AI note": note || null, Status: rows.length ? "Needs check" : "Unreadable" } }),
    });
    return json({ rows, note });
  },

  // The student checked (and maybe corrected) the rows.
  async confirm(b, { student }) {
    if (!isRec(b.recordId)) return json({ error: "bad_request" }, 400);
    const rec = await airtable(api(GRADES_TABLE, `/${b.recordId}`));
    const bad = await own(rec, student.id);
    if (bad) return json({ error: bad }, 403);
    if (rec.fields.Kind === "Course detail" || rec.fields.Status === "Confirmed") return json({ error: "bad_request" }, 400);
    const rows = cleanRows(b.rows);
    if (!rows.length) return json({ error: "missing_rows" }, 400);

    const s = student.fields;
    const previous = (await reportsOf(student))
      .filter((r) => r.id !== rec.id && r.fields.Status === "Confirmed" && r.fields.Kind !== "Course detail")
      .sort((a, c) => String(c.fields.Submitted || c.createdTime).localeCompare(String(a.fields.Submitted || a.createdTime)))[0];
    // Alert when any course dropped 1 point or more (by percent) since the last confirmed report.
    const alerts = findAlerts(rows, previous ? parseRows(previous.fields.Grades) : []);
    const name = s.Student || "";
    const mails = alerts.length ? alertEmails(name, alerts) : null;
    const toParent = Boolean(ALERTS_ON && alerts.length && s["Grade alert to parent"] && s["Parent email"]);
    await airtable(api(GRADES_TABLE, `/${rec.id}`), {
      method: "PATCH",
      body: JSON.stringify({ fields: {
        Grades: JSON.stringify(rows),
        Status: "Confirmed",
        "Student name": name,
        "Alert courses": alerts.map((a) => `${a.course}: ${a.before} → ${a.now}`).join("\n") || null,
        "Detail requested": alerts.map((a) => a.course).join("\n") || null,
        "Alert to parent": toParent,
        "Parent email": toParent ? s["Parent email"] : null,
        "Parent language": s["Portal language"] === "English" ? "English" : "Korean",
        "Alert email (KO)": mails?.ko || null,
        "Alert email (EN)": mails?.en || null,
        Alert: ALERTS_ON && alerts.length > 0, // set last: the automation starts when this is ticked
      } }),
    });
    return json({ alerts: ALERTS_ON ? alerts.map((a) => a.course) : [] });
  },
};

// GET /api/portal/grades?s=recStudent → { latest, series, detailWanted, details }
export async function GET(request) {
  try {
    const a = await access(request, new URL(request.url).searchParams.get("s"));
    if (!a) return json({ error: "forbidden" }, 403);
    return json(summary(await reportsOf(a.student)));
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
    if (!Object.hasOwn(actions, b?.action)) return json({ error: "bad_request" }, 400);
    const a = await access(request, b.studentId);
    if (!a) return json({ error: "forbidden" }, 403);
    return await actions[b.action](b, a);
  } catch (e) {
    console.error(e);
    return json({ error: b?.action === "read" ? "read_failed" : "server_error" }, 502);
  }
}
