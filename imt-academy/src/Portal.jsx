import { useCallback, useEffect, useState } from "react";
import GoogleButton from "./GoogleButton.jsx";
import { duration } from "./duration.js";

const MAX_RAW = 3_000_000;
const serif = { fontFamily: "'Plus Jakarta Sans', Inter, 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif", fontWeight: 700, letterSpacing: "-0.025em" };
const input = "mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-base text-[#14181f] outline-none focus:border-[#14284b] focus:ring-2 focus:ring-[#14284b]/15";
const label = "block text-sm font-semibold text-[#14284b]";

const T = {
  ko: {
    switch: "English",
    portal: "학생 포털",
    signInTitle: "학생·부모님 로그인",
    signInText: "구글 계정으로 로그인하거나 가입하세요. 처음 가입하시면 선생님이 확인한 뒤 이용하실 수 있습니다.",
    signOut: "로그아웃",
    admin: "관리자",
    howTitle: "이용 방법",
    howSteps: [
      ["구글 계정으로 로그인", "상담 신청서에 적으신 이메일의 구글 계정으로 로그인하시면 바로 들어오실 수 있습니다. 학생도 자기 구글 계정으로 가입할 수 있고, 선생님이 확인한 뒤 연결됩니다."],
      ["학교 자료 올리기", "최근 시험지, 수업 노트·학습지와 그 답, 다가오는 시험 범위를 사진이나 PDF로 올려 주세요. 휴대폰으로 찍은 사진 그대로 괜찮습니다."],
      ["수업 기록·리포트 확인", "매 수업이 끝나면 배운 내용, 보완할 점, 다음 수업까지 할 일과 부모님 리포트가 이 페이지에 쌓입니다. 리포트는 이메일로도 보내 드립니다."],
    ],
    firstTitle: "처음 오셨나요? 먼저 학교 자료를 올려 주세요",
    firstText: "학교 선생님이 무엇을 가르치고 시험이 어떻게 나오는지 알아야 그 수준에 맞춰 수업을 준비할 수 있습니다. 아래 칸에 이렇게 올려 주세요.",
    firstList: [
      "최근 시험지·퀴즈 (채점된 것이면 더 좋습니다)",
      "수업 노트와 학습지, 숙제 — 답도 같이 올려 주세요 (답지, 선생님이 채운 노트, 본인 풀이)",
      "다음 시험 날짜와 범위 (선생님이 준 안내문이나 스터디 가이드)",
      "학생이 어려워하는 문제나 단원",
    ],
    firstTip: "한 번에 10개까지 올릴 수 있고, 여러 번 나눠 올려도 됩니다.",
    guide: "자세한 안내 (영어)",
    filesHint: "휴대폰 사진·스크린샷·PDF 모두 됩니다. 한 번에 10개까지.",
    pendingTitle: "가입 확인 중입니다",
    pendingText: "선생님이 확인하면 바로 이용하실 수 있습니다. 아래 정보를 알려 주시면 더 빨리 연결해 드립니다.",
    pendingSaved: "받았습니다. 선생님이 확인하면 이 페이지에서 바로 보실 수 있습니다.",
    iAm: "저는",
    studentName: "학생 이름",
    note: "메모",
    save: "보내기",
    googleMissing: "구글 로그인 설정이 아직 완료되지 않았습니다. 잠시 후 다시 시도해 주세요.",
    googleFail: "구글 로그인에 실패했습니다. 다시 시도해 주세요.",
    mismatch: "이 이메일은 다른 구글 계정에 연결되어 있습니다. 선생님께 문의해 주세요.",
    loadError: "불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
    askTitle: "다음 수업에 배우고 싶은 내용",
    askIntro: "학교에서 배우는 내용, 어려운 숙제, 다가오는 시험 범위를 수업 전에 올려 주세요. 노트와 답을 같이 올리면 분석해서 수업을 준비하겠습니다.",
    askPh: "예: 다음 주 금요일 Unit 6 시험 — 삼각비 응용문제, 숙제 12번이 이해가 안 돼요",
    by: "작성자",
    byStudent: "학생",
    byParent: "부모님",
    testDate: "시험 날짜",
    files: "사진·PDF (숙제, 시험지, 노트)",
    optional: "선택",
    send: "보내기",
    sending: "보내는 중…",
    uploading: (i, n) => `파일 올리는 중 ${i}/${n}…`,
    sent: "받았습니다. 다음 수업 전에 준비해 두겠습니다.",
    fileFail: (n) => `"${n}" 파일을 올리지 못했습니다. 다시 시도해 주세요.`,
    required: "내용을 적어 주세요.",
    myRequests: "보낸 요청",
    status: { New: "확인 전", Planned: "수업에 반영 예정", Done: "완료" },
    david: "선생님 메모",
    hours: "패키지 시간",
    hoursLeft: (h) => `${duration(h.left, true)} 남았습니다`,
    hoursUsed: (h) => `총 ${duration(h.total, true)} 중 ${duration(h.used, true)} 사용`,
    minutes: (n) => duration(n / 60, true),
    history: "수업 기록",
    noHistory: "아직 공개된 수업 기록이 없습니다.",
    topics: "배운 내용",
    struggles: "보완할 점",
    homework: "다음 수업까지",
    next: "다음 수업",
    report: "부모님 리포트",
    showReport: "리포트 보기",
    hideReport: "접기",
    test: "시험",
  },
  en: {
    switch: "한국어",
    portal: "Student Portal",
    signInTitle: "Student & parent sign in",
    signInText: "Sign in or sign up with your Google account. New accounts are activated after Mr. Cho confirms them.",
    signOut: "Sign out",
    admin: "Admin",
    howTitle: "How it works",
    howSteps: [
      ["Sign in with Google", "Use the Google account for the email you put on the request form and you're in right away. Students can sign up with their own Google account too; Mr. Cho will connect it."],
      ["Upload school materials", "Share recent tests, class notes or worksheets with the answers, and what's on the next test — photos or PDFs. Phone photos are fine."],
      ["See lesson notes and reports", "After every lesson, what we covered, what to work on, homework and the parent report appear here. Reports are also emailed."],
    ],
    firstTitle: "New here? Start by uploading school materials",
    firstText: "Knowing what the teacher covers and how the tests look lets Mr. Cho prepare lessons at exactly that level. Please share:",
    firstList: [
      "Recent tests or quizzes (graded ones are best)",
      "Class notes, worksheets and homework, together with the answers (answer key, completed notes or your own work)",
      "Next test date and topics (study guide or teacher's notice)",
      "Problems or units the student finds hard",
    ],
    firstTip: "Up to 10 files at a time — you can upload more anytime.",
    guide: "See the student guide",
    filesHint: "Phone photos, screenshots and PDFs all work. Up to 10 at a time.",
    pendingTitle: "Your account is waiting for approval",
    pendingText: "Mr. Cho will connect your account soon. Tell us who you are so it's faster.",
    pendingSaved: "Thanks! You'll see everything here once Mr. Cho approves your account.",
    iAm: "I am the",
    studentName: "Student name",
    note: "Note",
    save: "Send",
    googleMissing: "Google sign-in isn't set up yet. Please try again later.",
    googleFail: "Google sign-in failed. Please try again.",
    mismatch: "This email is linked to a different Google account. Please contact Mr. Cho.",
    loadError: "Could not load. Please try again in a moment.",
    askTitle: "What do you want to work on next?",
    askIntro: "Before each lesson, share what your class is covering, homework questions or your next test. Upload your notes and the answers together, and Mr. Cho will go through them and prepare your lesson.",
    askPh: "e.g. Unit 6 test next Friday — trig word problems; I don't get homework #12",
    by: "From",
    byStudent: "Student",
    byParent: "Parent",
    testDate: "Test date",
    files: "Photos / PDFs (homework, tests, notes)",
    optional: "optional",
    send: "Send",
    sending: "Sending…",
    uploading: (i, n) => `Uploading file ${i}/${n}…`,
    sent: "Got it. Mr. Cho will prepare it before your next lesson.",
    fileFail: (n) => `Could not upload "${n}". Please try again.`,
    required: "Please write what you'd like to work on.",
    myRequests: "Your requests",
    status: { New: "Not reviewed yet", Planned: "Planned for a lesson", Done: "Done" },
    david: "Note from Mr. Cho",
    hours: "Package hours",
    hoursLeft: (h) => `${duration(h.left)} left`,
    hoursUsed: (h) => `${duration(h.used)} of ${duration(h.total)} used`,
    minutes: (n) => duration(n / 60),
    history: "Lesson history",
    noHistory: "No lesson records yet.",
    topics: "What we covered",
    struggles: "To work on",
    homework: "Before next lesson",
    next: "Next lesson",
    report: "Parent report",
    showReport: "Show report",
    hideReport: "Hide",
    test: "Test",
  },
};

