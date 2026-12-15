const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');

const html = fs.readFileSync(new URL('../index.html', `file://${__filename}`), 'utf8');
const gs = fs.readFileSync(new URL('../apps-script/current-apps-script.gs', `file://${__filename}`), 'utf8');
const fnBody = name => { const a = gs.indexOf('function ' + name + '('); return gs.slice(a, gs.indexOf('\nfunction ', a + 10)); };

test('hide_task_files is a user-sheet flag exposed on the session', () => {
  assert.match(gs, /'can_approve_task_files',\n\s+'hide_task_files'/);
  assert.match(gs, /hide_task_files: parseBool_\(user\.hide_task_files\)/);
});

test('hidden users receive no task files or upload rights in the home payload', () => {
  assert.match(gs, /task_files: taskFilesSummaryForSession_\(bundle\.task_files \|\| \{\}, session\)/);
  assert.match(fnBody('taskFilesSummaryForSession_'), /if \(!canViewTaskFiles_\(session\)\) return \{\};/);
  assert.match(gs, /task_upload_codes: canViewTaskFiles_\(session\) \? taskUploadCodesForSession_\(session, rows\) : \[\]/);
});

test('every task file action is blocked for hidden users without deleting stored files', () => {
  ['uploadTaskFile_', 'addTaskFileLink_', 'deleteTaskFile_', 'downloadTaskFile_', 'decideTaskFiles_'].forEach(name => {
    assert.match(fnBody(name), /requireTaskFilesVisible_\(session\);/, name);
  });
});

test('the attachments column and files section are hidden in the UI for hidden users', () => {
  assert.match(html, /function canViewTaskFiles\(\)\{ return currentUser\?\.hide_task_files!==true; \}/);
  assert.match(html, /body\.hide-task-files #tasks \.task-table \.task-col-files\{display:none\}/);
  assert.match(html, /\$\{canViewTaskFiles\(\)\?taskFilesSectionHtml\(r\):''\}/);
  assert.match(html, /function openTaskFiles\(code\)\{\n  if\(!canViewTaskFiles\(\)\) return;/);
  assert.match(html, /-\(canViewTaskFiles\(\)\?0:2\)/);
});

test('client accounts only see project-manager approved files', () => {
  assert.match(gs, /'is_client',\n\s+'can_approve_internal_files'/);
  assert.match(gs, /'link_url', 'pm_status', 'pm_decided_by', 'pm_decided_by_username', 'pm_decided_at'\]/);
  const item = fnBody('taskFileSummaryItemForSession_');
  assert.match(item, /f\.pm_status === TASK_FILE_STATUS\.approved/);
  assert.match(item, /if \(!files\.length && status === TASK_FILE_STATUS\.pending\) status = '';/);
  assert.match(fnBody('downloadTaskFile_'), /if \(isClientSession_\(session\)\)[^]*?!== TASK_FILE_STATUS\.approved\) throw/);
});

test('only the project manager can approve files, uploads start pending, and approval is final', () => {
  const pm = fnBody('decideTaskFilePm_');
  assert.match(pm, /if \(!canApproveInternalFiles_\(session\)\) throw/);
  assert.match(pm, /current === TASK_FILE_STATUS\.approved\) throw/);
  assert.match(fnBody('pmFieldsForUpload_'), /pm_status: TASK_FILE_STATUS\.pending/);
  assert.match(gs, /payload\.action === 'task_file_pm_decision'/);
});

test('team sees a project-manager approval column and filter that clients never see', () => {
  assert.match(html, /<th class="task-col-files">[^]*?<\/th><th class="task-col-pm-approval">/);
  assert.match(html, /<td class="task-col-pm-approval">\$\{taskPmApprovalCellHtml\(r\)\}<\/td>/);
  assert.match(html, /body\.is-client-view #tasks \.task-table \.task-col-pm-approval/);
  assert.match(html, /data-date-filter="pm"/);
  assert.match(html, /function isTaskPmPending\(r\)\{ return !isClientView\(\)&&taskPmCounts\(r\)\.pending>0; \}/);
});

test('Amanah approvals report is team-only and built from Amanah decisions in the selected window', () => {
  assert.match(html, /<option value="amanahApprovals" data-team-only="1">تقرير اعتمادات الأمانة<\/option>/);
  assert.match(html, /if\(type==='amanahApprovals'\) return buildAmanahApprovalsReportData\(\);/);
  assert.match(html, /if\(type==='amanahApprovals'&&isClientView\(\)\) return;/);
  assert.match(html, /o\.hidden=isClientView\(\); o\.disabled=isClientView\(\);/);
  assert.match(html, /return \{from:addDaysToDateKey\(today,-6\),to:today,label:'آخر 7 أيام'\};/);
  assert.match(html, /if\(!key\|\|key<win\.from\|\|key>win\.to\) return;/);
});

test('any signed-in team account can upload to any task; client accounts keep their path scope', () => {
  const gs3 = require('fs').readFileSync(require('path').join(__dirname, '..', 'apps-script', 'current-apps-script.gs'), 'utf8');
  assert.match(gs3, /function canUploadAnyTaskFile_\(session\) \{\n  return hasFullAccess_\(session\) \|\| !isClientSession_\(session\);\n\}/);
  assert.match(gs3, /function taskUploadCodesForSession_\(session, rows\) \{\n  if \(canUploadAnyTaskFile_\(session\)\) return '\*';/);
  assert.equal((gs3.match(/requireTaskUploadAccess_\(session, found\.task, found\.context\);/g) || []).length, 2);
  assert.match(gs3, /if \(!ownFile\) requireRecordPathAccess_\(session, found\.task, found\.context\);/);
});
