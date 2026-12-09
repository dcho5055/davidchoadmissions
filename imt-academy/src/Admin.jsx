import { useCallback, useEffect, useState } from "react";
import GoogleButton from "./GoogleButton.jsx";
import { duration } from "./duration.js";
import { LatestTable, TrendChart } from "./Grades.jsx";
import { Field, Select, Check, Err, Buttons, Empty, Text, Out, Files, Fact, Tag, Section } from "./parts.jsx";
import { head, primary, secondary, panel, row, Lang, useT, LANG_KEY, savedLang, GOOGLE, ERR, ROLE, REQ, INQ, TABS, useDay, post, useSave } from "./ui.js";

// ---------- students ----------
const studentLogins = (d, id) => d.logins.filter((l) => l.role === "Student" && l.active && l.students.includes(id));

// Opens a ready-written email in David's Gmail; he presses Send.
function guideMail(s, emails) {
  const body = `Hi ${s.name.split(/\s+/)[0]},

Before each lesson, please upload what you're working on in school to our website. I'll go through it, find the parts that need work, and prepare your lesson around them.

How to upload:
1. Go to https://www.imtacademy.net/portal/ and choose "Continue with Google". Sign in with this email address (${emails[0]}).
2. Write what your class is covering and anything that confuses you. Add your test date if you have one.
3. Attach photos or PDFs and press Send.

Please upload your notes and the answers together. Answers can be the answer key, your teacher's completed notes, or your own work. Graded tests and quizzes help a lot too.

The day before our lesson is best, so I have time to prepare.

Full guide: https://www.imtacademy.net/guide/

If anything doesn't work, just reply to this email.

David Cho
IMT Academy`;
  const q = new URLSearchParams({ authuser: "dcho5055@gmail.com", view: "cm", fs: "1", to: emails.join(","), su: "Before each lesson: please upload your class notes", body });
  return `https://mail.google.com/mail/?${q}`;
}

