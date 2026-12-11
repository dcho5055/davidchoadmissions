import { useState } from "react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const GOALS = ["School grades", "Upcoming test", "SAT", "AP exam", "Get ahead"];
const FILE_KINDS = ["pastTests", "notes", "upcoming"];
const MAX_RAW = 3_000_000; // bytes after resizing; keeps each request under Vercel's 4.5 MB limit

const serif = { fontFamily: "'Plus Jakarta Sans', Inter, 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif", fontWeight: 700, letterSpacing: "-0.025em" };
const input = "mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-base text-[#14181f] outline-none focus:border-[#14284b] focus:ring-2 focus:ring-[#14284b]/15";
const label = "block text-sm font-semibold text-[#14284b]";

function sourceTag() {
  try {
    return (new URLSearchParams(window.location.search).get("src") || "website").slice(0, 60);
  } catch {
    return "website";
  }
}

const TIMEZONES = ["Eastern", "Central", "Mountain", "Arizona", "Pacific", "Alaska", "Hawaii", "Korea", "Other"];
const TZ_MAP = {
  "America/New_York": "Eastern", "America/Detroit": "Eastern", "America/Indiana/Indianapolis": "Eastern", "America/Kentucky/Louisville": "Eastern",
  "America/Chicago": "Central", "America/Denver": "Mountain", "America/Boise": "Mountain", "America/Phoenix": "Arizona",
  "America/Los_Angeles": "Pacific", "America/Anchorage": "Alaska", "Pacific/Honolulu": "Hawaii", "Asia/Seoul": "Korea",
};

function guessTimezone() {
  try {
    return TZ_MAP[Intl.DateTimeFormat().resolvedOptions().timeZone] || "Eastern";
  } catch {
    return "Eastern";
  }
}

function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

// Shrink phone photos so each one fits in a single request. PDFs and undecodable images go as-is.
async function prepare(file) {
  if (!file.type.startsWith("image/")) return { blob: file, type: file.type || "application/pdf", name: file.name };
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.82));
    if (blob) return { blob, type: "image/jpeg", name: file.name.replace(/\.\w+$/, "") + ".jpg" };
  } catch {
    // fall through and send the original
  }
  return { blob: file, type: file.type, name: file.name };
}

function Field({ id, text, optional, children }) {
  return (
    <div>
      <label htmlFor={id} className={label}>
        {text} {optional && <span className="font-normal text-slate-400">({optional})</span>}
      </label>
      {children}
    </div>
  );
}

function Chip({ checked, onChange, children }) {
  return (
    <label className={`cursor-pointer select-none rounded-full border px-4 py-2 text-sm font-medium transition ${checked ? "border-[#14284b] bg-[#14284b] text-white" : "border-black/10 bg-white text-slate-700 hover:border-[#14284b]"}`}>
      <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
      {children}
    </label>
  );
}

