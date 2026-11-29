const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const src = fs.readFileSync(new URL('../apps-script/current-apps-script.gs', `file://${__filename}`), 'utf8');

function sandbox() {
  const store = new Map();
  const cache = {
    get: k => (store.has(k) ? store.get(k) : null),
    put: (k, v) => store.set(k, String(v)),
    getAll: ks => Object.fromEntries(ks.filter(k => store.has(k)).map(k => [k, store.get(k)])),
    putAll: m => Object.entries(m).forEach(([k, v]) => { if (v.length > 100000) throw new Error('value too large'); store.set(k, v); })
  };
  class Blob { constructor(b) { this.b = b; } getBytes() { return this.b; } getDataAsString() { return this.b.toString('utf8'); } }
  const ctx = {
    CacheService: { getScriptCache: () => cache }, Logger: { log() {} }, console,
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      newBlob: b => new Blob(typeof b === 'string' ? Buffer.from(b, 'utf8') : Buffer.from(b)),
      gzip: b => new Blob(zlib.gzipSync(b.b)), ungzip: b => new Blob(zlib.gunzipSync(b.b)),
      base64Encode: b => Buffer.from(b).toString('base64'), base64Decode: s => Buffer.from(s, 'base64')
    }
  };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return { ctx, store };
}

test('dashboard cache round-trips large payloads across chunks and reads the sheet once', () => {
  const { ctx } = sandbox();
  const payload = { rows: Array.from({ length: 4000 }, (_, i) => ({ code: 'i.' + i, name: 'مهمة ' + i, x: crypto.randomBytes(60).toString('hex') })) };
  let reads = 0; const reader = () => { reads++; return payload; };
  const first = ctx.cachedDashboardRead_('t', false, reader);
  const second = ctx.cachedDashboardRead_('t', false, reader);
  assert.equal(reads, 1);
  assert.equal(JSON.stringify(second), JSON.stringify(first));
});

test('writes and fresh requests bypass the cached copy', () => {
  const { ctx } = sandbox();
  let reads = 0; const reader = () => ({ n: ++reads });
  ctx.cachedDashboardRead_('t', false, reader);
  ctx.invalidateDashboardCache_();
  assert.equal(ctx.cachedDashboardRead_('t', false, reader).n, 2);
  assert.equal(ctx.cachedDashboardRead_('t', true, reader).n, 3);
  assert.match(src, /function onEdit\(e\) \{\n[^\n]*\n  try \{ invalidateDashboardCache_\(\); \}/);
  assert.match(src, /DASHBOARD_READ_ONLY_ACTIONS\.indexOf\(action\) === -1[^\n]*invalidateDashboardCache_\(\)/);
});

test('login and session can return the cached home without reading Sheets', () => {
  assert.match(src, /buildDashboardHomeData_\(safeUser_\(user\), \{ cacheOnly: true \}\)/);
  assert.match(src, /buildDashboardHomeData_\(session, \{ cacheOnly: true \}\)/);
  assert.match(src, /if \(options\.cacheOnly\) return null;/);
});
