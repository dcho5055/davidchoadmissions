import { useCallback, useEffect, useState } from "react";
import GoogleButton from "./GoogleButton.jsx";

const head = { fontFamily: "'Plus Jakarta Sans', Inter, 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif", fontWeight: 700, letterSpacing: "-0.025em" };
const input = "mt-1.5 w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-base text-[#14181f] outline-none focus:border-[#14284b] focus:ring-2 focus:ring-[#14284b]/15";
const primary = "rounded-full bg-[#14284b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0e1d38] disabled:opacity-60";
const secondary = "rounded-full border border-black/15 bg-white px-4 py-2 text-sm font-semibold text-[#14284b] hover:border-[#14284b] disabled:opacity-60";
const card = "rounded-2xl bg-white p-5 shadow-sm sm:p-6";

const G = {
  googleMissing: "구글 로그인 설정을 찾지 못했습니다.",
  googleFail: "구글 로그인에 실패했습니다. 다시 시도해 주세요.",
  mismatch: "이 구글 계정은 관리자가 아닙니다. dcho5055@gmail.com으로 로그인해 주세요.",
};
const ERR = {
  missing_name: "학생 이름을 적어 주세요.",
  bad_email: "이메일 주소를 확인해 주세요.",
  same_email: "학생과 부모님 이메일이 같습니다. 부모님 칸에만 적어 주세요.",
  missing_student: "연결할 학생을 먼저 선택해 주세요.",
  login_exists: "이미 등록된 이메일입니다. 아래 목록에서 수정해 주세요.",
  signed_out: "로그인이 만료되었습니다. 새로고침해서 다시 로그인해 주세요.",
};
const ROLE = { Parent: "부모님", Student: "학생" };
const REQ = { New: "확인 전", Planned: "수업에 반영 예정", Done: "완료" };
const INQ = { New: "새 문의", Analyzing: "분석 중", "Proposal sent": "제안 보냄", "Trial booked": "수업 예약", Enrolled: "등록", "Not a fit": "진행 안 함" };
const TABS = [["todo", "할 일"], ["students", "학생"], ["logins", "로그인"], ["requests", "학생 요청"], ["sessions", "수업 기록"], ["inquiries", "문의"]];

const day = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleDateString("ko-KR", { year: "numeric", month: "short", day: "numeric" });
};

async function post(body) {
  let res;
  try {
    res = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) });
  } catch {
    throw new Error("인터넷 연결을 확인해 주세요.");
  }
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(ERR[d.error] || "저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  return d;
}

// Runs a save, then reloads the page data. Keeps the form open with a message if it fails.
function useSave(reload, after) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(body, done) {
    setBusy(true);
    setError("");
    try {
      const d = await post(body);
      await reload(d.warning ? "학생은 저장했지만 포털 로그인은 만들지 못했습니다. ‘로그인’ 탭에서 추가해 주세요." : done);
      after?.();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }
  return { busy, error, save };
}

