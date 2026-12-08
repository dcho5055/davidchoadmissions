// Prepaid package hours. Students: "Package hours" (total bought) and "Package start"; Sessions: "Minutes" (time charged).
const eastern = (iso) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

// student = Airtable Students fields; sessions = that student's Sessions records. null when the student has no package.
export function packageHours(student, sessions) {
  const total = Number(student["Package hours"]) || 0;
  if (!total) return null;
  const start = student["Package start"] || "";
  const counted = sessions.filter((r) => !start || eastern(r.fields.Date || r.createdTime) >= start);
  const used = counted.reduce((n, r) => n + (Number(r.fields.Minutes) || 0), 0) / 60;
  const round = (n) => Math.round(n * 100) / 100;
  return { total, used: round(used), left: round(total - used), start };
}
