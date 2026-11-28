/* global process */
// Shared Airtable helpers for the intake API. Files starting with "_" are not exposed as routes.
// Required env vars (Vercel → Project → Settings → Environment Variables):
//   AIRTABLE_TOKEN    personal access token with data.records:read + data.records:write on the base
//   AIRTABLE_BASE_ID  appyk3pF2FasVTBQd  (IMT Academy Tutoring)
//   AIRTABLE_TABLE_ID tbluL9DN3UDaw6TUz  (Inquiries)

export const BASE_ID = process.env.AIRTABLE_BASE_ID || "appyk3pF2FasVTBQd";
export const TABLE_ID = process.env.AIRTABLE_TABLE_ID || "tbluL9DN3UDaw6TUz";

// Attachment fields the browser is allowed to upload into (form key → Airtable field ID).
export const ATTACHMENT_FIELDS = {
  pastTests: "fldQZNthQUSyOQKPv",
  notes: "fldOIiY6l6KoxOPSs",
  upcoming: "fldQBZiuiIMjBaTJU",
};

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function airtable(url, init = {}) {
  const token = process.env.AIRTABLE_TOKEN;
  if (!token) throw new Error("AIRTABLE_TOKEN is not set");
  const res = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...(init.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || data?.error?.type || res.statusText;
    throw new Error(`Airtable ${res.status}: ${msg}`);
  }
  return data;
}
