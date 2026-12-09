import { BASE_ID, TABLE_ID, airtable, json } from "./_airtable.js";
import { packageHours } from "./_hours.js";
import { adminCookie, clearAdminCookie, isAdmin, readAdmin, verifyGoogle } from "./_auth.js";
import { GRADES_TABLE, summary as gradeSummary } from "./_grades.js";

// David's admin page at imtacademy.net/admin/. Only Google accounts in isAdmin() get in;
// every request re-checks the signed cookie. Nothing here deletes records or sends email.

const T = {
  students: "tbl4YgL5fnWvWInUC",
  sessions: "tblUG4CQwZ501iJjL",
  requests: "tbl3HOsgDVhKaQ8Q2",
  logins: "tbls7FP7NuRYsKzan",
  inquiries: TABLE_ID,
  grades: GRADES_TABLE,
};
const REQUEST_STATUS = ["New", "Planned", "Done"];
const INQUIRY_STATUS = ["New", "Analyzing", "Proposal sent", "Trial booked", "Enrolled", "Not a fit"];

const api = (table, qs = "") => `https://api.airtable.com/v0/${BASE_ID}/${table}${qs}`;
const str = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isRec = (id) => typeof id === "string" && /^rec[A-Za-z0-9]{14}$/.test(id);
const isDay = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
// A positive number up to max, or null (clears the field).
const amount = (v, max) => (Number(v) > 0 ? Math.min(Number(v), max) : null);
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const q = (s) => String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'");

function withCookie(res, value) {
  res.headers.append("set-cookie", value);
  return res;
}

// ---------- Airtable ----------
async function all(table) {
  const out = [];
  let offset = "";
  do {
    const d = await airtable(api(table, `?pageSize=100${offset ? `&offset=${encodeURIComponent(offset)}` : ""}`));
    out.push(...(d.records || []));
    offset = d.offset;
  } while (offset);
  return out;
}
const create = (table, fields) => airtable(api(table), { method: "POST", body: JSON.stringify({ fields }) });
const update = (table, id, fields) => airtable(api(table, `/${id}`), { method: "PATCH", body: JSON.stringify({ fields }) });

const files = (list) => (list || []).map((f) => ({ name: f.filename, url: f.url }));
// Zoom's emailed "launch/hub?...&mid=" links fail (500) if any part is cut off, so open the summary page itself.
function zoomSummary(link) {
  try {
    const u = new URL(link);
    const mid = u.searchParams.get("mid");
    if (u.pathname === "/launch/hub" && mid && u.hostname.endsWith(".zoom.us")) return `${u.origin}/user/meeting/summary?meetingId=${encodeURIComponent(mid)}`;
  } catch {
    return "";
  }
  return link;
}
const byDate = (a, b) => String(b.date).localeCompare(String(a.date));

