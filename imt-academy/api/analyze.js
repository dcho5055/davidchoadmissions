/* global process, Buffer */
import { waitUntil } from "@vercel/functions";
import { BASE_ID, TABLE_ID, airtable, json } from "./_airtable.js";

// Drafts a gap analysis for David from the uploaded tests and notes, using the Claude API.
// Env: ANTHROPIC_API_KEY (required), ANTHROPIC_MODEL (optional).

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const WINDOW_MS = 2 * 60 * 60 * 1000;
const MAX_FILES = 12;

const F = {
  student: "fldqsrR4AlLJOkQh5", grade: "fldRDX5ipPhSNpTG2", school: "fldq9v4rjWYT9hvRQ", course: "fldmIYOQGHb8oW7ZD",
  teacher: "fld1GU2aq1evOUYXu", goal: "fld4cGTPcTImAjQZ4", testDate: "fldrA8JTSsV4TdOg9", topics: "fldUzzLHQKJDBx0tp",
  mistakes: "fldG8BxfDju4v6FLy", pastTests: "fldQZNthQUSyOQKPv", notes: "fldOIiY6l6KoxOPSs", upcoming: "fldQBZiuiIMjBaTJU",
  days: "fldrsPhJfLoEOthI5", times: "fldcREfYjWUjCH3gJ", tz: "fldMqM0LoYmDQZ1Y3", parentNotes: "fldVGdhbK7zDUCp02",
  analysis: "fldbltGe9eIdZUYmy", parentName: "fldZRrhBU8C3dzXd1", lang: "fld2MDV7DjwCmk53a",
  parentEmail: "fldgh3uNWrw89WDW1", emailSubject: "fldcikGSRcZIQWLvU", emailBody: "fld6ZNtnk4n0sisTW",
};

// Booking and payment details David sends to the family (Cal.com + Stripe, or Zelle for packages).
const BOOKING = `School math (Algebra, Geometry, Algebra 2, Precalculus):
- 60-minute lesson — $120
https://cal.com/imtacademy/lesson-60
- 90-minute lesson — $180
https://cal.com/imtacademy/lesson-90
- 20-hour package, $2,000 ($100/hour)

AP courses (AP Precalculus, AP Calculus AB/BC) and SAT Math:
- 60-minute lesson — $150
https://cal.com/imtacademy/ap-sat-60
- 90-minute lesson — $225 (recommended for AP and SAT)
https://cal.com/imtacademy/ap-sat-90
- 20-hour package, $2,500 ($125/hour)

- Single lessons are paid by card when booking. Cancel at least 1 day before for a full refund.
- Packages are paid by Zelle to 310-738-9925 (Jun B. Cho); then book each lesson with David.
- Use the rate that matches the student's course; include only the relevant block when writing to the parent.`;

const MARK = "===PARENT_EMAIL===";

const SYSTEM = `You are the assistant of David Cho, a licensed U.S. math teacher (30 years; former public school math teacher; USC MAT; licensed in Math and ELL). He tutors 1:1 online.
His method for raising school grades: learn exactly what the student's own school teacher teaches and whether that teacher's tests are harder or easier than the class notes; teach to that level; make sure the student fully understands the teacher's concepts while quickly filling gaps from earlier grades.
You prepare a PRIVATE draft for David (not for the parent). David will review and correct it. Write in Korean, concise, with math terms in English where natural. Be specific and cite which problem/page you are referring to. If files are unreadable, missing, or not math, say so plainly instead of guessing. Never invent scores or facts that are not visible in the files.`;

function text(v) {
  if (v == null) return "";
  if (Array.isArray(v)) return v.map((x) => (typeof x === "object" ? x.name : x)).join(", ");
  if (typeof v === "object") return v.name || "";
  return String(v);
}

// Airtable's file host blocks Anthropic's URL fetcher (robots.txt), so download here and send base64.
async function fileBlocks(label, list) {
  const out = [];
  for (const a of list || []) {
    const isPdf = a.type === "application/pdf";
    const isImg = /^image\/(jpeg|png|gif|webp)$/.test(a.type || "");
    if (!isPdf && !isImg) continue;
    if (a.size && a.size > 15_000_000) continue;
    const r = await fetch(a.url);
    if (!r.ok) continue;
    const data = Buffer.from(await r.arrayBuffer()).toString("base64");
    out.push({ type: "text", text: `[${label}] ${a.filename}` });
    out.push(isPdf
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } }
      : { type: "image", source: { type: "base64", media_type: a.type, data } });
  }
  return out;
}

