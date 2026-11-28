/**
 * IMT Academy — parent email drafts in Gmail.
 *
 * Runs in David's own Google account (script.google.com), every minute.
 * For each new inquiry whose AI analysis is done, it creates a Gmail draft to the
 * parent from "Parent email subject" / "Parent email body", then writes the draft
 * link back to Airtable and ticks "Gmail draft created". That checkbox triggers the
 * Airtable email to David with the analysis and the draft link.
 *
 * Setup: Project Settings → Script properties → AIRTABLE_TOKEN = a personal access
 * token with data.records:read and data.records:write on the IMT Academy base.
 * Then run setup() once and allow the permissions.
 */

const BASE_ID = 'appyk3pF2FasVTBQd';
const TABLE_ID = 'tbluL9DN3UDaw6TUz';
const F = {
  analysis: 'fldbltGe9eIdZUYmy',
  parentEmail: 'fldgh3uNWrw89WDW1',
  subject: 'fldcikGSRcZIQWLvU',
  body: 'fld6ZNtnk4n0sisTW',
  done: 'flduvU8D0UHC2FbIO',
  link: 'fldfYWGJHSo1xhPTo',
};
// Only inquiries created after this date are handled (skips old test records).
const START_DATE = '2026-11-28T15:00:00Z'; // = Nov 29, 12:00 AM Korea time
const GMAIL_ACCOUNT = 'dcho5055@gmail.com';

function setup() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('createParentDrafts').timeBased().everyMinutes(1).create();
  createParentDrafts();
}

function createParentDrafts() {
  const token = PropertiesService.getScriptProperties().getProperty('AIRTABLE_TOKEN');
  if (!token) throw new Error('Set the AIRTABLE_TOKEN script property first.');

  const formula = `AND(NOT({Gmail draft created}), IS_AFTER(CREATED_TIME(), DATETIME_PARSE('${START_DATE}')))`;
  const url = `https://api.airtable.com/v0/${BASE_ID}/${TABLE_ID}?returnFieldsByFieldId=true&pageSize=20`
    + `&filterByFormula=${encodeURIComponent(formula)}`;
  const list = airtable_(url, token);

  (list.records || []).forEach((rec) => {
    const f = rec.fields || {};
    if (!f[F.analysis]) return; // AI analysis not written yet; try again next minute

    const to = (f[F.parentEmail] || '').trim();
    const body = (f[F.body] || '').trim();
    const subject = (f[F.subject] || '').trim() || 'IMT Academy — 1:1 Math Tutoring';
    let link = null;

    if (to && body) {
      const draft = GmailApp.createDraft(to, subject, body, { name: 'David Cho', htmlBody: html_(body) });
      const msgId = draft.getMessage().getId();
      link = `https://mail.google.com/mail/?authuser=${encodeURIComponent(GMAIL_ACCOUNT)}#drafts?compose=${msgId}`;
    }

    airtable_(`https://api.airtable.com/v0/${BASE_ID}/${TABLE_ID}/${rec.id}`, token, {
      method: 'patch',
      payload: JSON.stringify({ fields: { [F.done]: true, [F.link]: link } }),
    });
  });
}

function airtable_(url, token, opts) {
  const res = UrlFetchApp.fetch(url, Object.assign({
    headers: { Authorization: `Bearer ${token}` },
    contentType: 'application/json',
    muteHttpExceptions: true,
  }, opts || {}));
  const code = res.getResponseCode();
  if (code >= 300) throw new Error(`Airtable ${code}: ${res.getContentText().slice(0, 300)}`);
  return JSON.parse(res.getContentText());
}

// Plain text → HTML. Cal.com booking links on their own line become buttons; other URLs become links.
function html_(s) {
  const label = /[가-힣]/.test(s) ? '예약하고 결제하기 →' : 'Book & pay →';
  const button = 'display:inline-block;margin:6px 0 12px;padding:10px 22px;background:#14284b;color:#ffffff;'
    + 'border-radius:8px;text-decoration:none;font-weight:bold;';
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/^[ \t]*(https:\/\/cal\.com\/\S+)[ \t]*$/gm, `<a href="$1" style="${button}">${label}</a>`)
    .replace(/(^|[^"])(https?:\/\/[^\s<]+)/g, '$1<a href="$2">$2</a>')
    .replace(/\n/g, '<br>');
}