export default function Intake({ c }) {
  const ko = c.lang === "ko";
  const [v, setV] = useState({ goal: [], days: [], timezone: guessTimezone(), contact: "Text" });
  const [files, setFiles] = useState({ pastTests: [], notes: [], upcoming: [] });
  const [state, setState] = useState("idle"); // idle | sending | done
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [fileErrors, setFileErrors] = useState([]);

  const set = (k) => (e) => setV((p) => ({ ...p, [k]: e.target.value }));
  const toggle = (k, x) => () => setV((p) => ({ ...p, [k]: p[k].includes(x) ? p[k].filter((y) => y !== x) : [...p[k], x] }));

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!v.student?.trim() || !v.parentName?.trim() || (!v.phone?.trim() && !v.email?.trim())) {
      setError(c.errors.required);
      return;
    }
    setState("sending");
    setProgress(c.sending);
    let id;
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...v, lang: c.lang, src: sourceTag() }),
      });
      const data = await res.json();
      if (!res.ok || !data.id) throw new Error(data.error || "save_failed");
      id = data.id;
    } catch (err) {
      setState("idle");
      setError(err.message === "bad_email" ? c.errors.email : c.errors.save);
      return;
    }

    const queue = FILE_KINDS.flatMap((kind) => files[kind].map((file) => ({ kind, file })));
    const failed = [];
    for (let i = 0; i < queue.length; i++) {
      const { kind, file } = queue[i];
      setProgress(c.uploading(i + 1, queue.length));
      try {
        const p = await prepare(file);
        if (p.blob.size > MAX_RAW) throw new Error("too_large");
        const res = await fetch("/api/upload", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ recordId: id, kind, filename: p.name, contentType: p.type, data: await toBase64(p.blob) }),
        });
        if (!res.ok) throw new Error("upload_failed");
      } catch {
        failed.push(file.name);
      }
    }
    // Ask the server to draft a gap analysis for David; the family doesn't wait for it.
    fetch("/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ recordId: id }),
      keepalive: true,
    }).catch(() => {});
    setFileErrors(failed);
    setState("done");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const wrap = { fontFamily: "Inter, 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif", ...(ko ? { wordBreak: "keep-all" } : {}) };

  return (
    <div lang={c.lang} className="min-h-screen bg-[#f7f6f2] text-[#14181f]" style={wrap}>
      <header className="border-b border-black/5">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <a href={c.home} className="text-xl font-semibold tracking-tight text-[#14284b]" style={serif}>IMT Academy</a>
          {state !== "done" && (
            <a href={c.switchHref + window.location.search} className="rounded-full border border-black/10 px-3 py-1.5 text-sm font-medium text-slate-600 hover:border-[#14284b] hover:text-[#14284b]">{c.switchLabel}</a>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-24 pt-12 sm:px-6">
        {state === "done" ? (
          <section className="rounded-[2rem] bg-white p-8 shadow-sm sm:p-12">
            <h1 className="text-3xl text-[#14284b]" style={serif}>{c.done.title}</h1>
            <p className="mt-5 text-lg leading-8 text-slate-600">{c.done.text}</p>
            {fileErrors.map((n) => <p key={n} className="mt-3 text-sm text-[#b5651d]">{c.errors.file(n)}</p>)}
            <div className="mt-8 rounded-2xl bg-[#fdf4ea] p-5">
              <h2 className="font-semibold text-[#8a4a12]">{c.done.guideTitle}</h2>
              <p className="mt-2 leading-7 text-slate-700">{c.done.guideText}</p>
              <a href="/guide/" target="_blank" rel="noreferrer" className="mt-3 inline-block font-semibold text-[#14284b] underline underline-offset-2">{c.done.guideLink}</a>
            </div>
            <a href={c.home} className="mt-8 inline-flex rounded-full bg-[#14284b] px-7 py-4 font-semibold text-white hover:bg-[#0e1d38]">{c.done.back}</a>
          </section>
        ) : (
          <>
            <a href={`${c.home}#why-i-teach`} className="mb-8 block rounded-2xl bg-white px-5 py-4 text-[#14284b] shadow-sm hover:underline">{c.storyLink}</a>
            <p className={`text-sm font-semibold text-[#b5651d] ${ko ? "tracking-[0.08em]" : "uppercase tracking-[0.2em]"}`}>{c.eyebrow}</p>
            <h1 className="mt-4 text-4xl text-[#14284b]" style={serif}>{c.title}</h1>
            <p className="mt-5 text-lg leading-8 text-slate-600">{c.intro}</p>

            <form onSubmit={submit} className="mt-10 space-y-8" noValidate>
              <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" onChange={set("website")} aria-hidden="true" />

              <fieldset className="space-y-5 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
                <legend className="sr-only">{c.sections.student}</legend>
                <h2 className="text-xl text-[#14284b]" style={serif}>1. {c.sections.student}</h2>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="student" text={c.f.student}><input id="student" className={input} required autoComplete="off" onChange={set("student")} /></Field>
                  <Field id="grade" text={c.f.grade}><input id="grade" className={input} placeholder="9" onChange={set("grade")} /></Field>
                  <Field id="school" text={c.f.school}><input id="school" className={input} onChange={set("school")} /></Field>
                  <Field id="course" text={c.f.course}><input id="course" className={input} placeholder={c.f.coursePh} onChange={set("course")} /></Field>
                  <Field id="teacher" text={c.f.teacher} optional={c.f.optional}><input id="teacher" className={input} onChange={set("teacher")} /></Field>
                  <Field id="studentEmail" text={c.f.studentEmail} optional={c.f.optional}>
                    <input id="studentEmail" type="email" className={input} autoComplete="off" onChange={set("studentEmail")} />
                    <p className="mt-1 text-sm text-slate-500">{c.f.studentEmailHint}</p>
                  </Field>
                </div>
                <div>
                  <p className={label}>{c.f.goal}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {GOALS.map((g) => <Chip key={g} checked={v.goal.includes(g)} onChange={toggle("goal", g)}>{c.f.goals[g]}</Chip>)}
                  </div>
                </div>
              </fieldset>

              <fieldset className="space-y-5 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
                <legend className="sr-only">{c.sections.materials}</legend>
                <h2 className="text-xl text-[#14284b]" style={serif}>2. {c.sections.materials}</h2>
                <p className="text-sm text-slate-500">{c.f.filesHint}</p>
                {FILE_KINDS.map((k) => (
                  <Field key={k} id={k} text={c.f[k]} optional={c.f.optional}>
                    {c.f.fileHints?.[k] && <p className="mt-1 text-sm text-slate-500">{c.f.fileHints[k]}</p>}
                    <input id={k} type="file" multiple accept="image/*,application/pdf" className="mt-2 block w-full text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-[#eef2f8] file:px-4 file:py-2 file:font-semibold file:text-[#14284b]"
                      onChange={(e) => { const list = Array.from(e.target.files || []).slice(0, 10); setFiles((p) => ({ ...p, [k]: list })); }} />
                    {files[k].length > 0 && <p className="mt-1 text-xs text-slate-500">{files[k].map((f) => f.name).join(", ")}</p>}
                  </Field>
                ))}
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="testDate" text={c.f.testDate} optional={c.f.optional}><input id="testDate" type="date" className={input} onChange={set("testDate")} /></Field>
                </div>
                <Field id="topics" text={c.f.topics} optional={c.f.optional}><textarea id="topics" rows={3} className={input} placeholder={c.f.topicsPh} onChange={set("topics")} /></Field>
                <Field id="mistakes" text={c.f.mistakes} optional={c.f.optional}><textarea id="mistakes" rows={3} className={input} placeholder={c.f.mistakesPh} onChange={set("mistakes")} /></Field>
              </fieldset>

              <fieldset className="space-y-5 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
                <legend className="sr-only">{c.sections.schedule}</legend>
                <h2 className="text-xl text-[#14284b]" style={serif}>3. {c.sections.schedule}</h2>
                <div>
                  <p className={label}>{c.f.days}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {DAYS.map((d) => <Chip key={d} checked={v.days.includes(d)} onChange={toggle("days", d)}>{c.f.dayNames[d]}</Chip>)}
                  </div>
                </div>
                <Field id="times" text={c.f.times}><input id="times" className={input} placeholder={c.f.timesPh} onChange={set("times")} /></Field>
                <Field id="timezone" text={c.f.timezone}>
                  <select id="timezone" className={input} value={v.timezone} onChange={set("timezone")}>
                    {TIMEZONES.map((t) => <option key={t} value={t}>{c.f.tzNames[t]}</option>)}
                  </select>
                </Field>
              </fieldset>

              <fieldset className="space-y-5 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
                <legend className="sr-only">{c.sections.parent}</legend>
                <h2 className="text-xl text-[#14284b]" style={serif}>4. {c.sections.parent}</h2>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="parentName" text={c.f.parentName}><input id="parentName" className={input} autoComplete="name" onChange={set("parentName")} /></Field>
                  <Field id="phone" text={c.f.phone}><input id="phone" type="tel" className={input} autoComplete="tel" onChange={set("phone")} /></Field>
                  <Field id="email" text={c.f.email}><input id="email" type="email" className={input} autoComplete="email" onChange={set("email")} /></Field>
                </div>
                <p className="text-sm text-slate-500">{c.f.contactOne}</p>
                <div>
                  <p className={label}>{c.f.contact}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Object.keys(c.f.contacts).map((k) => (
                      <label key={k} className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-medium ${v.contact === k ? "border-[#14284b] bg-[#14284b] text-white" : "border-black/10 bg-white text-slate-700"}`}>
                        <input type="radio" name="contact" value={k} className="sr-only" checked={v.contact === k} onChange={set("contact")} />
                        {c.f.contacts[k]}
                      </label>
                    ))}
                  </div>
                </div>
                <Field id="heardFrom" text={c.f.heardFrom} optional={c.f.optional}><input id="heardFrom" className={input} onChange={set("heardFrom")} /></Field>
                <Field id="notes" text={c.f.notes2} optional={c.f.optional}><textarea id="notes" rows={3} className={input} onChange={set("notes")} /></Field>
              </fieldset>

              {error && <p role="alert" className="rounded-xl bg-[#fdf1e7] px-4 py-3 text-sm font-medium text-[#8a4a12]">{error}</p>}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-500">{c.privacy}</p>
                <button type="submit" disabled={state === "sending"} className="inline-flex items-center justify-center rounded-full bg-[#14284b] px-8 py-4 text-base font-semibold text-white transition hover:bg-[#0e1d38] disabled:opacity-60">
                  {state === "sending" ? progress : c.submit}
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
