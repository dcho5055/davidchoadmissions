import { ATTACHMENT_FIELDS, BASE_ID, TABLE_ID, airtable, json } from "./_airtable.js";

// Vercel caps request bodies at 4.5 MB, so the browser shrinks photos and sends one file per request.
const MAX_BASE64 = 4_300_000;
const ALLOWED = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/;
const UPLOAD_WINDOW_MS = 2 * 60 * 60 * 1000; // uploads only for a record created in the last 2 hours

export async function POST(request) {
  let b;
  try {
    b = await request.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const { recordId, kind, filename, contentType, data } = b || {};
  const fieldId = ATTACHMENT_FIELDS[kind];
  if (!/^rec[A-Za-z0-9]{14}$/.test(recordId || "") || !fieldId) return json({ error: "bad_request" }, 400);
  if (!ALLOWED.test(contentType || "")) return json({ error: "bad_type" }, 400);
  if (typeof data !== "string" || !data.length || data.length > MAX_BASE64) return json({ error: "too_large" }, 413);

  try {
    const rec = await airtable(`https://api.airtable.com/v0/${BASE_ID}/${TABLE_ID}/${recordId}`);
    const created = Date.parse(rec.createdTime);
    if (!created || Date.now() - created > UPLOAD_WINDOW_MS) return json({ error: "expired" }, 403);

    await airtable(`https://content.airtable.com/v0/${BASE_ID}/${recordId}/${fieldId}/uploadAttachment`, {
      method: "POST",
      body: JSON.stringify({
        contentType,
        file: data,
        filename: String(filename || "file").replace(/[^\w.\- ]+/g, "_").slice(0, 120),
      }),
    });
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: "upload_failed" }, 502);
  }
}
