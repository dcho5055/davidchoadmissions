import { ERR, head, input, panel, primary, secondary, useT } from "./ui.js";

// Small form and layout pieces shared by the admin and tutor pages.
export function Field({ label, hint, area, ...p }) {
  return (
    <label className="block text-sm font-semibold text-[#14284b]">
      {label}
      {area ? <textarea rows={4} className={`${input} font-normal`} {...p} /> : <input className={`${input} font-normal`} {...p} />}
      {hint && <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span>}
    </label>
  );
}
export function Select({ label, options, ...p }) {
  const t = useT();
  return (
    <label className="block text-sm font-semibold text-[#14284b]">
      {label}
      <select className={`${input} font-normal`} {...p}>
        {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{t(...v)}</option>)}
      </select>
    </label>
  );
}
export function Check({ label, checked, onChange }) {
  return (
    <label className="flex items-start gap-2.5 text-sm leading-5 text-slate-700">
      <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#14284b]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
export function Err({ code }) {
  const t = useT();
  return code ? <p role="alert" className="text-sm font-medium text-[#b5351d]">{t(...(ERR[code] || ERR.failed))}</p> : null;
}
export function Buttons({ busy, submit, onClose, children }) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className={primary} disabled={busy}>{busy ? t("저장 중…", "Saving…") : submit}</button>
      {children}
      {onClose && <button type="button" className={`${secondary} py-2.5`} onClick={onClose}>{t("취소", "Cancel")}</button>}
    </div>
  );
}
export const Empty = ({ children }) => <p className="rounded-2xl border border-dashed border-black/15 p-6 text-slate-500">{children}</p>;
export const Text = ({ title, children }) => (children ? <div><p className="text-sm font-semibold text-[#14284b]">{title}</p><p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-7 text-slate-700">{children}</p></div> : null);
export const Out = ({ href, children }) => (/^https:\/\//.test(href) ? <a href={href} target="_blank" rel="noreferrer" className="text-sm font-semibold text-[#b5651d] hover:underline">{children}</a> : null);
export const Files = ({ list }) => (list.length ? <div className="flex flex-wrap gap-x-4 gap-y-1">{list.map((f, i) => <Out key={i} href={f.url}>{f.name}</Out>)}</div> : null);
export const Fact = ({ label, children }) => <div className="min-w-0"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-0.5 break-words text-sm text-[#14181f]">{children?.length ? children : "–"}</dd></div>;
export const Tag = ({ children }) => <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{children}</span>;
export function Section({ title, note, children }) {
  return (
    <section>
      <h2 className="text-base text-[#14284b]" style={head}>{title}</h2>
      {note && <p className="mt-0.5 text-sm text-slate-500">{note}</p>}
      <div className={`${panel} mt-3`}>{children}</div>
    </section>
  );
}
