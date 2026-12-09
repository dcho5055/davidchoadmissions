// School-grade tracking: pure helpers shared by /api/portal/grades and /api/admin. No I/O here, so it can be tested.

export const GRADES_TABLE = "tblhGDCyFvmD9HqlJ"; // Airtable "Grade reports"
export const LETTERS = ["A", "B", "C", "D", "F"];
const POINTS = { A: 4, B: 3, C: 2, D: 1, F: 0 };

// "B+" → "B". Unknown → "".
export function base(letter) {
  const m = String(letter || "").trim().toUpperCase().match(/^[ABCDF]/);
  return m ? m[0] : "";
}

// Standard US cut-offs; used only when the school shows a percent but no letter.
export function letterFromPercent(p) {
  if (!(typeof p === "number" && Number.isFinite(p))) return "";
  if (p >= 90) return "A";
  if (p >= 80) return "B";
  if (p >= 70) return "C";
  if (p >= 60) return "D";
  return "F";
}

// The letter that counts for a row: the school's own letter if shown, else from the percent.
export const letterOf = (row) => base(row.letter) || letterFromPercent(row.percent);

// True when `letter` is lower than `target` (e.g. B below A).
export const below = (letter, target) => Boolean(letter && target) && LETTERS.indexOf(letter) > LETTERS.indexOf(target);

// Unweighted GPA of rows that have a letter, or null.
export function gpa(rows) {
  const ls = rows.map(letterOf).filter(Boolean);
  return ls.length ? ls.reduce((s, l) => s + POINTS[l], 0) / ls.length : null;
}

// Target set from a student's grades when David hasn't chosen one: all A → A, GPA ≥ 3.0 → B, otherwise C.
export function autoTarget(rows) {
  const ls = rows.map(letterOf).filter(Boolean);
  if (!ls.length) return "";
  if (ls.every((l) => l === "A")) return "A";
  return gpa(rows) >= 3 ? "B" : "C";
}

// Clean rows sent by the browser or read by AI: [{course, percent, letter}].
export function cleanRows(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const r of list.slice(0, 20)) {
    const course = typeof r?.course === "string" ? r.course.trim().slice(0, 80) : "";
    if (!course) continue;
    const n = r.percent === "" || r.percent == null ? null : Number(String(r.percent).replace("%", ""));
    const percent = Number.isFinite(n) && n >= 0 && n <= 150 ? Math.round(n * 100) / 100 : null;
    const letter = String(r.letter || "").trim().toUpperCase().slice(0, 2);
    if (percent == null && !base(letter)) continue;
    out.push({ course, percent, letter: /^[ABCDF][+-]?$/.test(letter) ? letter : "" });
  }
  return out;
}

export function parseRows(text) {
  try {
    return cleanRows(JSON.parse(text || "[]"));
  } catch {
    return [];
  }
}

// Course names differ a little between screenshots ("Algebra 2 Honors" vs "ALGEBRA II H"); compare loosely.
export const courseKey = (s) =>
  String(s).toLowerCase().replace(/\bii\b/g, "2").replace(/\biii\b/g, "3").replace(/\bhonors?\b|\bhon\b|\(h\)/g, "h").replace(/[^a-z0-9]+/g, "");

// Courses below target now. `previous` is the last confirmed rows, used to show the change.
export function findAlerts(rows, target, previous = []) {
  const prev = new Map(previous.map((r) => [courseKey(r.course), r]));
  return rows
    .filter((r) => below(letterOf(r), target))
    .map((r) => {
      const p = prev.get(courseKey(r.course));
      return { course: r.course, now: show(r), before: p ? show(p) : "", letter: letterOf(r) };
    });
}

export function show(r) {
  const l = r.letter || letterFromPercent(r.percent);
  return [l, r.percent != null ? `${r.percent}%` : ""].filter(Boolean).join(" ");
}

// Series for the trend chart: one line per course, oldest first. reports: [{date, rows}].
export function trend(reports) {
  const byCourse = new Map();
  for (const rep of [...reports].sort((a, b) => String(a.date).localeCompare(String(b.date)))) {
    for (const r of rep.rows) {
      const k = courseKey(r.course);
      if (!byCourse.has(k)) byCourse.set(k, { course: r.course, points: [] });
      const s = byCourse.get(k);
      s.course = r.course; // newest spelling
      const value = r.percent != null ? r.percent : { A: 95, B: 85, C: 75, D: 65, F: 50 }[letterOf(r)];
      if (value != null) s.points.push({ date: rep.date, value, label: show(r) });
    }
  }
  return [...byCourse.values()].filter((s) => s.points.length);
}

// Emails for the alert (data and what happens next; the tutoring suggestion is David's phone call, not this email).
export function alertEmails(name, alerts, target) {
  const lineKo = (a) => `- ${a.course}: ${a.now}${a.before ? ` (지난번 ${a.before})` : ""}`;
  const lineEn = (a) => `- ${a.course}: ${a.now}${a.before ? ` (last time ${a.before})` : ""}`;
  const ko = `안녕하세요, IMT Academy David Cho입니다.

${name} 학생이 방금 올린 학교 성적에서 목표(${target}) 아래로 내려간 과목이 있어 알려 드립니다.

${alerts.map(lineKo).join("\n")}

학생에게 해당 과목의 상세 화면(퀴즈·테스트·숙제 점수)을 포털에 올려 달라고 안내했습니다. 상세 점수를 보고 원인을 확인한 뒤 따로 연락드리겠습니다.

성적 추이는 포털에서 보실 수 있습니다: https://www.imtacademy.net/portal/

David Cho
IMT Academy`;
  const en = `Hello, this is David Cho from IMT Academy.

${name}'s latest school grades show a course below the target (${target}):

${alerts.map(lineEn).join("\n")}

I've asked ${name.split(/\s+/)[0]} to upload the detail page for that course (quiz, test and homework scores). Once I've looked at them I'll be in touch about the cause and next steps.

You can see the grade trend in the portal: https://www.imtacademy.net/portal/

David Cho
IMT Academy`;
  return { ko, en };
}

// What the portal and admin page show, from a student's Grade reports records.
export function summary(records) {
  const confirmed = records.filter((r) => r.fields.Status === "Confirmed");
  const overviews = confirmed
    .filter((r) => r.fields.Kind !== "Course detail")
    .map((r) => ({ id: r.id, date: r.fields.Submitted || r.createdTime, rows: parseRows(r.fields.Grades), alert: Boolean(r.fields.Alert) }))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const last = overviews[overviews.length - 1];
  // Detail pages still wanted: courses asked for in the latest report and not uploaded since.
  const details = confirmed.filter((r) => r.fields.Kind === "Course detail");
  const wanted = last?.alert
    ? (records.find((r) => r.id === last.id)?.fields["Detail requested"] || "").split("\n").filter(Boolean)
      .filter((c) => !details.some((d) => d.fields.Course === c && String(d.fields.Submitted || d.createdTime) >= String(last.date)))
    : [];
  return {
    latest: last ? { date: last.date, rows: last.rows } : null,
    series: trend(overviews),
    detailWanted: wanted,
    details: details
      .map((r) => ({ id: r.id, course: r.fields.Course || "", date: r.fields.Submitted || r.createdTime, note: r.fields["AI note"] || "" }))
      .sort((a, b) => String(b.date).localeCompare(String(a.date))),
  };
}