function StudentForm({ d, student, seed, reload, onClose }) {
  const t = useT();
  const s = student || seed || {};
  const [v, setV] = useState({
    name: s.name || "", grade: s.grade || "", school: s.school || "", course: s.course || "", parentName: s.parentName || "", parentEmail: s.parentEmail || "",
    parentPhone: s.parentPhone || "", studentEmail: s.studentEmail || "", keyword: s.keyword || "", lang: s.lang || "Korean", active: student ? student.active : true,
    packageHours: s.packageHours || "", packageStart: s.packageStart || "",
    grantParent: !student, autoReport: student ? student.autoReport : true,
    target: s.target || "", gradeAlertParent: student ? student.gradeAlertParent : true, gradeTracking: student ? student.gradeTracking : false,
  });
  const { busy, error, save } = useSave(reload, onClose);
  const registered = student ? studentLogins(d, student.id) : [];
  const parentAllowed = student && d.logins.some((l) => l.active && l.students.includes(student.id) && l.email.toLowerCase() === v.parentEmail.trim().toLowerCase());
  const set = (k) => (e) => setV((o) => ({ ...o, [k]: e.target.value }));
  const flag = (k) => (x) => setV((o) => ({ ...o, [k]: x }));
  return (
    <form className={`${row} space-y-5`} onSubmit={(e) => { e.preventDefault(); save({ action: "student", id: student?.id, ...v }, student ? t("학생 정보를 저장했습니다.", "Student saved.") : t("학생을 등록했습니다.", "Student added.")); }}>
      <h3 className="text-lg text-[#14284b]" style={head}>{student ? student.name : t("새 학생 등록", "New student")}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("학생 이름", "Student name")} value={v.name} onChange={set("name")} required />
        <Field label={t("과목", "Course")} value={v.course} onChange={set("course")} placeholder="Geometry" />
        <Field label={t("학년", "Grade")} value={v.grade} onChange={set("grade")} />
        <Field label={t("학교", "School")} value={v.school} onChange={set("school")} />
        <Field label={t("부모님 이름", "Parent name")} value={v.parentName} onChange={set("parentName")} />
        <Field label={t("부모님 전화", "Parent phone")} type="tel" value={v.parentPhone} onChange={set("parentPhone")} />
        <Field label={t("부모님 이메일", "Parent email")} type="email" value={v.parentEmail} onChange={set("parentEmail")} />
        {registered.length ? (
          <div className="text-sm">
            <p className="font-semibold text-[#14284b]">{t("학생 이메일", "Student email")}</p>
            {registered.map((l) => <p key={l.id} className="mt-2.5 break-words text-base">{l.email}</p>)}
            <p className="mt-1 text-xs text-slate-500">{t("포털 로그인이 허용되어 있습니다. ‘로그인’에서 바꿀 수 있습니다.", "Can sign in to the portal. Change it under Logins.")}</p>
          </div>
        ) : (
          <Field label={t("학생 이메일 (구글)", "Student email (Google)")} type="email" value={v.studentEmail} onChange={set("studentEmail")}
            hint={t("적으면 학생이 포털에 로그인해 학교 자료를 올릴 수 있습니다.", "Lets the student sign in and upload class materials.")} />
        )}
        <Field label={t("캘린더 키워드", "Calendar keyword")} value={v.keyword} onChange={set("keyword")}
          hint={t("캘린더 수업 제목에 들어가는 이름. 새 학생은 비워 두면 이름 첫 단어를 씁니다.", "The name used in calendar lesson titles. If left empty, a new student's first name is used.")} />
        <Select label={t("리포트·포털 언어", "Report and portal language")} value={v.lang} onChange={set("lang")} options={{ Korean: ["한국어", "Korean"], English: ["영어", "English"] }} />
        <Field label={t("패키지 구매 시간 (총)", "Package hours bought (total)")} type="number" min="0" step="0.5" value={v.packageHours} onChange={set("packageHours")}
          hint={t("단건 결제면 비워 두세요. 20시간을 또 사면 40으로 바꾸세요.", "Leave empty if they pay per lesson. If they buy 20 more, change it to 40.")} />
        <Field label={t("패키지 시작일 (미국 날짜)", "Package start (US date)")} type="date" value={v.packageStart} onChange={set("packageStart")}
          hint={t("이 날짜부터 한 수업 시간을 뺍니다.", "Lessons from this date use package time.")} />
        <Select label={t("학교 성적 목표 등급", "School grade target")} value={v.target} onChange={set("target")}
          options={{ "": ["자동 (첫 성적으로 정함)", "Automatic (from first grades)"], A: ["A — B가 하나라도 나오면 알림", "A — alert on any B"], B: ["B — C로 떨어지면 알림", "B — alert on a C"], C: ["C — D로 떨어지면 알림", "C — alert on a D"] }} />
      </div>
      <div className="space-y-2.5">
        {parentAllowed && <p className="text-sm text-slate-600">{t("이 부모님 이메일은 포털 로그인이 허용되어 있습니다.", "This parent email can already sign in to the portal.")}</p>}
        {v.parentEmail && !parentAllowed && <Check label={t("이 부모님 이메일로 포털 로그인 허용", "Let this parent email sign in to the portal")} checked={v.grantParent} onChange={flag("grantParent")} />}
        <Check label={t("수업 후 부모님께 리포트 자동 발송 (검토 없이 바로 나갑니다)", "Email the lesson report to the parents automatically (sent without your review)")} checked={v.autoReport} onChange={flag("autoReport")} />
        {v.autoReport && !v.parentEmail && <p className="pl-6.5 text-sm text-[#b5651d]">{t("부모님 이메일을 넣어야 리포트가 발송됩니다.", "Add a parent email so the report can be sent.")}</p>}
        <Check label={t("성적 관리 서비스 (켜면 포털에 학교 성적 업로드·추이·알림이 나타납니다)", "Grade tracking service (shows school grade upload, trend and alerts in the portal)")} checked={v.gradeTracking} onChange={flag("gradeTracking")} />
        {v.gradeTracking && <Check label={t("성적이 목표 아래로 떨어지면 부모님께도 알림 메일 (선생님께는 항상 갑니다)", "Also email the parents when a grade falls below the target (you always get it)")} checked={v.gradeAlertParent} onChange={flag("gradeAlertParent")} />}
        <Check label={t("현재 학생 (끄면 포털에서 이 학생이 보이지 않습니다)", "Current student (turn off to hide this student in the portal)")} checked={v.active} onChange={flag("active")} />
      </div>
      <Err code={error} />
      <Buttons busy={busy} submit={student ? t("저장", "Save") : t("학생 등록", "Add student")} onClose={onClose} />
    </form>
  );
}

// Package balance, plus a way to charge a missed lesson.
function Hours({ s, reload }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ day: "", minutes: 60 });
  const { busy, error, save } = useSave(reload, () => setOpen(false));
  return (
    <div className="mt-4 rounded-xl bg-[#f7f6f2] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-700">
          <b className="text-[#14284b]">{t(`패키지 ${duration(s.hours.left, true)} 남음`, `Package: ${duration(s.hours.left)} left`)}</b>{" "}
          <span className="ml-1">{t(`총 ${duration(s.hours.total, true)} 중 ${duration(s.hours.used, true)} 사용`, `${duration(s.hours.used)} of ${duration(s.hours.total)} used`)}</span>
          {s.hours.left <= 2 && <span className="ml-2 font-semibold text-[#b5651d]">{t("곧 끝납니다. 연장을 안내하세요.", "Almost used up. Offer a renewal.")}</span>}
        </p>
        {!open && <button type="button" className={secondary} onClick={() => setOpen(true)}>{t("결석·당일 취소 차감", "Charge a missed lesson")}</button>}
      </div>
      {open && (
        <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); save({ action: "missed", student: s.id, ...v }, t("시간을 차감했습니다.", "Time charged.")); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("수업 날짜 (미국 날짜)", "Lesson date (US date)")} type="date" required value={v.day} onChange={(e) => setV({ ...v, day: e.target.value })} />
            <Field label={t("차감할 시간 (분)", "Minutes to charge")} type="number" min="5" step="5" required value={v.minutes} onChange={(e) => setV({ ...v, minutes: e.target.value })} />
          </div>
          <p className="text-sm text-slate-600">{t("부모님 포털의 수업 기록에도 나옵니다.", "This also appears in the parent's lesson history.")}</p>
          <Err code={error} />
          <Buttons busy={busy} submit={t("차감", "Charge")} onClose={() => setOpen(false)} />
        </form>
      )}
    </div>
  );
}