function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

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
    // send the original
  }
  return { blob: file, type: file.type, name: file.name };
}

function fmtDate(iso, lang) {
  try {
    return new Date(iso).toLocaleDateString(lang === "ko" ? "ko-KR" : "en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "America/New_York" });
  } catch {
    return iso.slice(0, 10);
  }
}

function Block({ title, text }) {
  if (!text) return null;
  return (
    <div>
      <p className="text-sm font-semibold text-[#14284b]">{title}</p>
      <p className="mt-1 whitespace-pre-wrap text-[15px] leading-7 text-slate-700">{text}</p>
    </div>
  );
}

function Session({ s, c, lang }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
      <p className="text-sm text-slate-500">{fmtDate(s.date, lang)}{s.minutes ? ` · ${c.minutes(s.minutes)}` : ""}</p>
      <h3 className="mt-1 text-lg text-[#14284b]" style={serif}>{s.title}</h3>
      <div className="mt-4 space-y-4">
        <Block title={c.topics} text={s.topics} />
        <Block title={c.struggles} text={s.struggles} />
        <Block title={c.homework} text={s.homework} />
        <Block title={c.next} text={s.next} />
      </div>
      {s.report && (
        <div className="mt-5 border-t border-black/5 pt-4">
          <button type="button" onClick={() => setOpen(!open)} className="text-sm font-semibold text-[#b5651d] hover:underline">
            {open ? c.hideReport : `${c.report} — ${c.showReport}`}
          </button>
          {open && <p className="mt-3 whitespace-pre-wrap rounded-2xl bg-[#f7f6f2] p-4 text-[15px] leading-7 text-slate-700">{s.report}</p>}
        </div>
      )}
    </article>
  );
}