async function overview() {
  // Airtable allows 5 requests per second per base.
  const [students, logins, requests] = await Promise.all([all(T.students), all(T.logins), all(T.requests)]);
  const [sessions, inquiries, grades] = await Promise.all([all(T.sessions), all(T.inquiries), all(T.grades)]);
  return {
    students: students
      .map(({ id, fields: f }) => ({
        id, name: f.Student || "", active: Boolean(f.Active), inquiry: f.Inquiry?.[0] || "", grade: f.Grade || "", school: f.School || "", course: f.Course || "",
        parentName: f["Parent name"] || "", parentEmail: f["Parent email"] || "", parentPhone: f["Parent phone"] || "",
        keyword: f["Calendar keyword"] || "", lang: f["Portal language"] || "Korean", autoReport: Boolean(f["Auto report"]),
        packageHours: f["Package hours"] || "", packageStart: f["Package start"] || "",
        hours: packageHours(f, sessions.filter((x) => x.fields["Student record"]?.includes(id))),
        target: f["Target grade"] || "", gradeAlertParent: Boolean(f["Grade alert to parent"]), gradeTracking: Boolean(f["Grade tracking"]),
        grades: gradeSummary(grades.filter((x) => x.fields.Student?.includes(id))),
      }))
      .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name)),
    logins: logins
      .map(({ id, createdTime, fields: f }) => ({
        id, email: f.Login || "", name: f.Name || "", role: f.Role || "", active: Boolean(f.Active), admin: isAdmin(f.Login), students: f.Students || [],
        lastLogin: f["Last login"] || "", note: f["Sign-up note"] || "", date: createdTime,
      }))
      .sort(byDate),
    requests: requests
      .map(({ id, createdTime, fields: f }) => ({
        id, student: f.Student?.[0] || "", text: f.Request || "", by: f["Submitted by"] || "", date: f.Submitted || createdTime,
        testDate: f["Test date"] || "", status: f.Status || "New", note: f["David note"] || "", files: files(f.Files),
      }))
      .sort(byDate),
    sessions: sessions
      .map(({ id, createdTime, fields: f }) => ({
        id, student: f["Student record"]?.[0] || "", studentName: f.Student || "", title: f.Session || "", date: f.Date || createdTime,
        topics: f["Topics covered"] || "", struggles: f.Struggles || "", homework: f["Next steps - Student"] || "", mine: f["Next steps - David"] || "",
        next: f["Next session"] || "", report: f["Parent report (KO)"] || "", sent: Boolean(f["Report sent"]), show: Boolean(f["Show in portal"]),
        minutes: f.Minutes ?? "", zoom: zoomSummary(f["Zoom summary link"]),
      }))
      .sort(byDate),
    inquiries: inquiries
      .map(({ id, createdTime, fields: f }) => ({
        id, name: f.Student || "", status: f.Status || "New", date: f.Submitted || createdTime, grade: f.Grade || "", school: f.School || "",
        course: f.Course || "", teacher: f.Teacher || "", goal: (f.Goal || []).join(", "), testDate: f["Next test date"] || "",
        topics: f["Upcoming topics"] || "", mistakes: f["Common mistakes"] || "", days: (f["Available days"] || []).join(", "),
        times: f["Available times"] || "", timezone: f["Time zone"] || "", parentName: f["Parent name"] || "", parentPhone: f["Parent phone"] || "",
        parentEmail: f["Parent email"] || "", contact: f["Preferred contact"] || "", notes: f["Notes from parent"] || "",
        analysis: f["Gap analysis"] || "", draft: f["Gmail draft link"] || "", lang: f["Parent language"] === "English" ? "English" : "Korean", followup: Boolean(f["Email history"]),
        files: [...files(f["Past tests"]), ...files(f["Class notes"]), ...files(f["Upcoming materials"])],
      }))
      .sort(byDate),
  };
}

// Give an email portal access to a student, keeping any students it already has.
async function grant(email, studentId, role, name) {
  const f = encodeURIComponent(`LOWER({Login})='${q(email)}'`);
  const found = (await airtable(api(T.logins, `?maxRecords=1&filterByFormula=${f}`))).records?.[0];
  if (!found) return create(T.logins, { Login: email, Role: role, Students: [studentId], Active: true, ...(name ? { Name: name } : {}) });
  return update(T.logins, found.id, {
    Students: [...new Set([...(found.fields.Students || []), studentId])],
    Active: true,
    ...(found.fields.Role ? {} : { Role: role }),
  });
}

