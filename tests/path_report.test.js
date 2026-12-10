const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('path report is offered in the report generator with a path picker and the shared period controls', () => {
  assert.match(html, /<option value="phaseReport">تقرير مرحلة<\/option><option value="pathReport">تقرير مسار<\/option>/);
  assert.match(html, /<select id="report-path" aria-label="المسار"[^>]*><option value="__all">كل المسارات<\/option>/);
  assert.match(html, /amanahPeriod\.style\.display=\(type==='amanahApprovals'\|\|type==='pathReport'\)\?'inline-flex':'none';/);
  assert.match(html, /if\(type==='pathReport'\) return renderPathReportPanel\(\);/);
});

test('path report sections: late, next 7 days, approvals, risks, done in period; no escalations', () => {
  const i = html.indexOf('function pathReportSections(');
  const body = html.slice(i, html.indexOf('\nfunction ', i + 10));
  ['المهام المتأخرة', 'مستحقة خلال 7 أيام', 'بانتظار الاعتماد', 'المخاطر المرتبطة', 'أبرز ما أُنجز في الفترة'].forEach(t => assert.ok(body.includes("title:'" + t + "'"), t));
  assert.doesNotMatch(body, /تصعيد/);
});

test('project manager approvals stay out of the path report for client accounts', () => {
  assert.match(html, /if\(!isClientView\(\)\)\{ const c=taskPmCounts\(t\); if\(c\.pending\) approvals\.push\(\{task:t,by:'مدير المشروع',files:c\.pending,team:true\}\); \}/);
});

test('every signed-in user can open the generator, but only the path report unless they have reports access', () => {
  assert.match(html, /if\(id==='reportsGenerator'\) return !!currentUser\.username;/);
  assert.match(html, /if\(!full\) sel\.value='pathReport';/);
  assert.match(html, /if\(type!=='pathReport'&&!hasFullReportsAccess\(\)\) return;/);
});