// Latest school grades, trend, and AI summaries of course detail pages the student uploaded.
function SchoolGrades({ s }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const g = s.grades;
  if (!g?.latest && !g?.details.length) return null;
  const lang = t("ko", "en");
  return (
    <div className="mt-4 rounded-xl bg-[#f7f6f2] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-700">
          <b className="text-[#14284b]">{t("학교 성적", "School grades")}</b>
          <span className="ml-2">{t(`목표 ${s.target || "자동"}`, `Target ${s.target || "auto"}`)}</span>
          {g.detailWanted.length > 0 && <span className="ml-2 font-semibold text-[#b5351d]">{t(`목표 아래: ${g.detailWanted.join(", ")} — 상세 화면 기다리는 중`, `Below target: ${g.detailWanted.join(", ")} — waiting for the detail page`)}</span>}
        </p>
        <button type="button" className={secondary} onClick={() => setOpen(!open)}>{open ? t("접기", "Hide") : t("보기", "Show")}</button>
      </div>
      {open && (
        <div className="mt-4 space-y-5">
          {g.latest && <LatestTable rows={g.latest.rows} target={s.target} />}
          {g.series.some((x) => x.points.length > 1) && <TrendChart series={g.series} lang={lang} highlight={s.course} />}
          {g.details.map((x) => (
            <div key={x.id} className="rounded-lg bg-white p-3">
              <p className="text-sm font-semibold text-[#14284b]">{x.course} · {String(x.date).slice(0, 10)}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{x.note}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StudentRow({ d, s, reload, onEdit }) {
  const t = useT();
  const emails = studentLogins(d, s.id).map((l) => l.email);
  return (
    <div className={row}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="min-w-0 break-words text-lg text-[#14284b]" style={head}>{s.name}</h3>
        <button className={secondary} aria-label={`${s.name} ${t("수정", "edit")}`} onClick={onEdit}>{t("수정", "Edit")}</button>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.3fr_1.5fr_8rem_8rem]">
        <Fact label={t("과목", "Course")}>{s.course}</Fact>
        <Fact label={t("학교·학년", "School and grade")}>{[s.school, s.grade].filter(Boolean).join(", ")}</Fact>
        <Fact label={t("부모님", "Parent")}>{[s.parentName, s.parentEmail, s.parentPhone].filter(Boolean).map((x) => <span key={x} className="block">{x}</span>)}</Fact>
        <Fact label={t("리포트 자동 발송", "Automatic report")}>{s.autoReport ? t("켜짐", "On") : t("꺼짐", "Off")}</Fact>
        <Fact label={t("성적 관리 서비스", "Grade tracking")}>{s.gradeTracking ? t("켜짐", "On") : t("꺼짐", "Off")}</Fact>
      </dl>
      {s.hours && <Hours s={s} reload={reload} />}
      <SchoolGrades s={s} />
      {s.active && (
        <p className="mt-3 text-sm text-slate-600">
          {emails.length ? (
            <>{t("학생 이메일", "Student email")} <span className="break-words">{emails.join(", ")}</span>{" "}<span className="ml-2 inline-block"><Out href={guideMail(s, emails)}>{t("자료 올리기 안내 메일 쓰기", "Write the upload instructions email")}</Out></span></>
          ) : t("학생 이메일이 없습니다. ‘수정’에서 넣으면 자료 올리기 안내를 보낼 수 있습니다.", "No student email. Add one under Edit to send the upload instructions.")}
        </p>
      )}
    </div>
  );
}

function Students({ d, reload }) {
  const t = useT();
  const [edit, setEdit] = useState("");
  const close = () => setEdit("");
  // Families from the intake form stay under "inquiry" until a lesson is recorded or the inquiry is marked enrolled.
  const waiting = (s) => s.inquiry && d.inquiries.some((q) => q.id === s.inquiry && q.status !== "Enrolled") && !d.sessions.some((x) => x.student === s.id);
  const groups = [
    [t("수업 중", "Current students"), "", d.students.filter((s) => s.active && !waiting(s))],
    [t("상담 중", "Not enrolled yet"), t("신청서를 냈지만 아직 등록하지 않은 학생입니다. ‘문의’에서 등록으로 바꾸면 위로 옮겨집니다.", "They sent the request form but haven't enrolled. Set the inquiry to Enrolled to move them up."), d.students.filter((s) => s.active && waiting(s))],
    [t("종료", "Past students"), "", d.students.filter((s) => !s.active)],
  ].filter(([, , list]) => list.length);
  return (
    <div className="space-y-8">
      {edit === "new" ? <div className={panel}><StudentForm d={d} reload={reload} onClose={close} /></div> : <button className={primary} onClick={() => setEdit("new")}>{t("새 학생 등록", "Add student")}</button>}
      {groups.map(([title, note, list]) => (
        <Section key={title} title={title} note={note}>
          {list.map((s) => (edit === s.id ? <StudentForm key={s.id} d={d} student={s} reload={reload} onClose={close} /> : <StudentRow key={s.id} d={d} s={s} reload={reload} onEdit={() => setEdit(s.id)} />))}
        </Section>
      ))}
    </div>
  );
}

// ---------- logins ----------
function LoginForm({ login, students, reload, onClose, onNewStudent }) {
  const t = useT();
  const approving = login && !login.active;
  const [v, setV] = useState({ email: "", name: login?.name || "", role: login?.role || "Parent", students: login?.students || [], active: true });
  const { busy, error, save } = useSave(reload, onClose);
  const toggle = (id) => setV((o) => ({ ...o, students: o.students.includes(id) ? o.students.filter((x) => x !== id) : [...o.students, id] }));
  return (
    <form className={`${row} space-y-5`} onSubmit={(e) => { e.preventDefault(); save({ action: "login", id: login?.id, ...v }, approving ? t("승인했습니다.", "Approved.") : t("로그인 정보를 저장했습니다.", "Login saved.")); }}>
      <h3 className="break-words text-lg text-[#14284b]" style={head}>{login ? login.email : t("로그인 추가", "Add login")}</h3>
      {login?.note && <Text title={t("가입할 때 쓴 내용", "Sign-up note")}>{login.note}</Text>}
      <div className="grid gap-4 sm:grid-cols-2">
        {!login && <Field label={t("구글 이메일", "Google email")} type="email" required value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />}
        <Field label={t("이름", "Name")} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        <Select label={t("구분", "Who is this?")} value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })} options={ROLE} />
      </div>
      <fieldset>
        <legend className="text-sm font-semibold text-[#14284b]">{t("누구의 기록을 보나요?", "Whose records can they see?")}</legend>
        <p className="mt-1 text-sm text-slate-500">{v.role === "Tutor" ? t("담당할 학생만 선택하세요. 튜터는 그 학생의 자료와 수업 기록을 보고, 새 기록을 쓸 수 있습니다. 부모님 연락처와 패키지 시간은 보이지 않습니다.", "Select only the students this tutor teaches. They can see those students' materials and lessons and add lesson records, but not parent contacts or package time.") : t("본인 또는 자녀만 선택하세요. 선택한 학생의 수업 기록이 모두 보입니다.", "Select only themselves or their own child. They will see all of that student's lesson records.")}</p>
        <div className="mt-3 space-y-2">{students.map((s) => <Check key={s.id} label={s.name} checked={v.students.includes(s.id)} onChange={() => toggle(s.id)} />)}</div>
        {approving && <button type="button" className="mt-3 text-sm font-semibold text-[#b5651d] hover:underline" onClick={onNewStudent}>{t("목록에 없으면 새 학생으로 등록", "Not listed? Add as a new student")}</button>}
      </fieldset>
      <Err code={error} />
      <Buttons busy={busy} submit={approving ? t("승인", "Approve") : t("저장", "Save")} onClose={onClose}>
        {login?.active && <button type="button" className={`${secondary} py-2.5`} disabled={busy} onClick={() => save({ action: "login", id: login.id, ...v, active: false }, t("로그인을 중지했습니다.", "Login stopped."))}>{t("로그인 중지", "Stop login")}</button>}
      </Buttons>
    </form>
  );
}

function LoginRow({ login, students, reload }) {
  const t = useT();
  const day = useDay();
  const [mode, setMode] = useState("");
  if (mode === "edit") return <LoginForm login={login} students={students} reload={reload} onClose={() => setMode("")} onNewStudent={() => setMode("new")} />;
  if (mode === "new") {
    const name = login.note.match(/^Student name: (.*)$/m)?.[1]?.trim() || (login.role === "Student" ? login.name : "");
    const seed = login.role === "Student" ? { name, studentEmail: login.email } : { name, parentName: login.name, parentEmail: login.email };
    return <StudentForm seed={seed} reload={reload} onClose={() => setMode("")} />;
  }
  const waiting = !login.active && !login.students.length;
  return (
    <div className={`${row} flex items-center justify-between gap-4`}>
      <div className={`grid min-w-0 flex-1 gap-x-6 gap-y-0.5 sm:items-center ${login.admin ? "" : "sm:grid-cols-[5rem_1fr_11rem]"}`}>
        {!login.admin && <p className="text-sm text-slate-500">{ROLE[login.role] ? t(...ROLE[login.role]) : t("미정", "Not set")}</p>}
        <div className="min-w-0">
          {login.name && <p className="break-words font-semibold text-[#14284b]">{login.name}</p>}
          <p className={`break-words ${login.name ? "text-sm text-slate-600" : "font-semibold text-[#14284b]"}`}>{login.email}</p>
        </div>
        {!login.admin && <p className="text-sm text-slate-500">{login.lastLogin ? t(`최근 로그인 ${day(login.lastLogin)}`, `Last login ${day(login.lastLogin)}`) : t("로그인 기록 없음", "Never signed in")}</p>}
      </div>
      {!login.admin && (
        <div className="flex shrink-0 items-center gap-2">
          {!login.active && !waiting && <Tag>{t("중지됨", "Stopped")}</Tag>}
          <button className={waiting ? primary : secondary} aria-label={`${login.email} ${waiting ? t("승인", "approve") : t("수정", "edit")}`} onClick={() => setMode("edit")}>
            {waiting ? t("확인하고 승인", "Review") : login.active ? t("수정", "Edit") : t("다시 허용", "Allow again")}
          </button>
        </div>
      )}
    </div>
  );
}

function Logins({ d, reload }) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const people = d.logins.filter((l) => !l.admin);
  const known = new Set(d.students.map((s) => s.id));
  const order = (a, b) => ["Parent", "Student", "Tutor"].indexOf(a.role) - ["Parent", "Student", "Tutor"].indexOf(b.role);
  const groups = [
    [t("승인 대기", "Waiting for approval"), people.filter((l) => !l.students.some((id) => known.has(id)))],
    ...d.students.map((s) => [s.name, people.filter((l) => l.students.includes(s.id)).sort(order), s.id]),
    [t("관리자", "Admin"), d.logins.filter((l) => l.admin)],
  ].filter(([, list]) => list.length);
  return (
    <div className="space-y-8">
      {adding ? <div className={panel}><LoginForm students={d.students} reload={reload} onClose={() => setAdding(false)} /></div> : <button className={primary} onClick={() => setAdding(true)}>{t("로그인 추가", "Add login")}</button>}
      {groups.map(([title, list, id]) => (
        <Section key={id || title} title={title}>{list.map((l) => <LoginRow key={l.id} login={l} students={d.students} reload={reload} />)}</Section>
      ))}
    </div>
  );
}

// ---------- requests, lessons, inquiries ----------
function RequestRow({ r, name, reload }) {
  const t = useT();
  const day = useDay();
  const [v, setV] = useState({ status: r.status, note: r.note });
  const { busy, error, save } = useSave(reload);
  const changed = v.status !== r.status || v.note !== r.note;
  return (
    <div className={`${row} space-y-4`}>
      <div>
        <p className="font-semibold text-[#14284b]">{name}</p>
        <p className="text-sm text-slate-500">
          {[day(r.date), r.by === "Parent" && t("부모님이 보냄", "Sent by parent"), r.by === "Student" && t("학생이 보냄", "Sent by student"), r.testDate && t(`시험 ${r.testDate}`, `Test ${r.testDate}`)].filter(Boolean).join(", ")}
        </p>
      </div>
      <p className="whitespace-pre-wrap break-words text-[15px] leading-7 text-slate-700">{r.text}</p>
      <Files list={r.files} />
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <Select label={t("상태", "Status")} value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })} options={REQ} />
        <Field label={t("선생님 메모 (학생·부모님에게 보임)", "Your note (visible to student and parents)")} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
      </div>
      <Err code={error} />
      <button className={primary} disabled={busy || !changed} onClick={() => save({ action: "request", id: r.id, ...v }, t("요청을 저장했습니다.", "Request saved."))}>{busy ? t("저장 중…", "Saving…") : t("저장", "Save")}</button>
    </div>
  );
}