function Field({ label, hint, area, ...p }) {
  return (
    <label className="block text-sm font-semibold text-[#14284b]">
      {label}
      {area ? <textarea rows={4} className={`${input} font-normal`} {...p} /> : <input className={`${input} font-normal`} {...p} />}
      {hint && <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span>}
    </label>
  );
}
function Select({ label, options, ...p }) {
  return (
    <label className="block text-sm font-semibold text-[#14284b]">
      {label}
      <select className={`${input} font-normal`} {...p}>
        {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </label>
  );
}
function Check({ label, checked, onChange }) {
  return (
    <label className="flex items-center gap-2.5 text-sm text-slate-700">
      <input type="checkbox" className="h-4 w-4 accent-[#14284b]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
const Err = ({ text }) => (text ? <p role="alert" className="text-sm font-medium text-[#b5351d]">{text}</p> : null);
const Badge = ({ on, children }) => <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${on ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"}`}>{children}</span>;
const Empty = ({ children }) => <p className="rounded-2xl border border-dashed border-black/15 p-6 text-slate-500">{children}</p>;
const Text = ({ title, children }) => (children ? <div><p className="text-sm font-semibold text-[#14284b]">{title}</p><p className="mt-1 whitespace-pre-wrap text-[15px] leading-7 text-slate-700">{children}</p></div> : null);
const Out = ({ href, children }) => (/^https:\/\//.test(href) ? <a href={href} target="_blank" rel="noreferrer" className="text-sm font-semibold text-[#b5651d] hover:underline">{children}</a> : null);
const Files = ({ list }) => (list.length ? <div className="flex flex-wrap gap-x-4 gap-y-1">{list.map((f, i) => <Out key={i} href={f.url}>{f.name}</Out>)}</div> : null);

function StudentForm({ student, seed, reload, onClose }) {
  const s = student || seed || {};
  const [v, setV] = useState({
    name: s.name || "", grade: s.grade || "", school: s.school || "", course: s.course || "", parentName: s.parentName || "", parentEmail: s.parentEmail || "",
    parentPhone: s.parentPhone || "", studentEmail: s.studentEmail || "", keyword: s.keyword || "", lang: s.lang || "Korean", active: student ? student.active : true, grantParent: !student, autoReport: student ? student.autoReport : true,
  });
  const { busy, error, save } = useSave(reload, onClose);
  const set = (k) => (e) => setV((o) => ({ ...o, [k]: e.target.value }));
  return (
    <form className={`${card} space-y-5`} onSubmit={(e) => { e.preventDefault(); save({ action: "student", id: student?.id, ...v }, student ? "학생 정보를 저장했습니다." : "학생을 등록했습니다."); }}>
      <h3 className="text-lg text-[#14284b]" style={head}>{student ? `${student.name} 수정` : "새 학생 등록"}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="학생 이름" value={v.name} onChange={set("name")} required />
        <Field label="학년" value={v.grade} onChange={set("grade")} />
        <Field label="학교" value={v.school} onChange={set("school")} />
        <Field label="과목" value={v.course} onChange={set("course")} placeholder="예: Geometry" />
        <Field label="부모님 이름" value={v.parentName} onChange={set("parentName")} />
        <Field label="부모님 전화" type="tel" value={v.parentPhone} onChange={set("parentPhone")} />
        <Field label="부모님 이메일" type="email" value={v.parentEmail} onChange={set("parentEmail")} />
        <Field label={student ? "학생 로그인 추가 (구글 이메일)" : "학생 이메일 (구글)"} type="email" value={v.studentEmail} onChange={set("studentEmail")} hint="적으면 학생도 포털에 바로 로그인할 수 있습니다." />
        <Field label="캘린더 키워드" value={v.keyword} onChange={set("keyword")} hint="캘린더와 Zoom 수업 제목에 들어가는 이름. 새 학생은 비워 두면 이름 첫 단어를 씁니다." />
        <Select label="포털 언어" value={v.lang} onChange={set("lang")} options={{ Korean: "한국어", English: "English" }} />
      </div>
      <div className="space-y-2.5">
        {v.parentEmail && <Check label="이 부모님 이메일로 포털 로그인 허용" checked={v.grantParent} onChange={(x) => setV((o) => ({ ...o, grantParent: x }))} />}
        <Check label="수업 후 부모님께 리포트 자동 발송 (검토 없이 바로 나갑니다)" checked={v.autoReport} onChange={(x) => setV((o) => ({ ...o, autoReport: x }))} />
        {v.autoReport && !v.parentEmail && <p className="pl-6.5 text-sm text-[#b5651d]">부모님 이메일을 넣어야 리포트가 발송됩니다.</p>}
        <Check label="현재 수업 중인 학생 (끄면 포털에서 이 학생이 보이지 않습니다)" checked={v.active} onChange={(x) => setV((o) => ({ ...o, active: x }))} />
      </div>
      <Err text={error} />
      <div className="flex gap-2">
        <button className={primary} disabled={busy}>{busy ? "저장 중…" : student ? "저장" : "학생 등록"}</button>
        <button type="button" className={secondary} onClick={onClose}>취소</button>
      </div>
    </form>
  );
}

function LoginForm({ login, students, reload, onClose, onNewStudent }) {
  const pending = login && !login.active;
  const [v, setV] = useState({ email: "", name: login?.name || "", role: login?.role || "Parent", students: login?.students || [], active: true });
  const { busy, error, save } = useSave(reload, onClose);
  const toggle = (id) => setV((o) => ({ ...o, students: o.students.includes(id) ? o.students.filter((x) => x !== id) : [...o.students, id] }));
  return (
    <form className={`${card} space-y-5`} onSubmit={(e) => { e.preventDefault(); save({ action: "login", id: login?.id, ...v }, pending ? "승인했습니다." : "로그인 정보를 저장했습니다."); }}>
      <h3 className="break-words text-lg text-[#14284b]" style={head}>{login ? login.email : "로그인 추가"}</h3>
      {login?.note && <Text title="가입할 때 쓴 내용">{login.note}</Text>}
      <div className="grid gap-4 sm:grid-cols-2">
        {!login && <Field label="구글 이메일" type="email" required value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />}
        <Field label="이름" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        <Select label="구분" value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })} options={ROLE} />
      </div>
      <fieldset>
        <legend className="text-sm font-semibold text-[#14284b]">볼 수 있는 학생</legend>
        <p className="mt-1 text-sm text-slate-500">본인 또는 자녀만 선택하세요. 선택한 학생의 수업 기록과 리포트가 모두 보입니다.</p>
        <div className="mt-2 space-y-2">
          {students.map((s) => <Check key={s.id} label={s.active ? s.name : `${s.name} (수업 종료)`} checked={v.students.includes(s.id)} onChange={() => toggle(s.id)} />)}
        </div>
        {pending && <button type="button" className="mt-3 text-sm font-semibold text-[#b5651d] hover:underline" onClick={onNewStudent}>목록에 없으면 새 학생으로 등록</button>}
      </fieldset>
      <Err text={error} />
      <div className="flex flex-wrap gap-2">
        <button className={primary} disabled={busy}>{busy ? "저장 중…" : pending ? "승인" : "저장"}</button>
        {login?.active && <button type="button" className={secondary} disabled={busy} onClick={() => save({ action: "login", id: login.id, ...v, active: false }, "로그인을 중지했습니다.")}>로그인 중지</button>}
        <button type="button" className={secondary} onClick={onClose}>취소</button>
      </div>
    </form>
  );
}

function LoginRow({ login, students, reload }) {
  const [mode, setMode] = useState("");
  const names = login.students.map((id) => students.find((s) => s.id === id)?.name).filter(Boolean).join(", ");
  if (login.admin) {
    return (
      <div className={`${card} flex flex-wrap items-center justify-between gap-3`}>
        <div className="min-w-0">
          <p className="break-words font-semibold text-[#14284b]">{login.name || login.email}</p>
          <p className="break-words text-sm text-slate-500">{login.email} · 모든 학생을 관리합니다</p>
        </div>
        <span className="rounded-full bg-[#14284b] px-3 py-1.5 text-xs font-semibold text-white">관리자</span>
      </div>
    );
  }
  if (mode === "edit") return <LoginForm login={login} students={students} reload={reload} onClose={() => setMode("")} onNewStudent={() => setMode("new")} />;
  if (mode === "new") {
    const name = login.note.match(/^Student name: (.*)$/m)?.[1]?.trim() || (login.role === "Student" ? login.name : "");
    const seed = login.role === "Student" ? { name, studentEmail: login.email } : { name, parentName: login.name, parentEmail: login.email };
    return <StudentForm seed={seed} reload={reload} onClose={() => setMode("")} />;
  }
  return (
    <div className={`${card} flex flex-wrap items-center justify-between gap-3`}>
      <div className="min-w-0">
        <p className="break-words font-semibold text-[#14284b]">{login.name || login.email}</p>
        <p className="break-words text-sm text-slate-500">{[login.name && login.email, ROLE[login.role], names && `학생: ${names}`].filter(Boolean).join(" · ")}</p>
        <p className="text-sm text-slate-500">{login.lastLogin ? `마지막 로그인 ${day(login.lastLogin)}` : "아직 로그인한 적 없음"}</p>
      </div>
      <div className="flex items-center gap-2">
        <Badge on={login.active}>{login.active ? "사용 중" : login.students.length ? "중지됨" : "승인 대기"}</Badge>
        <button className={login.active ? secondary : primary} onClick={() => setMode("edit")}>{login.active ? "수정" : login.students.length ? "다시 허용" : "확인하고 승인"}</button>
      </div>
    </div>
  );
}

function RequestCard({ r, name, reload }) {
  const [v, setV] = useState({ status: r.status, note: r.note });
  const { busy, error, save } = useSave(reload);
  const changed = v.status !== r.status || v.note !== r.note;
  return (
    <div className={`${card} space-y-4`}>
      <div>
        <p className="font-semibold text-[#14284b]">{name}</p>
        <p className="text-sm text-slate-500">{[day(r.date), ROLE[r.by], r.testDate && `시험 ${r.testDate}`].filter(Boolean).join(" · ")}</p>
      </div>
      <p className="whitespace-pre-wrap text-[15px] leading-7 text-slate-700">{r.text}</p>
      <Files list={r.files} />
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <Select label="상태" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })} options={REQ} />
        <Field label="선생님 메모 (학생·부모님에게 보임)" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
      </div>
      <Err text={error} />
      <button className={primary} disabled={busy || !changed} onClick={() => save({ action: "request", id: r.id, ...v }, "요청을 저장했습니다.")}>{busy ? "저장 중…" : "저장"}</button>
    </div>
  );
}

