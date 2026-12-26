// The service worker, run against stand-ins: what it stores, and what an update deletes.
// No dependency: node --test scripts/tests/sw.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root = new URL('../../', import.meta.url);
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const VERSION = sw.match(/^const VERSION = '([^']+)';$/m)[1];

/** Runs one step of sw.js. `names` are the caches already on the origin. */
async function runWorker(type, names = []) {
  const handlers = {};
  const seen = { added: [], skipped: 0, names: new Set(names) };
  runInNewContext(sw, {
    self: { addEventListener: (name, fn) => { handlers[name] = fn; }, skipWaiting() { seen.skipped++; }, clients: { claim() {} } },
    caches: {
      open: async () => ({ addAll: async (requests) => { seen.added = requests; } }),
      keys: async () => [...seen.names],
      delete: async (name) => seen.names.delete(name)
    },
    Request: class { constructor(url, init) { this.url = url; this.cache = init?.cache; } }
  });
  let done;
  handlers[type]({ waitUntil: (p) => { done = p; } });
  await done;
  return seen;
}

test('a new version is filled from the server, with files that exist', async () => {
  const { added, skipped } = await runWorker('install');
  assert.equal(skipped, 1, 'the new version waits until every tab is closed');
  assert.ok(added.some((r) => r.url === './index.html'), 'the page is not stored');
  for (const r of added) {
    assert.equal(r.cache, 'reload', `${r.url ?? r} may come from the browser cache`);
    assert.ok(existsSync(new URL(r.url, root)), `sw.js stores missing ${r.url}`);
  }
});

/** Caches of the other projects on the same origin, and one with dp- inside its name. */
const OTHERS = [
  'flash-v8', 'racc-v5', 'fach-v5', 'arcade-v4', 'my-dp-v1',
  'deonto-flash-2026.09.07.3', 'physique-flash-v3', 'english-flash-v3'
];

test('an update deletes the old caches of this app and no other', async () => {
  assert.match(VERSION, /^dp-/, 'the next update finds this cache by its prefix');
  const { names } = await runWorker('activate', [...OTHERS, 'dp-v1', 'dp-v3', VERSION]);
  assert.deepEqual([...names], [...OTHERS, VERSION]);
});