function SessionRow({ s, name, reload }) {
  const t = useT();
  const day = useDay();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(s);
  const { busy, error, save } = useSave(reload, () => setOpen(false));
  const set = (k) => (e) => setV((o) => ({ ...o, [k]: e.target.value }));
  return (
    <div className={`${row} space-y-4`}>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="break-words font-semibold text-[#14284b]">{s.title}</p>
          <p className="text-sm text-slate-500">{[name, day(s.date), s.minutes && t(duration(s.minutes / 60, true), duration(s.minutes / 60)), s.sent && t("리포트 메일 보냄", "Report emailed")].filter(Boolean).join(", ")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {!s.show && <Tag>{t("비공개", "Hidden")}</Tag>}
          <button className={secondary} aria-expanded={open} onClick={() => { setV(s); setOpen(!open); }}>{open ? t("닫기", "Close") : t("보기·수정", "Open")}</button>
        </div>
      </div>
      {open && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save({ action: "session", ...v }, t("수업 기록을 저장했습니다.", "Lesson saved.")); }}>
          <Text title={t("내가 준비할 것 (나만 보임)", "My next steps (only you see this)")}>{s.mine}</Text>
          <Field area label={t("배운 내용", "Topics covered")} value={v.topics} onChange={set("topics")} />
          <Field area label={t("보완할 점", "To work on")} value={v.struggles} onChange={set("struggles")} />
          <Field area label={t("다음 수업까지 할 일", "Before the next lesson")} value={v.homework} onChange={set("homework")} />
          <Field label={t("수업 시간 (분)", "Lesson time (minutes)")} type="number" min="0" step="5" value={v.minutes} onChange={set("minutes")} hint={t("패키지 학생은 이 시간이 차감됩니다.", "Package students are charged this time.")} />
          <Field label={t("다음 수업", "Next lesson")} value={v.next} onChange={set("next")} />
          <Field area label={t("부모님 리포트", "Parent report")} rows={12} value={v.report} onChange={set("report")} />
          <Check label={t("학생·부모님 포털에 공개", "Show in the student and parent portal")} checked={v.show} onChange={(x) => setV((o) => ({ ...o, show: x }))} />
          <Err code={error} />
          <Buttons busy={busy} submit={t("저장", "Save")}><Out href={s.zoom}>{t("Zoom 요약 열기", "Open Zoom summary")}</Out></Buttons>
        </form>
      )}
    </div>
  );
}

