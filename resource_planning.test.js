const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');

const html = fs.readFileSync(new URL('../index.html', `file://${__filename}`), 'utf8');
const gs = fs.readFileSync(new URL('../apps-script/current-apps-script.gs', `file://${__filename}`), 'utf8');
const fnBody = name => { const a = gs.indexOf('function ' + name + '('); return gs.slice(a, gs.indexOf('\nfunction ', a + 10)); };

test('the public page holds only an empty neutral container with no wording about its content', () => {
  assert.match(html, /<section class="page" id="resourcePlanning"><\/section>/);
  ['الهامش', 'هامش', 'مارجن', 'التخطيط الداخلي', 'سعر العميل', 'العرض المالي', 'صلاحيات الدخول', 'RP_SPREADSHEET'].forEach(word => {
    assert.equal(html.includes(word), false, word);
  });
});

test('the page is reachable only after the server enables it for this user', () => {
  assert.match(html, /if\(id==='resourcePlanning'\) return resourcePlanningState\.enabled===true;/);
  assert.match(html, /if\(!d\|\|d\.enabled!==true\|\|!d\.html\)\{ resetResourcePlanning\(\); return; \}/);
  assert.equal((html.match(/currentUser=\{username:'',display_name:'',role:'',access_level:'none',allowed_pages:\[\]\}; resetResourcePlanning\(\);/g) || []).length, 3);
});

test('the server reads a separate spreadsheet and returns nothing but enabled:false to users outside its access tab', () => {
  assert.match(gs, /const RP_SPREADSHEET_PROPERTY = 'RP_SPREADSHEET_ID';/);
  assert.match(fnBody('rpSpreadsheet_'), /SpreadsheetApp\.openById\(id\)/);
  assert.match(fnBody('rpBootstrap_'), /if \(!role\) return \{ enabled: false \};/);
  assert.match(gs, /payload\.action === 'rp_bootstrap'/);
  assert.match(gs, /'task_file_download', 'rp_bootstrap'\];/);
});

test('forecast cost and margin erosion follow the agreed rules', () => {
  const c = fnBody('rpCompute_');
  assert.match(c, /l\.forecast = l\.done \? Math\.max\(l\.committed, l\.actual\) : Math\.max\(l\.planned, l\.committed, l\.actual\);/);
  assert.match(c, /const erosionPts = revenue \? \(plannedMargin - forecastMargin\) \/ revenue \* 100 : 0;/);
  assert.match(fnBody('rpEsc_'), /&amp;/);
});

test('the what-if calculator is server-rendered and computes against the current forecast without saving anything', () => {
  const w = fnBody('rpWhatIfHtml_');
  assert.match(fnBody('rpRenderHtml_'), /html \+= rpWhatIfHtml_\(d\);/);
  assert.match(w, /var nm=F\+p-c,np=\(R\+p\)\?nm\/\(R\+p\)\*100:0,gap=P-np,cp=R\?F\/R:0,mn=cp<1\?c\/\(1-cp\):0;/);
  assert.doesNotMatch(w, /postApi|fetch|localStorage/);
  assert.equal(html.includes('لو وافقنا'), false);
});

test('margin waterfall bars share one scale with the planned margin and show their share of it', () => {
  const r = fnBody('rpRenderHtml_');
  assert.match(r, /const wfScale = Math\.max\(Math\.abs\(d\.plannedMargin\), Math\.abs\(d\.forecastMargin\), 1\);/);
  assert.match(r, /width:' \+ wfW\(c\.delta\) \+ '%/);
  assert.match(r, /const p = Math\.abs\(v\) \/ d\.plannedMargin \* 100;/);
  assert.doesNotMatch(r, /maxDelta/);
});