const post = (body) =>
  fetch("/api/portal", { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) });

function Pending({ c, me, note, onSent }) {
  const [v, setV] = useState({ role: me.role || "Parent", studentName: "", note: "" });
  const [sent, setSent] = useState(Boolean(note));
  async function send(e) {
    e.preventDefault();
    const res = await post({ action: "signup", ...v });
    if (res.ok) {
      setSent(true);
      onSent?.();
    }
  }
  return (
    <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
      <h1 className="text-2xl text-[#14284b]" style={serif}>{c.pendingTitle}</h1>
      <p className="mt-1 text-sm text-slate-500">{me.email}</p>
      {sent ? (
        <p className="mt-5 text-slate-600">{c.pendingSaved}</p>
      ) : (
        <form onSubmit={send} className="mt-5 space-y-5">
          <p className="text-slate-600">{c.pendingText}</p>
          <div>
            <p className={label}>{c.iAm}</p>
            <div className="mt-2 flex gap-2">
              {["Parent", "Student"].map((k) => (
                <label key={k} className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-medium ${v.role === k ? "border-[#14284b] bg-[#14284b] text-white" : "border-black/10 bg-white text-slate-700"}`}>
                  <input type="radio" className="sr-only" checked={v.role === k} onChange={() => setV({ ...v, role: k })} />
                  {k === "Student" ? c.byStudent : c.byParent}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="sn" className={label}>{c.studentName}</label>
            <input id="sn" className={input} value={v.studentName} onChange={(e) => setV({ ...v, studentName: e.target.value })} />
          </div>
          <div>
            <label htmlFor="nt" className={label}>{c.note} <span className="font-normal text-slate-400">({c.optional})</span></label>
            <textarea id="nt" rows={2} className={input} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </div>
          <button type="submit" className="inline-flex rounded-full bg-[#14284b] px-8 py-3.5 font-semibold text-white hover:bg-[#0e1d38]">{c.save}</button>
        </form>
      )}
    </section>
  );
}

function HowTo({ c, open: initial = false }) {
  const [open, setOpen] = useState(initial);
  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-left">
        <span className="text-lg text-[#14284b]" style={serif}>{c.howTitle}</span>
        <span className="text-slate-400">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <ol className="mt-5 space-y-4">
          {c.howSteps.map(([t, d], i) => (
            <li key={t} className="flex gap-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#14284b] text-sm font-semibold text-white">{i + 1}</span>
              <div>
                <p className="font-semibold text-[#14284b]">{t}</p>
                <p className="mt-1 text-[15px] leading-6 text-slate-600">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default function Portal() {
  const [view, setView] = useState({ kind: "loading" }); // loading | signedOut | pending | ready | error
  const [lang, setLang] = useState(null);
  const [studentId, setStudentId] = useState("");
  const [reload, setReload] = useState(0);
  const [v, setV] = useState({ text: "", testDate: "" });
  const [files, setFiles] = useState([]);
  const [state, setState] = useState("idle");
  const [progress, setProgress] = useState("");
  const [msg, setMsg] = useState("");
  const [fileErrors, setFileErrors] = useState([]);

  useEffect(() => {
    let alive = true;
    fetch(`/api/portal${studentId ? `?s=${studentId}` : ""}`, { cache: "no-store", credentials: "same-origin" })
      .then(async (res) => {
        if (!alive) return;
        if (res.status === 401) return setView({ kind: "signedOut" });
        if (!res.ok) throw new Error();
        const d = await res.json();
        if (!alive) return;
        if (d.me?.admin) return window.location.replace("/admin/");
        if (d.pending) return setView({ kind: "pending", me: d.me, note: d.signupNote });
        setView({ kind: "ready", ...d });
        setLang((l) => l || (d.me.role === "Student" ? "en" : d.data.student.lang));
      })
      .catch(() => alive && setView({ kind: "error" }));
    return () => {
      alive = false;
    };
  }, [studentId, reload]);

  const L = lang || (navigator.language?.startsWith("ko") ? "ko" : "en");
  const c = T[L];
  const refresh = useCallback(() => setReload((n) => n + 1), []);
  const signedIn = useCallback((d) => (d?.admin ? window.location.assign("/admin/") : refresh()), [refresh]);

  async function signOut() {
    await post({ action: "logout" });
    try {
      window.google?.accounts.id.disableAutoSelect();
    } catch {
      // ignore
    }
    setView({ kind: "signedOut" });
  }

  async function submit(e) {
    e.preventDefault();
    const sid = view.data.student.id;
    setMsg("");
    setFileErrors([]);
    if (!v.text.trim()) return setMsg(c.required);
    setState("sending");
    setProgress(c.sending);
    let id;
    try {
      const res = await post({ studentId: sid, ...v });
      const d = await res.json();
      if (!res.ok || !d.id) throw new Error();
      id = d.id;
    } catch {
      setState("idle");
      return setMsg(c.loadError);
    }
    const failed = [];
    for (let i = 0; i < files.length; i++) {
      setProgress(c.uploading(i + 1, files.length));
      try {
        const p = await prepare(files[i]);
        if (p.blob.size > MAX_RAW) throw new Error();
        const res = await post({ studentId: sid, action: "upload", recordId: id, filename: p.name, contentType: p.type, data: await toBase64(p.blob) });
        if (!res.ok) throw new Error();
      } catch {
        failed.push(files[i].name);
      }
    }
    setFileErrors(failed);
    setV({ text: "", testDate: "" });
    setFiles([]);
    e.target.reset();
    setState("idle");
    setMsg(c.sent);
    refresh();
  }

  const wrap = { fontFamily: "Inter, 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif", ...(L === "ko" ? { wordBreak: "keep-all" } : {}) };
  const data = view.kind === "ready" ? view.data : null;

  return (
    <div lang={L} className="min-h-screen bg-[#f7f6f2] text-[#14181f]" style={wrap}>
      <header className="border-b border-black/5">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <a href="/" className="text-xl font-semibold tracking-tight text-[#14284b]" style={serif}>IMT Academy</a>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setLang(L === "ko" ? "en" : "ko")} className="rounded-full border border-black/10 px-3 py-1.5 text-sm font-medium text-slate-600 hover:border-[#14284b] hover:text-[#14284b]">{c.switch}</button>
            {(view.kind === "ready" || view.kind === "pending") && (
              <button type="button" onClick={signOut} className="rounded-full px-3 py-1.5 text-sm font-medium text-slate-500 hover:text-[#14284b]">{c.signOut}</button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-24 pt-10 sm:px-6">
        {view.kind === "loading" && <p className="text-slate-500">…</p>}
        {view.kind === "error" && <p className="rounded-3xl bg-white p-8 text-lg text-slate-600 shadow-sm">{c.loadError}</p>}
        {view.kind === "signedOut" && (
          <section className="rounded-3xl bg-white p-8 shadow-sm sm:p-10">
            <p className={`text-sm font-semibold text-[#b5651d] ${L === "ko" ? "tracking-[0.08em]" : "uppercase tracking-[0.2em]"}`}>{c.portal}</p>
            <h1 className="mt-3 text-3xl text-[#14284b]" style={serif}>{c.signInTitle}</h1>
            <p className="mt-3 leading-7 text-slate-600">{c.signInText}</p>
            <div className="mt-6"><GoogleButton endpoint="/api/portal" c={c} lang={L} onDone={signedIn} /></div>
          </section>
        )}
        {view.kind === "signedOut" && <div className="mt-6"><HowTo c={c} open /></div>}
        {view.kind === "signedOut" && <p className="mt-8 text-center"><a href="/admin/" className="text-sm text-slate-500 underline-offset-4 hover:text-[#14284b] hover:underline">{c.admin}</a></p>}
        {view.kind === "pending" && <Pending c={c} me={view.me} note={view.note} />}
        {data && (
          <>
            <p className={`text-sm font-semibold text-[#b5651d] ${L === "ko" ? "tracking-[0.08em]" : "uppercase tracking-[0.2em]"}`}>{c.portal}</p>
            {view.students.length > 1 ? (
              <select value={data.student.id} onChange={(e) => setStudentId(e.target.value)} className="mt-3 rounded-xl border border-black/10 bg-white px-3 py-2 text-2xl font-bold text-[#14284b]">
                {view.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            ) : (
              <h1 className="mt-3 text-4xl text-[#14284b]" style={serif}>{data.student.name}</h1>
            )}
            {(data.student.school || data.student.course) && (
              <p className="mt-2 text-slate-500">{[data.student.course, data.student.school].filter(Boolean).join(" · ")}</p>
            )}

            {data.hours && (
              <section className="mt-8 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
                <h2 className="text-sm font-semibold text-slate-500">{c.hours}</h2>
                <p className="mt-1 text-2xl text-[#14284b]" style={serif}>{c.hoursLeft(data.hours)}</p>
                <p className="mt-1 text-slate-600">{c.hoursUsed(data.hours)}</p>
              </section>
            )}

            <section className="mt-10 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
              {data.requests.length === 0 && (
                <div className="mb-6 rounded-2xl bg-[#fdf4ea] p-5">
                  <p className="font-semibold text-[#8a4a12]">{c.firstTitle}</p>
                  <p className="mt-2 text-[15px] leading-6 text-slate-700">{c.firstText}</p>
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-[15px] leading-6 text-slate-700">
                    {c.firstList.map((x) => <li key={x}>{x}</li>)}
                  </ul>
                  <p className="mt-3 text-sm text-slate-500">{c.firstTip}</p>
                </div>
              )}
              <h2 className="text-xl text-[#14284b]" style={serif}>{c.askTitle}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">{c.askIntro} <a href="/guide/" target="_blank" rel="noreferrer" className="font-semibold text-[#14284b] underline underline-offset-2">{c.guide}</a></p>
              <form onSubmit={submit} className="mt-5 space-y-5" noValidate>
                <textarea rows={4} className={input} placeholder={c.askPh} value={v.text} onChange={(e) => setV({ ...v, text: e.target.value })} />
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="testDate" className={label}>{c.testDate} <span className="font-normal text-slate-400">({c.optional})</span></label>
                    <input id="testDate" type="date" className={input} value={v.testDate} onChange={(e) => setV({ ...v, testDate: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label htmlFor="files" className={label}>{c.files} <span className="font-normal text-slate-400">({c.optional})</span></label>
                  <p className="mt-1 text-sm text-slate-500">{c.filesHint}</p>
                  <input id="files" type="file" multiple accept="image/*,application/pdf" onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 10))}
                    className="mt-2 block w-full text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-[#eef2f8] file:px-4 file:py-2 file:font-semibold file:text-[#14284b]" />
                </div>
                {msg && <p role="status" className="rounded-xl bg-[#eef2f8] px-4 py-3 text-sm font-medium text-[#14284b]">{msg}</p>}
                {fileErrors.map((n) => <p key={n} className="text-sm text-[#b5651d]">{c.fileFail(n)}</p>)}
                <button type="submit" disabled={state === "sending"} className="inline-flex rounded-full bg-[#14284b] px-8 py-3.5 font-semibold text-white hover:bg-[#0e1d38] disabled:opacity-60">
                  {state === "sending" ? progress : c.send}
                </button>
              </form>

              {data.requests.length > 0 && (
                <div className="mt-8 border-t border-black/5 pt-6">
                  <h3 className="text-base font-semibold text-[#14284b]">{c.myRequests}</h3>
                  <ul className="mt-3 space-y-3">
                    {data.requests.map((r) => (
                      <li key={r.id} className="rounded-2xl bg-[#f7f6f2] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <span>{fmtDate(r.date, L)} · {r.by === "Parent" ? c.byParent : c.byStudent}{r.testDate ? ` · ${c.test} ${r.testDate}` : ""}</span>
                          <span className={`rounded-full px-2.5 py-1 font-semibold ${r.status === "Done" ? "bg-green-100 text-green-800" : r.status === "Planned" ? "bg-blue-100 text-blue-800" : "bg-white text-slate-600"}`}>{c.status[r.status] || r.status}</span>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap text-[15px] leading-6 text-slate-700">{r.text}</p>
                        {r.files.length > 0 && <p className="mt-1 text-xs text-slate-500">📎 {r.files.join(", ")}</p>}
                        {r.note && <p className="mt-2 text-sm text-[#14284b]"><b>{c.david}:</b> {r.note}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section className="mt-12">
              <h2 className="text-2xl text-[#14284b]" style={serif}>{c.history}</h2>
              <div className="mt-5 space-y-5">
                {data.sessions.length ? data.sessions.map((s) => <Session key={s.id} s={s} c={c} lang={L} />) : <p className="text-slate-500">{c.noHistory}</p>}
              </div>
            </section>
            <div className="mt-12"><HowTo c={c} /></div>
          </>
        )}
      </main>
    </div>
  );
}