// Writes the next email to this family from where things stand now. Saves a Gmail draft; never sends.
function MailWriter({ q, reload }) {
  const t = useT();
  const [note, setNote] = useState("");
  const [lang, setLang] = useState(q.lang);
  const [mail, setMail] = useState(null);
  const [state, setState] = useState(""); // "" | writing | saving | waiting
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  // The Gmail script picks up the saved email within about a minute and writes back the draft link.
  useEffect(() => {
    if (state !== "waiting" || q.draft) return;
    let n = 0;
    const timer = setInterval(() => (++n > 12 ? clearInterval(timer) : reload()), 10_000);
    return () => clearInterval(timer);
  }, [state, q.draft, reload]);
  async function run(kind, body) {
    setState(kind);
    setError("");
    setCopied(false);
    try {
      const d = await post({ id: q.id, ...body }, "/api/admin/email");
      if (kind === "writing") setMail({ subject: d.subject, body: d.body });
      else await reload();
      setState(kind === "writing" ? "" : "waiting");
    } catch (e) {
      setError(e.message);
      setState("");
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(mail.body);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  const busy = state === "writing" || state === "saving";
  const write = () => run("writing", { action: "write", note, lang });
  return (
    <div className="space-y-4 rounded-2xl bg-[#f7f6f2] p-4 sm:p-5">
      <div>
        <h3 className="text-base text-[#14284b]" style={head}>{t("지금 상황에 맞는 메일 쓰기", "Write an email for where things stand")}</h3>
        <p className="mt-1 text-sm text-slate-600">{t("문의 상태, 오늘 날짜, 지난 메일, 수업 기록을 보고 새로 씁니다. 자동으로 보내지 않습니다.", "Uses the inquiry status, today's date, earlier emails and lesson records. Nothing is sent automatically.")}</p>
      </div>
      <Field area rows={2} label={t("꼭 넣을 내용 (선택)", "Anything to include (optional)")} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("예: 목요일 저녁 7시(동부) 가능, 시험 어땠는지 물어보기", "e.g. Thursday 7 pm ET is open; ask how the test went")} />
      <div className="sm:w-48"><Select label={t("메일 언어", "Email language")} value={lang} onChange={(e) => setLang(e.target.value)} options={{ Korean: ["한국어", "Korean"], English: ["영어", "English"] }} /></div>
      {!mail && <button type="button" className={primary} disabled={busy} onClick={write}>{state === "writing" ? t("쓰는 중… (30초쯤)", "Writing… (about 30 seconds)") : t("메일 쓰기", "Write email")}</button>}
      {mail && (
        <>
          <Field label={t("제목", "Subject")} value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} />
          <Field area rows={14} label={t("내용", "Message")} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} />
          {state === "waiting" ? (
            <p role="status" className="text-sm font-medium text-[#14284b]">{q.draft ? <Out href={q.draft}>{t("Gmail 초안이 준비됐습니다. 열기", "Your Gmail draft is ready. Open it")}</Out> : t("저장했습니다. Gmail 초안을 만드는 중입니다 (1분쯤).", "Saved. Creating the Gmail draft (about a minute).")}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {q.parentEmail && <button type="button" className={primary} disabled={busy} onClick={() => run("saving", { action: "save", ...mail })}>{state === "saving" ? t("저장 중…", "Saving…") : t("Gmail 초안으로 저장", "Save as Gmail draft")}</button>}
              <button type="button" className={`${secondary} py-2.5`} onClick={copy}>{copied ? t("복사했습니다", "Copied") : t("내용 복사", "Copy message")}</button>
              <button type="button" className={`${secondary} py-2.5`} disabled={busy} onClick={write}>{state === "writing" ? t("쓰는 중…", "Writing…") : t("다시 쓰기", "Write again")}</button>
            </div>
          )}
        </>
      )}
      <Err code={error} />
    </div>
  );
}

