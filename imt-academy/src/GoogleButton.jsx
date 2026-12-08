import { useEffect, useRef, useState } from "react";

let gsiPromise;
function loadGsi() {
  gsiPromise ||= new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = "https://accounts.google.com/gsi/client";
    el.async = true;
    el.onload = () => resolve(window.google);
    el.onerror = reject;
    document.head.appendChild(el);
  });
  return gsiPromise;
}

// Google sign-in button; sends the credential to `endpoint` (/api/portal or /api/admin).
export default function GoogleButton({ endpoint, c, lang, onDone }) {
  const [msg, setMsg] = useState("");
  const ref = useRef(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { clientId } = await fetch("/api/portal?config").then((r) => r.json());
        if (!clientId) throw new Error("missing");
        const google = await loadGsi();
        if (!alive) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: async ({ credential }) => {
            const res = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ action: "google", credential }) });
            const d = await res.json().catch(() => ({}));
            if (res.ok) return onDone(d);
            setMsg(d.error === "account_mismatch" || d.error === "not_admin" ? c.mismatch : c.googleFail);
          },
        });
        google.accounts.id.renderButton(ref.current, { theme: "outline", size: "large", shape: "pill", text: "continue_with", locale: lang });
      } catch (e) {
        if (alive) setMsg(e?.message === "missing" ? c.googleMissing : c.googleFail);
      }
    })();
    return () => {
      alive = false;
    };
  }, [endpoint, c, lang, onDone]);
  return (
    <div>
      <div ref={ref} className="min-h-[44px]" />
      {msg && <p className="mt-3 text-sm text-[#b5651d]">{msg}</p>}
    </div>
  );
}
