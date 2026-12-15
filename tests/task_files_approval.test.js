const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');

const html = fs.readFileSync(new URL('../index.html', `file://${__filename}`), 'utf8');
const gs = fs.readFileSync(new URL('../apps-script/current-apps-script.gs', `file://${__filename}`), 'utf8');
const fnBody = name => { const a = gs.indexOf('function ' + name + '('); return gs.slice(a, gs.indexOf('\nfunction ', a + 10)); };

test('task table shows attachments and Amanah approval after the Amanah note', () => {
  assert.match(html, /<th class="task-col-amanah-note">[^]*?<\/th><th class="task-col-files">المرفقات<\/th><th class="task-col-amanah-approval">اعتماد<br>الأمانة<\/th>/);
  assert.match(html, /data-date-filter="approval"/);
  assert.match(html, /if\(taskDateFilter==='approval'\) data=dataBeforeDateFilter\.filter\(isTaskApprovalPending\);/);
});

test('team uploads are open to any task, client uploads follow path scope, and all are blocked after approval', () => {
  const upload = fnBody('uploadTaskFile_');
  assert.match(upload, /requireTaskUploadAccess_\(session, found\.task, found\.context\)/);
  assert.match(fnBody('requireTaskUploadAccess_'), /return requireRecordPathAccess_\(session, task, context\);/);
  assert.match(upload, /approval\.status === TASK_FILE_STATUS\.approved\) throw/);
  assert.match(upload, /bytes\.length > TASK_FILE_MAX_BYTES/);
  assert.match(upload, /TASK_FILE_ALLOWED_EXTENSIONS\.indexOf\(ext\) === -1/);
  assert.match(fnBody('deleteTaskFile_'), /approval\.status === TASK_FILE_STATUS\.approved\) throw/);
});

test('only users flagged can_approve_task_files can decide, and downloads require login', () => {
  assert.match(fnBody('decideTaskFiles_'), /if \(!canApproveTaskFiles_\(session\)\) throw/);
  assert.match(fnBody('decideTaskFiles_'), /current === TASK_FILE_STATUS\.approved\) throw/);
  assert.doesNotMatch(gs + html, /'reopen'/);
  assert.match(gs, /can_approve_task_files: parseBool_\(user\.can_approve_task_files\)/);
  assert.match(fnBody('downloadTaskFile_'), /requirePageAccess_\(session, 'tasks'\)/);
  assert.doesNotMatch(gs, /setSharing\(/);
});

test('inline handlers escape JSON task codes inside HTML attributes', () => {
  assert.doesNotMatch(html, /onclick="\w+\(\$\{JSON\.stringify\([^)]*\)\}/);
});

test('large files can be attached as Google Drive links with the same approval rules', () => {
  const add = fnBody('addTaskFileLink_');
  assert.match(add, /requireRecordPathAccess_\(session, found\.task, found\.context\)/);
  assert.match(add, /TASK_FILE_LINK_RE\.test\(url\)/);
  assert.match(add, /approval\.status === TASK_FILE_STATUS\.approved\) throw/);
  assert.match(gs, /const TASK_FILE_LINK_RE = \/\^https:\\\/\\\/\(drive\|docs\)\\\.google\\\.com\\\//);
  assert.match(html, /rel="noopener noreferrer">فتح الرابط<\/a>/);
  assert.match(html, /الأكبر منها أضفها كرابط Drive/);
});