// ---------- actions ----------
const actions = {
  async student(b) {
    const name = str(b.name, 100);
    const parentEmail = str(b.parentEmail).toLowerCase();
    const studentEmail = str(b.studentEmail).toLowerCase();
    if (!name) return json({ error: "missing_name" }, 400);
    if ((parentEmail && !isEmail(parentEmail)) || (studentEmail && !isEmail(studentEmail))) return json({ error: "bad_email" }, 400);
    if (parentEmail && parentEmail === studentEmail) return json({ error: "same_email" }, 400);
    if (amount(b.packageHours, 1000) && !isDay(b.packageStart)) return json({ error: "missing_start" }, 400);
    const first = name.split(/\s+/)[0];
    const fields = {
      Student: name,
      Active: b.active !== false,
      Grade: str(b.grade, 40) || null,
      School: str(b.school, 150) || null,
      Course: str(b.course, 150) || null,
      "Parent name": str(b.parentName, 100) || null,
      "Parent email": parentEmail || null,
      "Parent phone": str(b.parentPhone, 40) || null,
      "Calendar keyword": str(b.keyword, 60) || (!b.id && first.length >= 2 ? first : null),
      "Portal language": b.lang === "English" ? "English" : "Korean",
      // Read by David's scheduled lesson task: checked = email the post-lesson report to the parents without review.
      "Auto report": b.autoReport === true,
      "Package hours": amount(b.packageHours, 1000),
      "Package start": isDay(b.packageStart) ? b.packageStart : null,
      "Target grade": ["A", "B", "C"].includes(b.target) ? b.target : null,
      "Grade alert to parent": b.gradeAlertParent === true,
      "Grade tracking": b.gradeTracking === true,
    };
    const rec = b.id ? await update(T.students, b.id, fields) : await create(T.students, fields);
    // The student is saved; report a login problem without making the form look unsaved (a retry would duplicate it).
    try {
      if (parentEmail && b.grantParent) await grant(parentEmail, rec.id, "Parent", str(b.parentName, 100));
      if (studentEmail) await grant(studentEmail, rec.id, "Student", name);
    } catch (e) {
      console.error(e);
      return json({ id: rec.id, warning: "login_failed" });
    }
    return json({ id: rec.id });
  },

  async login(b) {
    const students = Array.isArray(b.students) ? [...new Set(b.students.filter(isRec))] : [];
    const active = Boolean(b.active);
    if (active && !students.length) return json({ error: "missing_student" }, 400);
    const role = ["Student", "Tutor"].includes(b.role) ? b.role : "Parent";
    if (!b.id) {
      const email = str(b.email).toLowerCase();
      if (!isEmail(email)) return json({ error: "bad_email" }, 400);
      const f = encodeURIComponent(`LOWER({Login})='${q(email)}'`);
      if ((await airtable(api(T.logins, `?maxRecords=1&filterByFormula=${f}`))).records?.length) return json({ error: "login_exists" }, 409);
      const rec = await create(T.logins, { Login: email, Name: str(b.name, 100), Role: role, Students: students, Active: active });
      return json({ id: rec.id });
    }
    await update(T.logins, b.id, { Name: str(b.name, 100), Role: role, Students: students, Active: active });
    return json({ id: b.id });
  },

  async request(b) {
    if (!b.id || !REQUEST_STATUS.includes(b.status)) return json({ error: "bad_request" }, 400);
    await update(T.requests, b.id, { Status: b.status, "David note": str(b.note, 4000) || null });
    return json({ id: b.id });
  },

  async session(b) {
    if (!b.id) return json({ error: "bad_request" }, 400);
    await update(T.sessions, b.id, {
      "Topics covered": str(b.topics, 8000) || null,
      Struggles: str(b.struggles, 8000) || null,
      "Next steps - Student": str(b.homework, 8000) || null,
      "Next session": str(b.next, 200) || null,
      "Parent report (KO)": str(b.report, 12000) || null,
      "Show in portal": Boolean(b.show),
      Minutes: amount(b.minutes, 600),
    });
    return json({ id: b.id });
  },

  // A late cancellation or missed lesson still uses time; keep it in the same list as the lessons.
  async missed(b) {
    const minutes = amount(b.minutes, 600);
    if (!isRec(b.student) || !isDay(b.day) || !minutes) return json({ error: "missing_missed" }, 400);
    const st = await airtable(api(T.students, `/${b.student}`));
    const en = st.fields["Portal language"] === "English";
    const rec = await create(T.sessions, {
      Session: en ? "Missed or late-cancelled lesson" : "결석 또는 24시간 이내 취소",
      Student: st.fields.Student,
      "Student record": [st.id],
      Date: `${b.day}T17:00:00.000Z`, // midday in the US, so the Eastern date is the day David picked
      Minutes: minutes,
      "Show in portal": true,
    });
    return json({ id: rec.id });
  },

  async inquiry(b) {
    if (!b.id || !INQUIRY_STATUS.includes(b.status)) return json({ error: "bad_request" }, 400);
    await update(T.inquiries, b.id, { Status: b.status });
    return json({ id: b.id });
  },
};

export async function GET(request) {
  try {
    const email = readAdmin(request);
    if (!email) return json({ error: "signed_out" }, 401);
    return json({ email, ...(await overview()) });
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
    if (b?.action === "google") {
      const g = await verifyGoogle(b.credential);
      if (!g) return json({ error: "bad_google_token" }, 401);
      if (!isAdmin(g.email)) return json({ error: "not_admin" }, 403);
      return withCookie(json({ ok: true }), adminCookie(g.email));
    }
    if (b?.action === "logout") return withCookie(json({ ok: true }), clearAdminCookie);

    if (!readAdmin(request)) return json({ error: "signed_out" }, 401);
    if (!Object.hasOwn(actions, b?.action)) return json({ error: "bad_request" }, 400);
    if (b.id && !isRec(b.id)) return json({ error: "bad_request" }, 400);
    return await actions[b.action](b);
  } catch (e) {
    console.error(e);
    return json({ error: "server_error" }, 502);
  }
}
