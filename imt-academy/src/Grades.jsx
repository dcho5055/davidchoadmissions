import { useCallback, useEffect, useState } from "react";
import { prepare, toBase64 } from "./files.js";

// "School grades" in the portal: upload grade-page screenshots → AI reads them → student checks → trend chart.
// When a course's percent goes down since the last upload, the student is asked for that course's detail page.

const serif = { fontFamily: "'Plus Jakarta Sans', Inter, 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif", fontWeight: 700, letterSpacing: "-0.025em" };
const cell = "w-full rounded-lg border border-black/10 bg-white px-2 py-1.5 text-[15px] outline-none focus:border-[#14284b]";
const fileInput = "mt-2 block w-full text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-[#eef2f8] file:px-4 file:py-2 file:font-semibold file:text-[#14284b]";
const btn = "inline-flex rounded-full bg-[#14284b] px-6 py-3 font-semibold text-white hover:bg-[#0e1d38] disabled:opacity-60";
const MAX_RAW = 3_000_000;
const COLORS = ["#14284b", "#b5651d", "#2f7d5b", "#7a4fb5", "#c0392b", "#1f7a99", "#8a8a2e", "#5c5c5c"];

const T = {
  ko: {
    title: "학교 성적",
    intro: "학교 성적 화면(Schoology 등)을 휴대폰으로 캡처해 올려 주세요. 모든 과목이 보이는 화면이면 됩니다. AI가 점수를 읽으면 맞는지 확인만 해 주세요.",
    rule: "점수(%)를 지난번 올린 성적과 비교해, 1%p 이상 떨어진 과목이 있으면 알려 드립니다.",
    pick: "스크린샷 (최대 4장)",
    upload: "올리고 읽기",
    reading: "AI가 성적을 읽는 중… (30초쯤 걸립니다)",
    uploading: (i, n) => `올리는 중 ${i}/${n}…`,
    check: "AI가 읽은 성적입니다. 화면과 다르면 고친 뒤 확인을 눌러 주세요.",
    course: "과목",
    percent: "점수(%)",
    letter: "등급",
    addRow: "+ 과목 추가",
    remove: "삭제",
    confirm: "맞습니다, 저장",
    cancel: "취소",
    unreadable: "성적을 읽지 못했습니다. 과목과 점수가 다 보이게 다시 캡처해 주세요.",
    saved: "저장했습니다.",
    alerted: (c) => `${c.join(", ")} — 지난번보다 점수가 1%p 이상 떨어졌습니다. 아래에서 이 과목의 상세 화면(퀴즈·테스트·숙제 점수)을 올려 주세요.`,
    detailTitle: (c) => `${c} 상세 화면을 올려 주세요`,
    detailText: "이 과목을 누르면 나오는 화면, 즉 퀴즈·테스트·숙제 점수가 다 보이는 화면을 캡처해 주세요. 여러 장도 됩니다.",
    detailSent: "받았습니다. 선생님이 확인하겠습니다.",
    latest: (d) => `최근 성적 · ${d}`,
    trend: "성적 추이",
    none: "아직 올린 성적이 없습니다.",
    error: "문제가 생겼습니다. 잠시 후 다시 시도해 주세요.",
    pickFirst: "스크린샷을 먼저 골라 주세요.",
  },
  en: {
    title: "School grades",
    intro: "Take a screenshot of your school grade page (Schoology or similar) showing all your classes and upload it. AI reads the grades — you just check them.",
    rule: "Each class score (%) is compared with your last upload. If any class drops 1 point or more, we'll let you know.",
    pick: "Screenshots (up to 4)",
    upload: "Upload and read",
    reading: "Reading your grades… (about 30 seconds)",
    uploading: (i, n) => `Uploading ${i}/${n}…`,
    check: "Here's what AI read. Fix anything that doesn't match your screen, then confirm.",
    course: "Class",
    percent: "Score (%)",
    letter: "Grade",
    addRow: "+ Add class",
    remove: "Remove",
    confirm: "Looks right — save",
    cancel: "Cancel",
    unreadable: "Couldn't read the grades. Please take a screenshot where every class and grade is visible.",
    saved: "Saved.",
    alerted: (c) => `${c.join(", ")} — dropped 1 point or more since last time. Please upload the detail page for this class below (quiz, test and homework scores).`,
    detailTitle: (c) => `Upload the ${c} detail page`,
    detailText: "Open this class and screenshot the page with your quiz, test and homework scores. Several screenshots are fine.",
    detailSent: "Got it. Mr. Cho will take a look.",
    latest: (d) => `Latest grades · ${d}`,
    trend: "Grade trend",
    none: "No grades uploaded yet.",
    error: "Something went wrong. Please try again in a moment.",
    pickFirst: "Please choose a screenshot first.",
  },
};

const post = (body) =>
  fetch("/api/portal/grades", { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) });

async function send(body) {
  const res = await post(body);
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || "failed");
  return d;
}

