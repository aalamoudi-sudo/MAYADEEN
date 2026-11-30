const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');

const html = fs.readFileSync(new URL('../index.html', `file://${__filename}`), 'utf8');

test('report generator offers a phase report with a phase selector', () => {
  assert.match(html, /<option value="phaseReport">تقرير مرحلة<\/option>/);
  assert.match(html, /<select id="report-phase"[^>]*>(<option value="(البدء|التخطيط|التنفيذ|التشغيل|الإغلاق)">\2<\/option>){5}<\/select>/);
  assert.match(html, /if\(type==='phaseReport'\) return renderPhaseReportPanel\(\);/);
});

test('phase report template keeps only the agreed sections', () => {
  const tpl = html.slice(html.indexOf('function phaseReportHtml('), html.indexOf('const PHASE_REPORT_PRINT_CSS'));
  assert.match(tpl, /mayadeen-logo-20261124\.png/);
  assert.match(tpl, /<th>الكود<\/th><th>المهمة<\/th><th>البداية<\/th><th>النهاية<\/th><th>الحالة<\/th>/);
  assert.doesNotMatch(tpl, /المسؤول|اعتماد الأمانة|يحتاج انتباه|أصدره/);
});

test('text and CSV exports have a download helper', () => {
  assert.match(html, /function downloadTextFile\(name,content,mime=/);
});