const gmailSearch = (email) => `https://mail.google.com/mail/?authuser=dcho5055@gmail.com#search/${encodeURIComponent(`from:${email} OR to:${email}`)}`;

function InquiryRow({ q, reload }) {
  const t = useT();
  const day = useDay();
  const [open, setOpen] = useState(false);
  const { busy, error, save } = useSave(reload);
  return (
    <div className={`${row} space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words font-semibold text-[#14284b]">{q.name}</p>
          <p className="text-sm text-slate-500">{[day(q.date), q.course].filter(Boolean).join(", ")}</p>
        </div>
        <div className="flex items-center gap-2">
          <select aria-label={t(`${q.name} 문의 상태`, `${q.name} inquiry status`)} className="rounded-full border border-black/15 bg-white px-3 py-1.5 text-sm" value={q.status} disabled={busy} onChange={(e) => save({ action: "inquiry", id: q.id, status: e.target.value }, t("문의 상태를 바꿨습니다.", "Inquiry updated."))}>
            {Object.entries(INQ).map(([k, v]) => <option key={k} value={k}>{t(...v)}</option>)}
          </select>
          <button className={secondary} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t("닫기", "Close") : t("자세히", "Details")}</button>
        </div>
      </div>
      <Err code={error} />
      {open && (
        <div className="space-y-4">
          <Text title={t("부모님", "Parent")}>{[q.parentName, q.parentPhone, q.parentEmail, q.contact && t(`선호 연락: ${q.contact}`, `Prefers: ${q.contact}`)].filter(Boolean).join("\n")}</Text>
          <Text title={t("학교·학년", "School and grade")}>{[q.school, q.grade].filter(Boolean).join(", ")}</Text>
          <Text title={t("학교 선생님", "School teacher")}>{q.teacher}</Text>
          <Text title={t("목표", "Goal")}>{q.goal}</Text>
          <Text title={t("다음 시험", "Next test")}>{[q.testDate, q.topics].filter(Boolean).join("\n")}</Text>
          <Text title={t("자주 하는 실수", "Common mistakes")}>{q.mistakes}</Text>
          <Text title={t("가능한 시간", "Availability")}>{[q.days, q.times, q.timezone].filter(Boolean).join("\n")}</Text>
          <Text title={t("부모님 메모", "Parent's note")}>{q.notes}</Text>
          <Files list={q.files} />
          <Text title={t("AI 분석 초안", "AI analysis draft")}>{q.analysis}</Text>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {/* A draft link stops working once the draft is sent, so show it only while one is probably waiting. */}
            {(q.followup || q.status === "New" || q.status === "Analyzing") && <Out href={q.draft}>{t("아직 안 보낸 Gmail 초안 열기", "Open the unsent Gmail draft")}</Out>}
            {q.parentEmail && <Out href={gmailSearch(q.parentEmail)}>{t("주고받은 메일 보기", "See emails with this parent")}</Out>}
          </div>
          <MailWriter q={q} reload={reload} />
        </div>
      )}
    </div>
  );
}

// Newest first, one section per student.
function ByStudent({ d, items, empty, render }) {
  const t = useT();
  const known = new Set(d.students.map((s) => s.id));
  const groups = [...d.students.map((s) => [s.id, s.name, items.filter((x) => x.student === s.id)]), ["none", t("학생 연결 안 됨", "No student linked"), items.filter((x) => !known.has(x.student))]].filter(([, , l]) => l.length);
  if (!groups.length) return <Empty>{empty}</Empty>;
  return <div className="space-y-8">{groups.map(([id, name, list]) => <Section key={id} title={name}>{list.map(render)}</Section>)}</div>;
}

function Page({ d, tab, reload }) {
  const t = useT();
  const name = (id, fallback) => d.students.find((s) => s.id === id)?.name || fallback || t("학생 연결 안 됨", "No student linked");
  if (tab === "students") return <Students d={d} reload={reload} />;
  if (tab === "logins") return <Logins d={d} reload={reload} />;
  if (tab === "requests") return <ByStudent d={d} items={d.requests} empty={t("아직 학생이 보낸 요청이 없습니다.", "No requests from students yet.")} render={(r) => <RequestRow key={r.id} r={r} reload={reload} />} />;
  if (tab === "sessions") return <ByStudent d={d} items={d.sessions} empty={t("아직 수업 기록이 없습니다.", "No lessons yet.")} render={(s) => <SessionRow key={s.id} s={s} reload={reload} />} />;
  if (tab === "inquiries") return d.inquiries.length ? <div className={panel}>{d.inquiries.map((q) => <InquiryRow key={q.id} q={q} reload={reload} />)}</div> : <Empty>{t("아직 들어온 문의가 없습니다.", "No inquiries yet.")}</Empty>;
  const todo = todos(d);
  const groups = [
    [t("가입 승인", "Approve sign-ups"), todo.logins.map((l) => <LoginRow key={l.id} login={l} students={d.students} reload={reload} />)],
    [t("새 학생 요청", "New student requests"), todo.requests.map((r) => <RequestRow key={r.id} r={r} name={name(r.student)} reload={reload} />)],
    [t("새 문의", "New inquiries"), todo.inquiries.map((q) => <InquiryRow key={q.id} q={q} reload={reload} />)],
    [t("아직 공개하지 않은 수업 기록", "Lessons not shown in the portal"), todo.sessions.map((s) => <SessionRow key={s.id} s={s} name={name(s.student, s.studentName)} reload={reload} />)],
  ].filter(([, items]) => items.length);
  return groups.length ? <div className="space-y-8">{groups.map(([title, items]) => <Section key={title} title={title}>{items}</Section>)}</div> : <Empty>{t("지금 처리할 일이 없습니다.", "Nothing to do right now.")}</Empty>;
}

const todos = (d) => ({
  logins: d.logins.filter((l) => !l.admin && !l.active && !l.students.length),
  requests: d.requests.filter((r) => r.status === "New"),
  inquiries: d.inquiries.filter((q) => q.status === "New"),
  sessions: d.sessions.filter((s) => !s.show),
});

export default function Admin() {
  const [lang, setLang] = useState(savedLang);
  const [view, setView] = useState({ kind: "loading" }); // loading | signedOut | ready | error
  const [tab, setTab] = useState("todo");
  const [notice, setNotice] = useState("");
  const t = (ko, en) => (lang === "ko" ? ko : en);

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
      if (done) setNotice(`${done} ⟳`);
    }
  }, []);
  const signedIn = useCallback(() => load(), [load]);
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
    try {
      await post({ action: "logout" });
      setView({ kind: "signedOut" });
    } catch (e) {
      setNotice(t(...(ERR[e.message] || ERR.failed)));
    }
  }

  const d = view.d;
  const open = d ? Object.values(todos(d)).reduce((n, l) => n + l.length, 0) : 0;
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
          {view.kind === "signedOut" && (
            <section className="mx-auto max-w-lg rounded-3xl bg-white p-8 shadow-sm">
              <h1 className="text-2xl text-[#14284b]" style={head}>{t("관리자 로그인", "Admin sign in")}</h1>
              <p className="mt-3 leading-7 text-slate-600">{t("선생님 구글 계정으로 로그인하세요.", "Sign in with your Google account.")}</p>
              <div className="mt-6"><GoogleButton key={lang} endpoint="/api/admin" c={GOOGLE[lang]} lang={lang} onDone={signedIn} /></div>
              <a href="/portal/" className="mt-6 inline-block text-sm text-slate-500 hover:underline">{t("일반 로그인으로 가기", "Go to the main sign in")}</a>
            </section>
          )}
          {d && (
            <>
              <h1 className="text-3xl text-[#14284b]" style={head}>{t("관리자", "Admin")}</h1>
              <nav className="-mx-4 mt-5 flex gap-6 overflow-x-auto overflow-y-hidden border-b border-black/10 px-4 sm:mx-0 sm:px-0">
                {TABS.map(([k, ko, en]) => (
                  <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => { setTab(k); setNotice(""); }}
                    className={`shrink-0 whitespace-nowrap border-b-2 pb-3 text-sm font-semibold ${tab === k ? "border-[#14284b] text-[#14284b]" : "border-transparent text-slate-500 hover:text-[#14284b]"}`}>
                    {t(ko, en)}{k === "todo" && open > 0 && <span className="ml-1.5 rounded-full bg-[#b5651d] px-1.5 py-0.5 text-xs text-white">{open}</span>}
                  </button>
                ))}
              </nav>
              <p role="status" className={notice ? "mt-5 rounded-xl bg-[#e7edf7] px-4 py-3 text-sm font-medium text-[#14284b]" : "sr-only"}>{notice}</p>
              <div className="mt-7"><Page d={d} tab={tab} reload={load} /></div>
            </>
          )}
        </main>
      </div>
    </Lang.Provider>
  );
}
