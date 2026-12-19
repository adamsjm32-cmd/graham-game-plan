/**
 * Graham's Game Plan: coach results -> email to Mom and Dad (+ a running Google Sheet log).
 *
 * One-time setup (about 5 minutes, signed in as adamsjm32@gmail.com):
 *  1. Go to https://script.google.com and click "New project". Name it "Graham Coach Results".
 *  2. Delete the starter code, paste this whole file, and click Save.
 *  3. Click Deploy > New deployment > gear icon > "Web app".
 *       Execute as: Me (adamsjm32@gmail.com)
 *       Who has access: Anyone
 *     Click Deploy, then Authorize access and allow it (it needs Gmail-send and Sheets).
 *  4. Copy the Web app URL (ends in /exec). Paste it into index.html where it says
 *       window.TUTOR_ENDPOINT = '';
 *     (or send it to Claude to do it).
 *  5. Optional test: open the /exec URL in a browser. It should say the endpoint is running.
 *
 * The page sends a small JSON report after every finished round. The token below
 * must match window.TUTOR_TOKEN in index.html. It only keeps strangers from sending
 * junk; it is not a password, since the site is public.
 */
const TOKEN = 'graham-coach-2026';
const TO = 'adamsjm32@gmail.com,lina.k.adams@gmail.com';

function doGet() {
  return json_({ ok: true, msg: "Graham's coach results endpoint is running." });
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.token !== TOKEN) return json_({ ok: false, error: 'bad token' });
    const items = Array.isArray(d.items) ? d.items.slice(0, 80) : [];
    sheet_().appendRow([
      new Date(), d.coach || '', d.round || '', d.firstTry, d.total, d.hints, d.minutes,
      items.filter(i => !i.firstTry).map(i => i.q).join(' | ')
    ]);
    MailApp.sendEmail({
      to: TO,
      subject: `Graham's ${d.short || 'coach'}: ${d.firstTry} of ${d.total} first try`,
      htmlBody: html_(d, items),
      name: "Graham's Game Plan Coach"
    });
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function html_(d, items) {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const miss = items.filter(i => !i.firstTry);
  const solid = items.filter(i => i.firstTry);
  const row = i => `<tr>
      <td style="padding:6px;border-bottom:1px solid #eee">${esc(i.q)}</td>
      <td style="padding:6px;border-bottom:1px solid #eee;color:#b42318">${esc((i.picks || []).filter(p => p !== i.answer).join(' / ') || '-')}</td>
      <td style="padding:6px;border-bottom:1px solid #eee;color:#067647">${esc(i.answer)}</td>
      <td style="padding:6px;border-bottom:1px solid #eee">${esc(i.where)}</td>
      <td style="padding:6px;border-bottom:1px solid #eee;text-align:center">${i.shown ? 'Shown by Coach' : (i.hints ? i.hints + ' hint(s)' : 'Fixed it')}</td></tr>`;
  return `<div style="font-family:Arial,Helvetica,sans-serif;color:#1d2330;max-width:720px">
    <h2 style="margin:0 0 4px">${esc(d.title)}</h2>
    <p style="margin:0 0 12px;font-size:16px"><b>${d.firstTry} of ${d.total}</b> right on the first try &middot; ${d.hints} hint(s) &middot; about ${d.minutes} min</p>
    ${miss.length ? `<h3 style="margin:12px 0 4px">To review together (${miss.length})</h3>
    <table style="border-collapse:collapse;font-size:14px;width:100%">
      <tr style="background:#f4f6f9"><th align="left" style="padding:6px">Question</th><th align="left" style="padding:6px">He picked</th><th align="left" style="padding:6px">Answer</th><th align="left" style="padding:6px">Where to look</th><th style="padding:6px">How he got there</th></tr>
      ${miss.map(row).join('')}</table>
    <p style="font-size:13px;color:#5b6475">Tip: have him find each one in the packet and read the line aloud. "Shown by Coach" means he missed it three times and Coach showed the answer; those come back at the end of the round.</p>`
      : '<p style="font-size:16px">Every question right on the first try. 🎉</p>'}
    ${solid.length ? `<h3 style="margin:12px 0 4px">Solid on the first try (${solid.length})</h3><ul style="font-size:14px">${solid.map(i => `<li>${esc(i.q)}${i.hints ? ` <span style="color:#5b6475">(used ${i.hints} hint)</span>` : ''}</li>`).join('')}</ul>` : ''}
    <p style="font-size:12px;color:#5b6475">Sent automatically from Graham's Game Plan coach.</p></div>`;
}

function sheet_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('SHEET_ID'), ss;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('Graham Coach Results');
    props.setProperty('SHEET_ID', ss.getId());
    ss.getSheets()[0].appendRow(['When', 'Coach', 'Round', 'First try', 'Total', 'Hints', 'Minutes', 'Missed on first try']);
  }
  return ss.getSheets()[0];
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
