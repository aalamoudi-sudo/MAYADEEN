const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');

const html = fs.readFileSync(new URL('../index.html', `file://${__filename}`), 'utf8');
const gs = fs.readFileSync(new URL('../apps-script/current-apps-script.gs', `file://${__filename}`), 'utf8');

test('task table shows the Amanah follow-up note column right after the Amanah owner', () => {
  const table = html.slice(html.indexOf('<table class="data-table task-table" id="taskTable">'));
  assert.match(table, /<th class="task-col-amanah-follow-up">[^<]*<br>من الأمانة<\/th><th class="task-col-amanah-note">ملاحظة متابعة<br>الأمانة<\/th>/);
  assert.match(html, /<td class="task-col-amanah-follow-up">\$\{taskOverflowText\(r\.amanahFollowUpOwner\)\}<\/td><td class="task-col-amanah-note">\$\{amanahNoteCellHtml\(r\)\}<\/td>/);
  assert.match(html, /:not\(\.is-expanded\) \.task-table :is\(th,td\):nth-child\(n\+10\)\{display:none\}/);
});

test('edit control is rendered only for users flagged can_edit_amanah_note', () => {
  assert.match(html, /function canEditAmanahNote\(\)\{ return currentUser\?\.can_edit_amanah_note===true; \}/);
  assert.match(html, /function amanahNoteEditButton\(r,label\)\{\n  if\(!canEditAmanahNote\(\)\) return '';/);
  assert.match(html, /function openAmanahNoteEditor\(code\)\{\n  if\(!canEditAmanahNote\(\)\) return;/);
  assert.match(html, /onclick="event\.stopPropagation\(\);openAmanahNoteEditor/);
});

test('backend enforces the Amanah permission and writes by header name', () => {
  assert.match(gs, /'can_edit_amanah_note'\n  \];/);
  assert.match(gs, /can_edit_amanah_note: parseBool_\(user\.can_edit_amanah_note\)/);
  assert.match(gs, /payload\.action === 'update_amanah_follow_up_note'/);
  const fn = gs.slice(gs.indexOf('function updateAmanahFollowUpNote_'), gs.indexOf('function getTaskEscalationHeaders_'));
  assert.match(fn, /^function updateAmanahFollowUpNote_\(payload, session\) \{\n  if \(!canEditAmanahNote_\(session\)\) throw new Error\('Forbidden/);
  assert.match(fn, /LockService\.getScriptLock\(\)/);
  assert.match(fn, /appendAuditLog_\(/);
  assert.match(gs, /if \(\/\^\[=\+\\-@\]\/\.test\(note\)\) note = "'" \+ note;/);
});
