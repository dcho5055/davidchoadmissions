import { useCallback, useEffect, useState } from "react";
import { duration } from "./duration.js";
import { Buttons, Empty, Err, Field, Files, Section, Select, Tag, Text } from "./parts.jsx";
import { head, Lang, LANG_KEY, panel, primary, REQ, row, savedLang, secondary, useDay, useSave, useT } from "./ui.js";

const API = "/api/portal/tutor";

function LessonForm({ student, lesson, reload, onClose }) {
  const t = useT();
  const [v, setV] = useState({ day: "", minutes: 60, topics: "", struggles: "", homework: "", next: "", report: "", ...lesson });
  const { busy, error, save } = useSave(reload, onClose, API);
  const set = (k) => (e) => setV((o) => ({ ...o, [k]: e.target.value }));
  return (
    <form className={`${row} space-y-4`} onSubmit={(e) => { e.preventDefault(); save({ action: "lesson", ...v, student: student.id }, t("수업 기록을 저장했습니다. 선생님이 확인한 뒤 공개됩니다.", "Lesson saved. Mr. Cho will review it before the family sees it.")); }}>
      <h3 className="text-lg text-[#14284b]" style={head}>{lesson ? lesson.title : t("새 수업 기록", "New lesson record")}</h3>
      {!lesson && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("수업 날짜 (미국 날짜)", "Lesson date (US date)")} type="date" required value={v.day} onChange={set("day")} />
          <Field label={t("수업 시간 (분)", "Lesson time (minutes)")} type="number" min="5" step="5" required value={v.minutes} onChange={set("minutes")} />
        </div>
      )}
      <Field area label={t("배운 내용", "Topics covered")} required value={v.topics} onChange={set("topics")} />
      <Field area label={t("보완할 점", "To work on")} value={v.struggles} onChange={set("struggles")} />
      <Field area label={t("다음 수업까지 할 일", "Before the next lesson")} value={v.homework} onChange={set("homework")} />
      <Field label={t("다음 수업", "Next lesson")} value={v.next} onChange={set("next")} />
      <Field area label={t("부모님께 전할 말 (선택)", "Message for the parents (optional)")} value={v.report} onChange={set("report")} />
      <Err code={error} />
      <Buttons busy={busy} submit={t("저장", "Save")} onClose={onClose} />
    </form>
  );
}

function LessonRow({ student, s, reload }) {
  const t = useT();
  const day = useDay();
  const [open, setOpen] = useState(false);
  if (open && !s.show) return <LessonForm student={student} lesson={s} reload={reload} onClose={() => setOpen(false)} />;
  return (
    <div className={`${row} space-y-4`}>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="break-words font-semibold text-[#14284b]">{s.title}</p>
          <p className="text-sm text-slate-500">{[day(s.date), s.minutes > 0 && t(duration(s.minutes / 60, true), duration(s.minutes / 60))].filter(Boolean).join(", ")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {!s.show && <Tag>{t("확인 대기", "In review")}</Tag>}
          <button className={secondary} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t("닫기", "Close") : s.show ? t("보기", "View") : t("수정", "Edit")}</button>
        </div>
      </div>
      {open && (
        <div className="space-y-4">
          <Text title={t("배운 내용", "Topics covered")}>{s.topics}</Text>
          <Text title={t("보완할 점", "To work on")}>{s.struggles}</Text>
          <Text title={t("다음 수업까지 할 일", "Before the next lesson")}>{s.homework}</Text>
          <Text title={t("다음 수업", "Next lesson")}>{s.next}</Text>
          <Text title={t("부모님 리포트", "Parent report")}>{s.report}</Text>
        </div>
      )}
    </div>
  );
}

function RequestRow({ r, reload }) {
  const t = useT();
  const day = useDay();
  const [v, setV] = useState({ status: r.status, note: r.note });
  const { busy, error, save } = useSave(reload, undefined, API);
  return (
    <div className={`${row} space-y-4`}>
      <p className="text-sm text-slate-500">{[day(r.date), r.testDate && t(`시험 ${r.testDate}`, `Test ${r.testDate}`)].filter(Boolean).join(", ")}</p>
      <p className="whitespace-pre-wrap break-words text-[15px] leading-7 text-slate-700">{r.text}</p>
      <Files list={r.files} />
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <Select label={t("상태", "Status")} value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })} options={REQ} />
        <Field label={t("메모 (학생·부모님에게 보임)", "Note (visible to student and parents)")} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
      </div>
      <Err code={error} />
      <button className={primary} disabled={busy || (v.status === r.status && v.note === r.note)} onClick={() => save({ action: "request", id: r.id, ...v }, t("저장했습니다.", "Saved."))}>{busy ? t("저장 중…", "Saving…") : t("저장", "Save")}</button>
    </div>
  );
}