function day(iso, lang) {
  try {
    return new Date(iso).toLocaleDateString(lang === "ko" ? "ko-KR" : "en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
  } catch {
    return String(iso).slice(0, 10);
  }
}

// One line per course; y = percent. Course names are listed under the chart in matching colors.
export function TrendChart({ series, lang, highlight = "" }) {
  const pts = series.flatMap((s) => s.points);
  if (!pts.length) return null;
  const dates = [...new Set(pts.map((p) => String(p.date).slice(0, 10)))].sort();
  const vals = pts.map((p) => p.value);
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 5) / 10) * 10);
  const hi = Math.min(110, Math.max(100, Math.ceil(Math.max(...vals) / 10) * 10));
  const W = 640, H = 240, L = 36, R = 12, TOP = 12, B = 28;
  const x = (d) => (dates.length === 1 ? (L + W - R) / 2 : L + ((W - L - R) * dates.indexOf(String(d).slice(0, 10))) / (dates.length - 1));
  const y = (v) => TOP + ((H - TOP - B) * (hi - v)) / (hi - lo);
  const hl = highlight.toLowerCase();
  const ticks = [];
  for (let v = lo; v <= hi; v += 10) ticks.push(v);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="grade trend">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e5e2da" strokeWidth="1" />
            <text x={L - 6} y={y(v) + 4} fontSize="11" textAnchor="end" fill="#8a8a8a">{v}</text>
          </g>
        ))}
        {[80, 90].filter((v) => v > lo && v < hi).map((v) => (
          <text key={`l${v}`} x={W - R} y={y(v) - 3} fontSize="10" textAnchor="end" fill="#b0aca2">{v === 90 ? "A" : "B"}</text>
        ))}
        {dates.map((d) => (
          <text key={d} x={x(d)} y={H - 8} fontSize="11" textAnchor="middle" fill="#8a8a8a">{day(d + "T12:00:00Z", lang)}</text>
        ))}
        {series.map((s, i) => {
          const c = COLORS[i % COLORS.length];
          const strong = hl && s.course.toLowerCase().includes(hl);
          return (
            <g key={s.course}>
              <polyline fill="none" stroke={c} strokeWidth={strong ? 3 : 1.8} points={s.points.map((p) => `${x(p.date)},${y(p.value)}`).join(" ")} />
              {s.points.map((p, j) => <circle key={j} cx={x(p.date)} cy={y(p.value)} r={strong ? 4 : 3} fill={c}><title>{`${s.course}: ${p.label}`}</title></circle>)}
            </g>
          );
        })}
      </svg>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {series.map((s, i) => (
          <li key={s.course} className="flex items-center gap-1.5 text-slate-600">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
            {s.course} <span className="text-slate-400">{s.points[s.points.length - 1].label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Percent first, then letter, then the change since the last upload (red when it went down).
export function LatestTable({ rows }) {
  return (
    <ul className="divide-y divide-black/5">
      {rows.map((r) => (
        <li key={r.course} className="flex items-center justify-between gap-3 py-2 text-[15px]">
          <span className="text-slate-700">{r.course}</span>
          <span className="flex items-baseline gap-2">
            <span className={`font-semibold ${r.down ? "text-[#b5351d]" : "text-[#14284b]"}`}>
              {r.percent != null ? `${r.percent}%` : r.letter}
              {r.percent != null && r.letter ? <span className="ml-1 font-normal text-slate-500">({r.letter})</span> : null}
            </span>
            {r.change != null && r.change !== 0 && (
              <span className={`text-xs font-semibold ${r.change < 0 ? "text-[#b5351d]" : "text-[#2f7d5b]"}`}>
                {r.change < 0 ? "▼" : "▲"}{Math.abs(r.change)}
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

async function uploadAll(files, base, onProgress, c) {
  const { id } = await send({ ...base, action: "start" });
  let ok = 0;
  for (let i = 0; i < files.length; i++) {
    onProgress(c.uploading(i + 1, files.length));
    try {
      const p = await prepare(files[i]);
      if (p.blob.size > MAX_RAW || !/^image\/(jpeg|png|webp)$/.test(p.type)) continue;
      await send({ studentId: base.studentId, action: "upload", recordId: id, filename: p.name, contentType: p.type, data: await toBase64(p.blob) });
      ok++;
    } catch {
      // try the rest
    }
  }
  if (!ok) throw new Error("upload_failed");
  return id;
}

function DetailUpload({ studentId, course, c, onDone }) {
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  async function go() {
    if (!files.length) return setMsg(c.pickFirst);
    setMsg("");
    try {
      const id = await uploadAll(files, { studentId, kind: "detail", course }, setBusy, c);
      setBusy(c.reading);
      await send({ studentId, action: "read", recordId: id });
      setBusy("");
      setMsg(c.detailSent);
      onDone();
    } catch {
      setBusy("");
      setMsg(c.error);
    }
  }
  return (
    <div className="rounded-2xl bg-[#fdf4ea] p-5">
      <p className="font-semibold text-[#8a4a12]">{c.detailTitle(course)}</p>
      <p className="mt-1 text-[15px] leading-6 text-slate-700">{c.detailText}</p>
      <input type="file" multiple accept="image/*" onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 4))} className={fileInput} />
      {msg && <p role="status" className="mt-3 text-sm font-medium text-[#14284b]">{msg}</p>}
      <button type="button" onClick={go} disabled={Boolean(busy)} className={`${btn} mt-4`}>{busy || c.upload}</button>
    </div>
  );
}

export default function Grades({ studentId, lang, course }) {
  const c = T[lang] || T.en;
  const [data, setData] = useState(null);
  const [n, setN] = useState(0);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [draft, setDraft] = useState(null); // { id, rows }
  const refresh = useCallback(() => setN((x) => x + 1), []);

  useEffect(() => {
    let alive = true;
    fetch(`/api/portal/grades?s=${studentId}`, { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && setData(d))
      .catch(() => alive && setData(null));
    return () => {
      alive = false;
    };
  }, [studentId, n]);

  async function read(e) {
    e.preventDefault();
    if (!files.length) return setMsg(c.pickFirst);
    setMsg("");
    try {
      const id = await uploadAll(files, { studentId }, setBusy, c);
      setBusy(c.reading);
      const d = await send({ studentId, action: "read", recordId: id });
      setBusy("");
      if (!d.rows?.length) return setMsg(c.unreadable);
      setDraft({ id, rows: d.rows.map((r) => ({ ...r, percent: r.percent ?? "" })) });
      e.target.reset();
      setFiles([]);
    } catch {
      setBusy("");
      setMsg(c.error);
    }
  }

  async function confirm() {
    setBusy(c.confirm);
    try {
      const d = await send({ studentId, action: "confirm", recordId: draft.id, rows: draft.rows });
      setDraft(null);
      setMsg(d.alerts?.length ? c.alerted(d.alerts) : c.saved);
      refresh();
    } catch {
      setMsg(c.error);
    }
    setBusy("");
  }

  const set = (i, k) => (e) => setDraft({ ...draft, rows: draft.rows.map((r, j) => (j === i ? { ...r, [k]: e.target.value } : r)) });

  return (
    <section className="mt-10 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-xl text-[#14284b]" style={serif}>{c.title}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">{c.intro}</p>
      <p className="mt-2 text-sm font-semibold text-[#14284b]">{c.rule}</p>

      {(data?.detailWanted || []).map((name) => (
        <div key={name} className="mt-5"><DetailUpload studentId={studentId} course={name} c={c} onDone={refresh} /></div>
      ))}

      {draft ? (
        <div className="mt-5">
          <p className="text-[15px] text-slate-700">{c.check}</p>
          <div className="mt-3 space-y-2">
            <div className="grid grid-cols-[1fr_6rem_4.5rem_auto] gap-2 text-xs font-semibold text-slate-500">
              <span>{c.course}</span><span>{c.percent}</span><span>{c.letter}</span><span />
            </div>
            {draft.rows.map((r, i) => (
              <div key={i} className="grid grid-cols-[1fr_6rem_4.5rem_auto] items-center gap-2">
                <input className={cell} value={r.course} onChange={set(i, "course")} aria-label={c.course} />
                <input className={cell} inputMode="decimal" value={r.percent} onChange={set(i, "percent")} aria-label={c.percent} />
                <input className={cell} value={r.letter} onChange={set(i, "letter")} aria-label={c.letter} />
                <button type="button" onClick={() => setDraft({ ...draft, rows: draft.rows.filter((_, j) => j !== i) })} className="px-1 text-sm text-slate-400 hover:text-[#b5351d]">{c.remove}</button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setDraft({ ...draft, rows: [...draft.rows, { course: "", percent: "", letter: "" }] })} className="mt-2 text-sm font-semibold text-[#14284b] hover:underline">{c.addRow}</button>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={confirm} disabled={Boolean(busy)} className={btn}>{c.confirm}</button>
            <button type="button" onClick={() => setDraft(null)} className="rounded-full px-5 py-3 font-semibold text-slate-500 hover:text-[#14284b]">{c.cancel}</button>
          </div>
        </div>
      ) : (
        <form onSubmit={read} className="mt-5" noValidate>
          <label htmlFor="gradeShots" className="block text-sm font-semibold text-[#14284b]">{c.pick}</label>
          <input id="gradeShots" type="file" multiple accept="image/*" onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 4))} className={fileInput} />
          <button type="submit" disabled={Boolean(busy)} className={`${btn} mt-4`}>{busy || c.upload}</button>
        </form>
      )}
      {msg && <p role="status" className="mt-4 rounded-xl bg-[#eef2f8] px-4 py-3 text-sm font-medium text-[#14284b]">{msg}</p>}

      {data?.latest ? (
        <div className="mt-8 border-t border-black/5 pt-6">
          <h3 className="text-base font-semibold text-[#14284b]">{c.latest(day(data.latest.date, lang))}</h3>
          <div className="mt-2"><LatestTable rows={data.latest.rows} /></div>
          {data.series.some((s) => s.points.length > 1) && (
            <>
              <h3 className="mt-8 text-base font-semibold text-[#14284b]">{c.trend}</h3>
              <div className="mt-3"><TrendChart series={data.series} lang={lang} highlight={course} /></div>
            </>
          )}
        </div>
      ) : data && <p className="mt-6 text-sm text-slate-500">{c.none}</p>}
    </section>
  );
}
