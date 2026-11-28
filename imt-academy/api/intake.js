import { BASE_ID, TABLE_ID, airtable, json } from "./_airtable.js";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const GOALS = ["School grades", "Upcoming test", "SAT", "AP exam", "Get ahead"];
const CONTACT = ["Text", "Email", "KakaoTalk"];

const str = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const pick = (v, allowed) => (Array.isArray(v) ? v.filter((x) => allowed.includes(x)) : []);

export async function POST(request) {
  let b;
  try {
    b = await request.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  // Honeypot: real people never fill this hidden field.
  if (str(b.website)) return json({ id: "ok" });

  const student = str(b.student, 100);
  const parentName = str(b.parentName, 100);
  const phone = str(b.phone, 40);
  const email = str(b.email, 200);
  if (!student || !parentName || (!phone && !email)) return json({ error: "missing_fields" }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "bad_email" }, 400);

  const testDate = /^\d{4}-\d{2}-\d{2}$/.test(str(b.testDate)) ? str(b.testDate) : undefined;

  const fields = {
    Student: student,
    Status: "New",
    Submitted: new Date().toISOString(),
    Grade: str(b.grade, 40),
    School: str(b.school, 150),
    Course: str(b.course, 150),
    Teacher: str(b.teacher, 100),
    Goal: pick(b.goal, GOALS),
    "Upcoming topics": str(b.topics, 4000),
    "Common mistakes": str(b.mistakes, 4000),
    "Available days": pick(b.days, DAYS),
    "Available times": str(b.times, 1000),
    "Time zone": str(b.timezone, 60),
    "Parent name": parentName,
    "Parent phone": phone,
    "Parent email": email,
    "Preferred contact": CONTACT.includes(b.contact) ? b.contact : undefined,
    "Parent language": b.lang === "ko" ? "Korean" : "English",
    Source: str(b.src, 60),
    "Heard from": str(b.heardFrom, 200),
    "Notes from parent": str(b.notes, 4000),
  };
  if (testDate) fields["Next test date"] = testDate;
  for (const k of Object.keys(fields)) {
    if (fields[k] === "" || fields[k] === undefined || (Array.isArray(fields[k]) && !fields[k].length)) delete fields[k];
  }

  try {
    const rec = await airtable(`https://api.airtable.com/v0/${BASE_ID}/${TABLE_ID}`, {
      method: "POST",
      body: JSON.stringify({ fields, typecast: true }),
    });
    return json({ id: rec.id });
  } catch (e) {
    console.error(e);
    return json({ error: "save_failed" }, 502);
  }
}
