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
  assert.match(html, /if\(id==='resourcePlanning'\|\|id==='resourcePlanning2'\) return resourcePlanningState\.enabled===true;/);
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

test('the page reads three tabs pasted as-is: settings, the client offer, and the supplier table', () => {
  assert.match(gs, /offer: \{ name: 'العرض المالي'/);
  assert.match(gs, /suppliers: \{ name: 'الموردين'/);
  assert.doesNotMatch(gs, /name: 'أوامر الشراء'|name: 'الفواتير'/);
  const t = fnBody('rpTable_');
  assert.match(t, /for \(let i = 0; i < Math\.min\(values\.length, 15\) && hr < 0; i\+\+\)/);
});

test('supplier rows: Complete is signed, anything else with a value is unsigned, payments drop VAT unless marked X', () => {
  const c = fnBody('rpCompute_');
  assert.match(c, /const vatApplies = !\/\^\(x\|لا\|بدون\|0\)\$\/i\.test\(vatCell\);/);
  assert.match(c, /const signed = contract > 0 && \/complete\|موقع\|معتمد\|done\/i\.test\(status\) && !\/غير\/\.test\(status\);/);
  assert.match(c, /const paid = vatApplies \? paidGross \/ \(1 \+ RP_VAT_RATE\) : paidGross;/);
});

test('forecast and margin decline use the supplier budget against the contracted total', () => {
  const c = fnBody('rpCompute_');
  assert.match(c, /const supplierForecast = Math\.max\(budget, contracted\);/);
  assert.match(c, /const forecast = otherCosts \+ supplierForecast;/);
  assert.match(c, /erosionPts: revenue \? erosion \/ revenue \* 100 : 0/);
  assert.match(c, /'عقود غير موقعة بقيمة ' \+ rpMoney_\(pendingTotal\) \+ \(erosion > 0 \? '، والتجاوز الحالي ' \+ rpMoney_\(erosion\) : ''\)/);
});

test('setup only adds missing tabs and settings', () => {
  const s = fnBody('setupResourcePlanning');
  assert.match(s, /const sh = ss\.getSheetByName\(tab\.name\) \|\| ss\.insertSheet\(tab\.name\);/);
  assert.match(s, /const missing = RP_DEFAULT_SETTINGS\.filter/);
  assert.doesNotMatch(gs, /function clearResourcePlanningDemo\(/);
});


test('page 2 reads the pasted scope table and splits scope, Mayadeen extras and out-of-scope items', () => {
  assert.match(gs, /scope: \{ name: 'بنود الكراسة'/);
  const c = fnBody('rp2Compute_');
  assert.match(c, /rpTable_\(ss, RP_TABS\.scope, \['بند جدول الكميات', 'الملاحظات'\]\)/);
  assert.match(c, /if \(!name\) \{ if \(started\) out = true; return; \}/);
  assert.match(c, /const isOut = out \|\| \/غيرمذكور\/\.test\(rpNorm_\(notes\)\);/);
  assert.match(fnBody('rp2Status_'), /if \(\/ملغ\/\.test\(s\) \|\| \/\^ملغ\/\.test\(n\)\) return \{ k: 'no', t: 'ملغي' \};/);
});

test('page 2 is delivered only inside the authorised bootstrap response', () => {
  const b = fnBody('rpBootstrap_');
  assert.ok(b.indexOf('if (!role) return { enabled: false };') < b.indexOf('rp2RenderHtml_'));
  assert.match(b, /pages\.push\(\{ id: 'resourcePlanning2', label: RP2_LABEL/);
  assert.match(html, /<section class="page" id="resourcePlanning2"><\/section>/);
  assert.match(html, /if\(id==='resourcePlanning'\|\|id==='resourcePlanning2'\) return resourcePlanningState\.enabled===true;/);
  assert.match(html, /if\(!p\|\|p\.id!=='resourcePlanning2'\|\|!p\.html\) return;/);
  assert.doesNotMatch(html, /مركز داخلي|بنود الكراسة/);
});

test('page 2 tracks request source, reference and whether each extra is claimable', () => {
  assert.match(gs, /'مصدر الطلب', 'المرجع \(إيميل \/ محضر \+ التاريخ\)', 'يُطالب به؟'\] \}/);
  const c = fnBody('rp2Compute_');
  assert.match(c, /source: rp2Pick_\(r, \/\^مصدرالطلب\/\), ref: rp2Pick_\(r, \/\^المرجع\/\), claim: rp2Claim_\(rp2Pick_\(r, \/\^ي\[ُ\]\?طالب\/\)\)/);
  assert.match(c, /const noRef = function\(i\) \{ return i\.claim\.k !== 'no' && \(!i\.ref \|\| \/\^شفه\/\.test\(i\.ref\)\); \};/);
  assert.match(fnBody('rp2RenderHtml_'), /\['cl', 'يُطالب به'\], \['talk', 'يحتاج نقاش'\], \['nr', 'بدون مرجع'\]/);
});