function Student({ d, student, reload }) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const requests = d.requests.filter((r) => r.student === student.id);
  const sessions = d.sessions.filter((s) => s.student === student.id);
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl text-[#14284b]" style={head}>{student.name}</h2>
        <p className="mt-1 text-slate-500">{[student.course, student.school, student.grade].filter(Boolean).join(", ")}</p>
      </div>
      {adding ? <div className={panel}><LessonForm student={student} reload={reload} onClose={() => setAdding(false)} /></div> : <button className={primary} onClick={() => setAdding(true)}>{t("수업 기록 쓰기", "Add a lesson record")}</button>}
      {requests.length > 0 && <Section title={t("학생이 올린 자료와 요청", "Materials and requests from the student")}>{requests.map((r) => <RequestRow key={r.id} r={r} reload={reload} />)}</Section>}
      {sessions.length > 0 ? <Section title={t("수업 기록", "Lessons")}>{sessions.map((s) => <LessonRow key={s.id} student={student} s={s} reload={reload} />)}</Section> : <Empty>{t("아직 수업 기록이 없습니다.", "No lessons yet.")}</Empty>}
    </div>
  );
}

export default function Tutor() {
  const [lang, setLang] = useState(() => savedLang(navigator.language?.startsWith("ko") ? "ko" : "en"));
  const [view, setView] = useState({ kind: "loading" }); // loading | ready | error
  const [id, setId] = useState("");
  const [notice, setNotice] = useState("");
  const t = (ko, en) => (lang === "ko" ? ko : en);

  const load = useCallback(async (done = "") => {
    try {
      const res = await fetch(API, { cache: "no-store", credentials: "same-origin" });
      if (res.status === 401) return window.location.replace("/portal/"); // not signed in as a tutor: sign-in sends each role to its own page
      if (!res.ok) throw new Error();
      setView({ kind: "ready", d: await res.json() });
      setNotice(done);
    } catch {
      setView((v) => (v.kind === "ready" ? v : { kind: "error" }));
      if (done) setNotice(done);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
  }, [load]);

  function switchLang() {
    const next = lang === "ko" ? "en" : "ko";
    setLang(next);
    setNotice("");
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // the choice just isn't remembered
    }
  }
  async function signOut() {
    await fetch("/api/portal", { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ action: "logout" }) }).catch(() => {});
    window.location.assign("/portal/");
  }

  const d = view.d;
  const student = d && (d.students.find((s) => s.id === id) || d.students[0]);
  return (
    <Lang.Provider value={lang}>
      <div lang={lang} className="min-h-screen bg-[#f7f6f2] text-[#14181f]" style={{ fontFamily: "Inter, 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif", ...(lang === "ko" ? { wordBreak: "keep-all" } : {}) }}>
        <header className="border-b border-black/5">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
            <a href="/" className="text-xl text-[#14284b]" style={head}>IMT Academy</a>
            <div className="flex items-center gap-3">
              <button lang={lang === "ko" ? "en" : "ko"} className="rounded-full border border-black/10 px-3 py-1.5 text-sm font-medium text-slate-600 hover:border-[#14284b] hover:text-[#14284b]" onClick={switchLang}>{lang === "ko" ? "English" : "한국어"}</button>
              {d && <button className="text-sm font-medium text-slate-500 hover:text-[#14284b]" onClick={signOut}>{t("로그아웃", "Sign out")}</button>}
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6">
          {view.kind === "loading" && <p className="text-slate-500">{t("불러오는 중…", "Loading…")}</p>}
          {view.kind === "error" && <div className={`${panel} p-6`}><p className="text-slate-600">{t("불러오지 못했습니다.", "Could not load.")}</p><button className={`${primary} mt-4`} onClick={() => load()}>{t("다시 시도", "Try again")}</button></div>}
          {d && (
            <>
              <h1 className="text-3xl text-[#14284b]" style={head}>{t("튜터 페이지", "Tutor page")}</h1>
              {d.students.length > 1 && (
                <nav className="-mx-4 mt-5 flex gap-6 overflow-x-auto overflow-y-hidden border-b border-black/10 px-4 sm:mx-0 sm:px-0">
                  {d.students.map((s) => (
                    <button key={s.id} aria-current={s.id === student.id ? "page" : undefined} onClick={() => { setId(s.id); setNotice(""); }}
                      className={`shrink-0 whitespace-nowrap border-b-2 pb-3 text-sm font-semibold ${s.id === student.id ? "border-[#14284b] text-[#14284b]" : "border-transparent text-slate-500 hover:text-[#14284b]"}`}>{s.name}</button>
                  ))}
                </nav>
              )}
              <p role="status" className={notice ? "mt-5 rounded-xl bg-[#e7edf7] px-4 py-3 text-sm font-medium text-[#14284b]" : "sr-only"}>{notice}</p>
              <div className="mt-7">{student ? <Student key={student.id} d={d} student={student} reload={load} /> : <Empty>{t("아직 담당 학생이 없습니다. 조 선생님께 문의해 주세요.", "No students are assigned to you yet. Please ask Mr. Cho.")}</Empty>}</div>
            </>
          )}
        </main>
      </div>
    </Lang.Provider>
  );
}
