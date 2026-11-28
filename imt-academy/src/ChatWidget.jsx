import { useEffect, useRef, useState } from "react";

const TEXT = {
  en: {
    open: "Questions? Chat with us",
    title: "IMT Academy",
    sub: "Ask about lessons, courses, and how to start",
    hello: "Hi! Ask me anything about IMT Academy's 1:1 math tutoring — courses, lesson times, or how to get started.",
    placeholder: "Type your question…",
    send: "Send",
    apply: "Request tutoring →",
    error: "Sorry, something went wrong. Please try again, or email dcho5055@gmail.com.",
    close: "Close chat",
  },
  ko: {
    open: "궁금한 점 물어보세요",
    title: "IMT Academy",
    sub: "수업·과목·신청 방법을 물어보세요",
    hello: "안녕하세요! IMT Academy 1:1 수학 수업에 대해 무엇이든 물어보세요. 과목, 수업 시간, 신청 방법 등을 안내해 드려요.",
    placeholder: "질문을 입력하세요…",
    send: "보내기",
    apply: "수업 신청하기 →",
    error: "죄송합니다. 오류가 났어요. 다시 시도하시거나 카카오톡·이메일(dcho5055@gmail.com)로 문의해 주세요.",
    close: "채팅 닫기",
  },
};

const APPLY = "[[APPLY]]";

export default function ChatWidget({ lang = "en", applyHref }) {
  const t = TEXT[lang] || TEXT.en;
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  const [vv, setVv] = useState(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs, busy, open]);

  // On phones, size the panel to the visible area so the keyboard never covers it
  // and the page behind it never shows through.
  useEffect(() => {
    const v = window.visualViewport;
    if (!open || !v) return;
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setVv(mq.matches ? { top: v.offsetTop, height: v.height } : null);
    update();
    v.addEventListener("resize", update);
    v.addEventListener("scroll", update);
    mq.addEventListener("change", update);
    const prev = document.body.style.overflow;
    if (mq.matches) document.body.style.overflow = "hidden";
    return () => {
      v.removeEventListener("resize", update);
      v.removeEventListener("scroll", update);
      mq.removeEventListener("change", update);
      document.body.style.overflow = prev;
    };
  }, [open]);

  async function send(e) {
    e.preventDefault();
    const q = input.trim();
    if (!q || busy) return;
    const next = [...msgs, { role: "user", content: q }].slice(-30);
    setMsgs(next);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = await res.json();
      if (!res.ok || !data.reply) throw new Error(data.error || "failed");
      setMsgs([...next, { role: "assistant", content: data.reply }]);
    } catch {
      setMsgs([...next, { role: "assistant", content: t.error, error: true }]);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[#14284b] px-5 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#1d3866]">
        <span aria-hidden="true">💬</span> {t.open}
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-label={t.title}
      style={vv ? { top: vv.top, height: vv.height, maxHeight: "none" } : undefined}
      className="fixed inset-x-0 bottom-0 z-50 flex max-h-[100dvh] w-full max-w-full flex-col overflow-hidden bg-white shadow-2xl sm:inset-x-auto sm:top-auto sm:right-5 sm:bottom-5 sm:max-h-[80vh] sm:w-[380px] sm:rounded-2xl sm:border sm:border-black/10"
    >
      <div className="flex shrink-0 items-start justify-between bg-[#14284b] px-4 py-3 text-white">
        <div className="min-w-0">
          <p className="font-semibold">{t.title}</p>
          <p className="text-xs text-white/70">{t.sub}</p>
        </div>
        <button type="button" onClick={() => setOpen(false)} aria-label={t.close} className="rounded-full px-2 text-xl leading-none text-white/80 hover:text-white">×</button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 text-sm leading-6">
        <Bubble role="assistant">{t.hello}</Bubble>
        {msgs.map((m, i) => {
          const hasApply = m.role === "assistant" && m.content.includes(APPLY);
          const body = m.content.replace(APPLY, "").trim();
          return (
            <div key={i}>
              <Bubble role={m.role}>{body}</Bubble>
              {hasApply && (
                <a href={applyHref} className="mt-2 inline-block rounded-full bg-[#b5651d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9c561a]">{t.apply}</a>
              )}
            </div>
          );
        })}
        {busy && <Bubble role="assistant"><span className="animate-pulse">…</span></Bubble>}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="flex shrink-0 gap-2 border-t border-black/10 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1500} placeholder={t.placeholder} className="min-w-0 flex-1 rounded-full border border-black/15 px-4 py-2 text-base outline-none focus:border-[#14284b] sm:text-sm" />
        <button type="submit" disabled={busy || !input.trim()} className="rounded-full bg-[#14284b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{t.send}</button>
      </form>
    </div>
  );
}

function Bubble({ role, children }) {
  const mine = role === "user";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <p className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 ${mine ? "bg-[#14284b] text-white" : "bg-[#f1efe9] text-slate-800"}`}>{children}</p>
    </div>
  );
}