async function run(recordId) {
  const rec = await airtable(`https://api.airtable.com/v0/${BASE_ID}/${TABLE_ID}/${recordId}?returnFieldsByFieldId=true`);
  const f = rec.fields || {};
  if (f[F.analysis]) return; // already drafted

  const files = [
    ...(await fileBlocks("Past test", f[F.pastTests])),
    ...(await fileBlocks("Class notes", f[F.notes])),
    ...(await fileBlocks("Upcoming test material", f[F.upcoming])),
  ].slice(0, MAX_FILES * 2);

  const info = [
    `Today: ${new Date().toISOString().slice(0, 10)}`,
    `Student: ${text(f[F.student])} | Grade: ${text(f[F.grade])} | School: ${text(f[F.school])}`,
    `Course: ${text(f[F.course])} | Teacher: ${text(f[F.teacher])}`,
    `Goal: ${text(f[F.goal])} | Next test date: ${text(f[F.testDate])}`,
    `Next test covers: ${text(f[F.topics])}`,
    `Mistakes the family noticed: ${text(f[F.mistakes])}`,
    `Available: ${text(f[F.days])} ${text(f[F.times])} (${text(f[F.tz])})`,
    `Parent notes: ${text(f[F.parentNotes])}`,
    `Parent name: ${text(f[F.parentName])} | Parent language: ${text(f[F.lang]) || "English"}`,
  ].join("\n");

  const task = `아래 학생 정보와 첨부 파일(지난 시험지, 수업 노트, 다음 시험 자료)을 보고 David 선생님용 진단 초안을 작성하세요.

형식:
## 한 줄 요약
## 노트 vs 시험 비교 — 이 선생님의 시험은 노트보다 어려운가/쉬운가, 어떤 유형이 노트에 없이 시험에 나왔나
## 빈틈 (개념별, 근거가 된 문항 표시)
## 반복되는 실수 패턴
## 다음 시험 대비 포인트 (우선순위 순)
## 추천 수업 빈도 — 주 1회/2회 중 무엇을, 왜 (가능한 요일·시간 참고)
## 확인 필요 — 파일만으로 판단하기 어려운 점, 학부모에게 물어볼 것

위 분석을 다 쓴 뒤, 맨 마지막에 아래 구분선을 한 줄로 쓰고 그 아래에 학부모에게 보낼 이메일을 쓰세요(분석 본문에는 학부모 메일을 쓰지 마세요).
${MARK}
Subject: (제목 한 줄)
(본문)

학부모 이메일 규칙: Parent language가 Korean이면 한국어, English면 영어. David 선생님 이름으로, 학부모 이름을 넣어 따뜻하고 간결하게. ① 자료를 보고 찾은 핵심 2~3가지(학부모가 이해할 수 있는 말로) ② 추천 수업 빈도와 길이 ③ 아래 예약·결제 안내를 링크와 금액 그대로 포함 ④ 학생 준비 안내: 매 수업 전에 학생이 포털에 학교 노트와 답을 같이 올리면 David 선생님이 분석해서 수업을 준비한다는 한두 문장과, 학생용 안내 링크 https://www.imtacademy.net/guide/ 를 그대로 ⑤ 질문은 이 메일에 답장하면 된다는 한 줄. 마크다운(#, **) 없이 일반 텍스트로.

예약·결제 안내 (링크·금액·조건을 바꾸지 말 것. 각 예약 링크는 반드시 자기 줄에 단독으로 둘 것. 학부모 언어로 옮겨도 됨):
${BOOKING}

파일이 없으면 학생 정보만으로 작성하고, 첫 줄에 "첨부 파일 없음 — 정보만으로 작성"이라고 쓰세요.

학생 정보:
${info}`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      messages: [{ role: "user", content: [...files, { type: "text", text: task }] }],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${data?.error?.message || res.statusText}`);
  const draft = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
  if (!draft) throw new Error(`empty analysis (stop_reason=${data.stop_reason}, blocks=${(data.content || []).map((b) => b.type).join(",")})`);

  // Split the private analysis from the parent email that follows the marker.
  const [analysisPart, emailPart = ""] = draft.split(MARK);
  const m = emailPart.trim().match(/^Subject:\s*(.+)\n([\s\S]*)$/i);
  const subject = m ? m[1].trim() : "";
  const body = m ? m[2].trim() : emailPart.trim();
  const hasEmail = Boolean(text(f[F.parentEmail]));
  const reminder = !body
    ? "📩 학부모 메일 초안을 만들지 못했습니다 — 직접 작성해 주세요."
    : hasEmail
      ? "📩 학부모 메일 초안을 Gmail 임시보관함에 만들어 둡니다. 아래 링크에서 검토·수정한 뒤 보내 주세요."
      : "📩 학부모 이메일 주소가 없어 Gmail 초안은 만들지 않습니다. Airtable의 'Parent email body'를 문자나 카톡으로 보내 주세요.";

  await airtable(`https://api.airtable.com/v0/${BASE_ID}/${TABLE_ID}/${recordId}`, {
    method: "PATCH",
    body: JSON.stringify({ fields: {
      [F.analysis]: `[AI 초안 — 검토 필요]\n\n${analysisPart.trim()}\n\n---\n${reminder}`.slice(0, 95000),
      [F.emailSubject]: subject.slice(0, 250),
      [F.emailBody]: body.slice(0, 95000),
    } }),
  });
}

export async function GET(request) {
  return start(new URL(request.url).searchParams.get("recordId"), true);
}

export async function POST(request) {
  let recordId;
  try {
    ({ recordId } = await request.json());
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  return start(recordId, false);
}

async function start(recordId, wait) {
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: "not_configured" }, 503);
  if (!/^rec[A-Za-z0-9]{14}$/.test(recordId || "")) return json({ error: "bad_request" }, 400);

  try {
    const rec = await airtable(`https://api.airtable.com/v0/${BASE_ID}/${TABLE_ID}/${recordId}`);
    const created = Date.parse(rec.createdTime);
    if (!created || Date.now() - created > WINDOW_MS) return json({ error: "expired" }, 403);
  } catch (e) {
    console.error(e);
    return json({ error: "not_found" }, 404);
  }

  const job = run(recordId).catch((e) => {
    console.error("analyze failed", recordId, e);
    return String(e.message || e);
  });
  if (wait) {
    const err = await job;
    return json(err ? { error: err } : { ok: true }, err ? 502 : 200);
  }
  waitUntil(job);
  return json({ ok: true }, 202);
}
