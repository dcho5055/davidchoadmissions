import { createContext, useContext, useState } from "react";

// Shared by the admin and tutor pages: styles, language, errors and saving. Components are in parts.jsx.
export const head = { fontFamily: "'Plus Jakarta Sans', Inter, 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif", fontWeight: 700, letterSpacing: "-0.02em" };
export const input = "mt-1.5 w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-base text-[#14181f] outline-none focus:border-[#14284b] focus:ring-2 focus:ring-[#14284b]/15";
export const primary = "rounded-full bg-[#14284b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0e1d38] disabled:opacity-60";
export const secondary = "shrink-0 rounded-full border border-black/15 bg-white px-4 py-1.5 text-sm font-semibold text-[#14284b] hover:border-[#14284b] disabled:opacity-60";
export const panel = "divide-y divide-black/5 overflow-hidden rounded-2xl bg-white shadow-sm";
export const row = "px-5 py-4 sm:px-6";

// ---------- language: t("한국어", "English") ----------
export const Lang = createContext("ko");
export const useT = () => {
  const lang = useContext(Lang);
  return (ko, en) => (lang === "ko" ? ko : en);
};
export const LANG_KEY = "imt-admin-lang";
export function savedLang(fallback = "ko") {
  try {
    return ["ko", "en"].find((l) => l === localStorage.getItem(LANG_KEY)) || fallback;
  } catch {
    return fallback;
  }
}
export const GOOGLE = {
  ko: { googleMissing: "구글 로그인 설정을 찾지 못했습니다.", googleFail: "구글 로그인에 실패했습니다. 다시 시도해 주세요.", mismatch: "이 구글 계정은 관리자가 아닙니다. dcho5055@gmail.com으로 로그인해 주세요." },
  en: { googleMissing: "Google sign-in isn't set up.", googleFail: "Google sign-in failed. Please try again.", mismatch: "This Google account is not the admin. Sign in with dcho5055@gmail.com." },
};
export const ERR = {
  missing_name: ["학생 이름을 적어 주세요.", "Enter the student's name."],
  bad_email: ["이메일 주소를 확인해 주세요.", "Check the email address."],
  same_email: ["학생과 부모님 이메일이 같습니다. 부모님 칸에만 적어 주세요.", "The student and parent emails are the same. Enter it only for the parent."],
  missing_student: ["연결할 학생을 먼저 선택해 주세요.", "Select a student first."],
  login_exists: ["이미 등록된 이메일입니다. 목록에서 수정해 주세요.", "This email is already registered. Edit it in the list."],
  signed_out: ["로그인이 만료되었습니다. 새로고침해서 다시 로그인해 주세요.", "Your session expired. Refresh and sign in again."],
  write_failed: ["메일을 쓰지 못했습니다. 잠시 후 다시 시도해 주세요.", "Could not write the email. Please try again in a moment."],
  missing_text: ["제목과 내용을 적어 주세요.", "Enter a subject and message."],
  missing_start: ["패키지 시작일을 넣어 주세요.", "Enter the package start date."],
  missing_missed: ["날짜와 시간을 넣어 주세요.", "Enter the date and minutes."],
  missing_lesson: ["날짜, 시간, 배운 내용을 넣어 주세요.", "Enter the date, time and topics covered."],
  published: ["이미 공개된 기록입니다. 조 선생님께 수정을 요청해 주세요.", "This record is already published. Ask Mr. Cho to change it."],
  forbidden: ["담당 학생이 아닙니다.", "This student is not assigned to you."],
  offline: ["인터넷 연결을 확인해 주세요.", "Check your internet connection."],
  failed: ["저장하지 못했습니다. 잠시 후 다시 시도해 주세요.", "Could not save. Please try again in a moment."],
};
export const ROLE = { Parent: ["부모님", "Parent"], Student: ["학생", "Student"], Tutor: ["튜터", "Tutor"] };
export const REQ = { New: ["확인 전", "New"], Planned: ["수업에 반영 예정", "Planned"], Done: ["완료", "Done"] };
export const INQ = {
  New: ["새 문의", "New"], Analyzing: ["분석 중", "Analyzing"], "Proposal sent": ["제안 보냄", "Proposal sent"],
  "Trial booked": ["수업 예약", "Lesson booked"], Enrolled: ["등록", "Enrolled"], "Not a fit": ["진행 안 함", "Not a fit"],
};
export const TABS = [["todo", "할 일", "To do"], ["students", "학생", "Students"], ["sessions", "수업 기록", "Lessons"], ["requests", "학생 요청", "Requests"], ["inquiries", "문의", "Inquiries"], ["logins", "로그인", "Logins"]];

export function useDay() {
  const lang = useContext(Lang);
  return (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString(lang === "ko" ? "ko-KR" : "en-US", { year: "numeric", month: "short", day: "numeric" });
  };
}

// Throws an Error whose message is a key of ERR.
export async function post(body, url = "/api/admin") {
  let res;
  try {
    res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) });
  } catch {
    throw new Error("offline");
  }
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(ERR[d.error] ? d.error : "failed");
  return d;
}

// Runs a save, then reloads the page data. Keeps the form open with a message if it fails.
export function useSave(reload, after, url) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(body, done) {
    setBusy(true);
    setError("");
    try {
      const d = await post(body, url);
      await reload(d.warning ? t("학생은 저장했지만 포털 로그인은 만들지 못했습니다. ‘로그인’에서 추가해 주세요.", "The student was saved, but the portal login was not created. Add it under Logins.") : done);
      after?.();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }
  return { busy, error, save };
}
