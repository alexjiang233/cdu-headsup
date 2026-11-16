const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const site = process.argv[2] || path.join(root, 'work', 'product-polish-2026-11-15', 'phase3', 'deploy', 'site');
const bundle = fs.readFileSync(path.join(site, 'assets', 'api.js'), 'utf8');
const context = {
  CDU_STATIC_NOW: '2026-11-16T12:00:00+08:00',
  document: { baseURI: `file:///${path.join(site, 'index.html').replace(/\\/g, '/')}` },
  URL, URLSearchParams, Intl, Date, Map, Set, Object, Array, String, Number, Math, Promise, Error,
  fetch: async (url) => {
    const pathname = new URL(url).pathname;
    const relative = decodeURIComponent(pathname.slice(pathname.indexOf('/data/') + 6));
    const file = path.join(site, 'data', relative);
    const exists = fs.existsSync(file);
    return { ok: exists, status: exists ? 200 : 404,
      json: async () => JSON.parse(fs.readFileSync(file, 'utf8')) };
  },
};
context.window = context;
vm.runInNewContext(bundle, context, { filename: 'phase3-static-api.js' });

(async () => {
  for (const kind of ['deadline', 'event']) {
    const [preview, full] = await Promise.all([
      context.CduApi.recentPreview(kind),
      context.CduApi.activities({ view: 'opportunities', opportunity_kind: kind, page: 1, page_size: 4 }),
    ]);
    assert.equal(preview.count, full.count, `${kind}: lightweight and full query counts`);
    const compact = (rows) => JSON.parse(JSON.stringify(rows.map((row) =>
      [row.id, row.selected_notice_id, row.opportunity])));
    assert.deepEqual(compact(preview.results), compact(full.results.slice(0, 4)),
      `${kind}: lightweight preview equals first four full-query records`);
  }
  console.log('Fixed-clock recent preview parity passed for deadline and event');
})().catch((error) => { console.error(error); process.exitCode = 1; });