function SessionCard({ s, name, reload }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(s);
  const { busy, error, save } = useSave(reload, () => setOpen(false));
  const set = (k) => (e) => setV((o) => ({ ...o, [k]: e.target.value }));
  return (
    <div className={`${card} space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-[#14284b]">{s.title}</p>
          <p className="text-sm text-slate-500">{name} · {day(s.date)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge on={s.show}>{s.show ? "포털에 공개" : "비공개"}</Badge>
          <button className={secondary} onClick={() => { setV(s); setOpen(!open); }}>{open ? "닫기" : "보기·수정"}</button>
        </div>
      </div>
      {open && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save({ action: "session", ...v }, "수업 기록을 저장했습니다."); }}>
          <Text title="내가 준비할 것 (나만 보임)">{s.mine}</Text>
          <Field area label="배운 내용" value={v.topics} onChange={set("topics")} />
          <Field area label="보완할 점" value={v.struggles} onChange={set("struggles")} />
          <Field area label="다음 수업까지 할 일" value={v.homework} onChange={set("homework")} />
          <Field label="다음 수업" value={v.next} onChange={set("next")} />
          <Field area label="부모님 리포트" rows={12} value={v.report} onChange={set("report")} />
          <Check label="학생·부모님 포털에 공개" checked={v.show} onChange={(x) => setV((o) => ({ ...o, show: x }))} />
          <Err text={error} />
          <div className="flex items-center gap-4"><button className={primary} disabled={busy}>{busy ? "저장 중…" : "저장"}</button><Out href={s.zoom}>Zoom 요약 열기</Out></div>
        </form>
      )}
    </div>
  );
}

function InquiryCard({ q, reload }) {
  const [open, setOpen] = useState(false);
  const { busy, error, save } = useSave(reload);
  return (
    <div className={`${card} space-y-4`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-semibold text-[#14284b]">{q.name}</p>
          <p className="text-sm text-slate-500">{[day(q.date), q.grade, q.course, q.school].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex items-end gap-2">
          <select aria-label={`${q.name} 문의 상태`} className="rounded-full border border-black/15 bg-white px-3 py-2 text-sm" value={q.status} disabled={busy} onChange={(e) => save({ action: "inquiry", id: q.id, status: e.target.value }, "문의 상태를 바꿨습니다.")}>
            {Object.entries(INQ).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
          <button className={secondary} onClick={() => setOpen(!open)}>{open ? "닫기" : "자세히"}</button>
        </div>
      </div>
      <Err text={error} />
      {open && (
        <div className="space-y-4 border-t border-black/5 pt-4">
          <Text title="부모님">{[q.parentName, q.parentPhone, q.parentEmail, q.contact && `선호 연락: ${q.contact}`].filter(Boolean).join("\n")}</Text>
          <Text title="목표">{q.goal}</Text>
          <Text title="학교 선생님">{q.teacher}</Text>
          <Text title="다음 시험">{[q.testDate, q.topics].filter(Boolean).join("\n")}</Text>
          <Text title="자주 하는 실수">{q.mistakes}</Text>
          <Text title="가능한 시간">{[q.days, q.times, q.timezone].filter(Boolean).join("\n")}</Text>
          <Text title="부모님 메모">{q.notes}</Text>
          <Files list={q.files} />
          <Text title="AI 분석 초안">{q.analysis}</Text>
          <Out href={q.draft}>부모님께 보낼 Gmail 초안 열기</Out>
        </div>
      )}
    </div>
  );
}

function Students({ d, reload }) {
  const [edit, setEdit] = useState("");
  const close = () => setEdit("");
  return (
    <div className="space-y-4">
      {edit === "new" ? <StudentForm reload={reload} onClose={close} /> : <button className={primary} onClick={() => setEdit("new")}>새 학생 등록</button>}
      {d.students.map((s) => edit === s.id ? <StudentForm key={s.id} student={s} reload={reload} onClose={close} /> : (
        <div key={s.id} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
          <div className="min-w-0">
            <p className="font-semibold text-[#14284b]">{s.name}</p>
            <p className="text-sm text-slate-500">{[s.grade, s.course, s.school].filter(Boolean).join(" · ")}</p>
            <p className="break-words text-sm text-slate-500">{[s.parentName, s.parentPhone, s.parentEmail].filter(Boolean).join(" · ") || "부모님 연락처 없음"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2"><Badge on={s.autoReport}>{s.autoReport ? "리포트 자동 발송" : "자동 발송 꺼짐"}</Badge><Badge on={s.active}>{s.active ? "수업 중" : "종료"}</Badge><button className={secondary} onClick={() => setEdit(s.id)}>수정</button></div>
        </div>
      ))}
    </div>
  );
}

function Logins({ d, reload }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-4">
      {adding ? <LoginForm students={d.students} reload={reload} onClose={() => setAdding(false)} /> : <button className={primary} onClick={() => setAdding(true)}>로그인 추가</button>}
      {[...d.logins].sort((a, b) => Number(b.admin) - Number(a.admin)).map((l) => <LoginRow key={l.id} login={l} students={d.students} reload={reload} />)}
    </div>
  );
}

export default function Admin() {
  const [view, setView] = useState({ kind: "loading" }); // loading | signedOut | ready | error
  const [tab, setTab] = useState("todo");
  const [notice, setNotice] = useState("");

  const load = useCallback(async (done = "") => {
    try {
      const res = await fetch("/api/admin", { cache: "no-store", credentials: "same-origin" });
      if (res.status === 401) return setView({ kind: "signedOut" });
      if (!res.ok) throw new Error();
      setView({ kind: "ready", d: await res.json() });
      setNotice(done);
    } catch {
      // After a successful save keep the page; only a first load shows the error screen.
      setView((v) => (v.kind === "ready" ? v : { kind: "error" }));
      if (done) setNotice(`${done} 화면을 새로고침해 주세요.`);
    }
  }, []);
  const signedIn = useCallback(() => load(), [load]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
  }, [load]);

  async function signOut() {
    try {
      await post({ action: "logout" });
      setView({ kind: "signedOut" });
    } catch (e) {
      setNotice(e.message);
    }
  }

  const d = view.d;
  const name = (id, fallback = "학생 연결 안 됨") => d.students.find((s) => s.id === id)?.name || fallback;
  const pending = d ? d.logins.filter((l) => !l.admin && !l.active && !l.students.length) : [];
  const newReq = d ? d.requests.filter((r) => r.status === "New") : [];
  const newInq = d ? d.inquiries.filter((q) => q.status === "New") : [];
  const hidden = d ? d.sessions.filter((s) => !s.show) : [];
  const count = { todo: pending.length + newReq.length + newInq.length + hidden.length };

  const groups = d && [
    ["가입 승인", pending.map((l) => <LoginRow key={l.id} login={l} students={d.students} reload={load} />)],
    ["새 학생 요청", newReq.map((r) => <RequestCard key={r.id} r={r} name={name(r.student)} reload={load} />)],
    ["새 문의", newInq.map((q) => <InquiryCard key={q.id} q={q} reload={load} />)],
    ["아직 공개하지 않은 수업 기록", hidden.map((s) => <SessionCard key={s.id} s={s} name={name(s.student, s.studentName)} reload={load} />)],
  ].filter(([, items]) => items.length);

  return (
    <div lang="ko" className="min-h-screen bg-[#f7f6f2] text-[#14181f]" style={{ fontFamily: "Inter, 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif", wordBreak: "keep-all" }}>
      <header className="border-b border-black/5">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <a href="/" className="text-xl text-[#14284b]" style={head}>IMT Academy</a>
          {d && <button className="text-sm font-medium text-slate-500 hover:text-[#14284b]" onClick={signOut}>로그아웃</button>}
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6">
        {view.kind === "loading" && <p className="text-slate-500">불러오는 중…</p>}
        {view.kind === "error" && <div className={card}><p className="text-slate-600">불러오지 못했습니다.</p><button className={`${primary} mt-4`} onClick={() => load()}>다시 시도</button></div>}
        {view.kind === "signedOut" && (
          <section className="mx-auto max-w-lg rounded-3xl bg-white p-8 shadow-sm">
            <h1 className="text-2xl text-[#14284b]" style={head}>관리자 로그인</h1>
            <p className="mt-3 leading-7 text-slate-600">선생님 구글 계정으로 로그인하세요.</p>
            <div className="mt-6"><GoogleButton endpoint="/api/admin" c={G} lang="ko" onDone={signedIn} /></div>
            <a href="/portal/" className="mt-6 inline-block text-sm text-slate-500 hover:underline">학생·부모님 로그인으로 가기</a>
          </section>
        )}
        {d && (
          <>
            <h1 className="text-3xl text-[#14284b]" style={head}>관리자</h1>
            <nav className="mt-5 flex flex-wrap gap-2">
              {TABS.map(([k, t]) => (
                <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => { setTab(k); setNotice(""); }}
                  className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === k ? "bg-[#14284b] text-white" : "bg-white text-slate-600 hover:text-[#14284b]"}`}>
                  {t}{count[k] ? ` ${count[k]}` : ""}
                </button>
              ))}
            </nav>
            <p role="status" className={notice ? "mt-5 rounded-xl bg-[#e7edf7] px-4 py-3 text-sm font-medium text-[#14284b]" : "sr-only"}>{notice}</p>
            <div className="mt-6 space-y-4">
              {tab === "todo" && (groups.length ? groups.map(([t, items]) => (
                <section key={t} className="pb-4"><h2 className="mb-3 text-lg text-[#14284b]" style={head}>{t} {items.length}</h2><div className="space-y-4">{items}</div></section>
              )) : <Empty>지금 처리할 일이 없습니다.</Empty>)}
              {tab === "students" && <Students d={d} reload={load} />}
              {tab === "logins" && <Logins d={d} reload={load} />}
              {tab === "requests" && (d.requests.length ? d.requests.map((r) => <RequestCard key={r.id} r={r} name={name(r.student)} reload={load} />) : <Empty>아직 학생이 보낸 요청이 없습니다.</Empty>)}
              {tab === "sessions" && (d.sessions.length ? d.sessions.map((s) => <SessionCard key={s.id} s={s} name={name(s.student, s.studentName)} reload={load} />) : <Empty>아직 수업 기록이 없습니다.</Empty>)}
              {tab === "inquiries" && (d.inquiries.length ? d.inquiries.map((q) => <InquiryCard key={q.id} q={q} reload={load} />) : <Empty>아직 들어온 문의가 없습니다.</Empty>)}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
