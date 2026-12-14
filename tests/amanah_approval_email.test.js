const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');

const gs = fs.readFileSync(new URL('../apps-script/current-apps-script.gs', `file://${__filename}`), 'utf8');
const fnBody = name => { const a = gs.indexOf('function ' + name + '('); return gs.slice(a, gs.indexOf('\nfunction ', a + 10)); };

test('only an Amanah approval queues the email, and it is sent after the lock is released', () => {
  const d = fnBody('decideTaskFiles_');
  assert.match(d, /if \(decision === 'approved'\) \{\n\s+mailJob = \{/);
  assert.match(d, /lock\.releaseLock\(\);\n\s+if \(mailJob\) sendAmanahApprovalEmails_\(mailJob\);/);
});

test('one email goes to the approver with the notify list in CC', () => {
  assert.match(gs, /'can_approve_internal_files',\n\s+'notify_amanah_approvals',\n\s+'title'\n\s+\];/);
  assert.match(fnBody('amanahNotifyRecipients_'), /parseBool_\(u\.notify_amanah_approvals\)/);
  const s = fnBody('sendAmanahApprovalEmails_');
  assert.match(s, /const to = approver \? \[approver\] : cc\.map/);
  assert.match(s, /if \(!testTo && ccList\.length\) opts\.cc = ccList\.join\(','\);/);
  assert.equal((s.match(/MailApp\.sendEmail\(/g) || []).length, 1);
});

test('test mode sends to one address only and a failed email never breaks the approval', () => {
  const s = fnBody('sendAmanahApprovalEmails_');
  assert.match(s, /const finalTo = testTo \? \[testTo\] : to;/);
  assert.match(s, /\(testTo \? '\[تجربة\] ' : ''\)/);
  assert.match(s, /\} catch \(err\) \{\n\s+Logger\.log\('\[amanah_mail\] failed: ' \+ err\);/);
});

test('the email uses the formal template with the Mayadeen logo, reference number and Gregorian date only', () => {
  const h = fnBody('amanahMailHtml_');
  assert.match(h, /<img src="' \+ e\(logo\) \+ '" alt="ميادين"/);
  assert.match(h, /الرقم المرجعي: ' \+ e\(job\.ref \|\| '—'\)/);
  assert.match(h, /\(name \? e\(amanahTitledName_\(job\.approverTitle, name\)\) : 'السادة الكرام،'\)/);
  assert.doesNotMatch(h, /سعادة/);
  assert.doesNotMatch(gs, /islamic-umalqura|amanahMailHijri_/);
  assert.match(gs, /شركة ميادين لتنظيم وتشغيل الفعاليات<\/span>/);
  assert.doesNotMatch(h, /لأي استفسار/);
});

test('each approval gets the next sequential reference, saved with the approval', () => {
  assert.match(gs, /'updated_at', 'approval_ref'\];/);
  const d = fnBody('decideTaskFiles_');
  assert.match(d, /const ref = decision === 'approved' \? nextAmanahApprovalRef_\(approvalRows\) : '';/);
  assert.match(d, /setTaskApprovalStatus_\(approvalsSheet, code, nextStatus, reason, session, approval, ref \? \{ approval_ref: ref \} : null\);/);
  const body = fnBody('nextAmanahApprovalRef_');
  const f = new Function('const AMANAH_APPROVAL_REF_PREFIX = "KAG-APR-"; ' + body + '; return nextAmanahApprovalRef_;')();
  assert.equal(f([]), 'KAG-APR-0001');
  assert.equal(f([{ approval_ref: 'KAG-APR-0007' }, { approval_ref: '' }, { approval_ref: 'KAG-APR-0003' }]), 'KAG-APR-0008');
  assert.equal(f([{ approval_ref: 'KAG-APR-9999' }]), 'KAG-APR-10000');
});

test('the approver is addressed by the title in the users sheet, with no trailing comma', () => {
  const f = new Function(fnBody('amanahTitledName_') + '; return amanahTitledName_;')();
  assert.equal(f('', 'فيصل الفريدي'), 'الأستاذ/ فيصل الفريدي');
  assert.equal(f('أنثى', 'أثير الثبيتي'), 'الأستاذة/ أثير الثبيتي');
  assert.equal(f('الأستاذة', 'أثير الثبيتي'), 'الأستاذة/ أثير الثبيتي');
  assert.equal(f('الدكتور/', 'سعد'), 'الدكتور/ سعد');
  assert.match(fnBody('decideTaskFiles_'), /approverTitle: amanahApproverTitle_\(ss, session\)/);
});

