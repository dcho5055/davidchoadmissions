import { BASE_ID, airtable, json } from "../_airtable.js";
import { getLogin, readSession } from "../_session.js";

// Tutor page at imtacademy.net/tutor/. A tutor is an Active login with Role "Tutor" and sees only the Active students
// linked to it: their materials and lesson records. Never parent contacts, package time, inquiries or David's own notes.
// New lesson records stay hidden from families until David publishes them on the admin page; nothing here sends email.

const STUDENTS = "tbl4YgL5fnWvWInUC";
const SESSIONS = "tblUG4CQwZ501iJjL";
const REQUESTS = "tbl3HOsgDVhKaQ8Q2";
const REQUEST_STATUS = ["New", "Planned", "Done"];

const api = (table, rest = "") => `https://api.airtable.com/v0/${BASE_ID}/${table}${rest}`;
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isRec = (id) => typeof id === "string" && /^rec[A-Za-z0-9]{14}$/.test(id);
const isDay = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
const byDate = (a, b) => String(b.date).localeCompare(String(a.date));

// Records by id, 50 at a time so the request stays short.
async function byIds(table, ids, extra = "") {
  const out = [];
  for (let i = 0; i < ids.length; i += 50) {
    const or = `OR(${ids.slice(i, i + 50).map((id) => `RECORD_ID()='${id}'`).join(",")})`;
    const d = await airtable(api(table, `?filterByFormula=${encodeURIComponent(extra ? `AND(${or}, ${extra})` : or)}`));
    out.push(...(d.records || []));
  }
  return out;
}

// { login, students } for a signed-in tutor, otherwise null.
async function tutor(request) {
  const id = readSession(request);
  const login = id && (await getLogin(id));
  if (!login?.fields.Active || login.fields.Role !== "Tutor") return null;
  return { login, students: await byIds(STUDENTS, login.fields.Students || [], "{Active}") };
}

const lesson = (b) => ({
  "Topics covered": str(b.topics, 8000) || null,
  Struggles: str(b.struggles, 8000) || null,
  "Next steps - Student": str(b.homework, 8000) || null,
  "Next session": str(b.next, 200) || null,
  "Parent report (KO)": str(b.report, 12000) || null,
});

export async function GET(request) {
  try {
    const me = await tutor(request);
    if (!me) return json({ error: "signed_out" }, 401);
    const links = (k) => [...new Set(me.students.flatMap((s) => s.fields[k] || []))];
    const [requests, sessions] = await Promise.all([byIds(REQUESTS, links("Requests")), byIds(SESSIONS, links("Sessions"))]);
    return json({
      name: me.login.fields.Name || me.login.fields.Login,
      students: me.students.map(({ id, fields: f }) => ({ id, name: f.Student || "", course: f.Course || "", school: f.School || "", grade: f.Grade || "" })).sort((a, b) => a.name.localeCompare(b.name)),
      requests: requests.map(({ id, createdTime, fields: f }) => ({
        id, student: f.Student?.[0] || "", text: f.Request || "", by: f["Submitted by"] || "", date: f.Submitted || createdTime, testDate: f["Test date"] || "",
        status: f.Status || "New", note: f["David note"] || "", files: (f.Files || []).map((x) => ({ name: x.filename, url: x.url })),
      })).sort(byDate),
      sessions: sessions.map(({ id, createdTime, fields: f }) => ({
        id, student: f["Student record"]?.[0] || "", title: f.Session || "", date: f.Date || createdTime, minutes: f.Minutes || 0, topics: f["Topics covered"] || "",
        struggles: f.Struggles || "", homework: f["Next steps - Student"] || "", next: f["Next session"] || "", report: f["Parent report (KO)"] || "", show: Boolean(f["Show in portal"]),
      })).sort(byDate),
    });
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
    const me = await tutor(request);
    if (!me) return json({ error: "signed_out" }, 401);
    const mine = (ids) => (ids || []).some((id) => me.students.some((s) => s.id === id));

    if (b.action === "lesson" && !b.id) {
      const st = me.students.find((s) => s.id === b.student);
      const minutes = Math.min(Number(b.minutes) || 0, 600);
      if (!st) return json({ error: "forbidden" }, 403);
      if (!isDay(b.day) || minutes <= 0 || !str(b.topics, 8000)) return json({ error: "missing_lesson" }, 400);
      const [, m, d] = b.day.split("-").map(Number);
      const rec = await airtable(api(SESSIONS), {
        method: "POST",
        body: JSON.stringify({ fields: {
          Session: `${st.fields.Student} ${st.fields["Portal language"] === "English" ? "math" : "수학"} (${m}/${d})`,
          Student: st.fields.Student,
          "Student record": [st.id],
          Date: `${b.day}T17:00:00.000Z`, // midday in the US, so the Eastern date is the day the tutor picked
          Minutes: minutes,
          "Next steps - David": `튜터 ${me.login.fields.Name || me.login.fields.Login} 작성`,
          "Show in portal": false,
          ...lesson(b),
        } }),
      });
      return json({ id: rec.id });
    }

    if (!isRec(b.id)) return json({ error: "bad_request" }, 400);
    if (b.action === "lesson") {
      const rec = await airtable(api(SESSIONS, `/${b.id}`));
      if (!mine(rec.fields["Student record"])) return json({ error: "forbidden" }, 403);
      if (rec.fields["Show in portal"]) return json({ error: "published" }, 409); // families already see it; David edits it
      await airtable(api(SESSIONS, `/${b.id}`), { method: "PATCH", body: JSON.stringify({ fields: lesson(b) }) });
      return json({ id: b.id });
    }
    if (b.action === "request") {
      if (!REQUEST_STATUS.includes(b.status)) return json({ error: "bad_request" }, 400);
      const rec = await airtable(api(REQUESTS, `/${b.id}`));
      if (!mine(rec.fields.Student)) return json({ error: "forbidden" }, 403);
      await airtable(api(REQUESTS, `/${b.id}`), { method: "PATCH", body: JSON.stringify({ fields: { Status: b.status, "David note": str(b.note, 4000) || null } }) });
      return json({ id: b.id });
    }
    return json({ error: "bad_request" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "server_error" }, 502);
  }
}
