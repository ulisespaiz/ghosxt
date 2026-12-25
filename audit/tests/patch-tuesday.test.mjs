/* Tests for assets/js/patch-tuesday.js: which post the banner links to.

     node --test audit/tests/*.mjs

   The first half cuts out the part between the two REPORT marks, which touches
   no page. The second half runs the whole file, source and .min copy, against a
   stand-in page and looks at the answer it keeps in sessionStorage. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

process.env.TZ = 'America/Los_Angeles';

const JS = new URL('../../assets/js/', import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, JS), 'utf8');
const cut = read('patch-tuesday.js').match(/\/\/ REPORT BEGINS([\s\S]*?)\/\/ REPORT ENDS/);
assert.ok(cut, 'patch-tuesday.js has its REPORT BEGINS and REPORT ENDS marks');
const choose = new Function(cut[1] + '; return choose;')();

const post = (slug, date, title = slug) => ({ path: '/blog/' + slug, title, date });
const REPORT = post('january-2027-patch-tuesday-zero-day-smb', 'Tue, 12 Jan 2027 00:00:00 +0000');
const DECEMBER = post('december-2026-patch-tuesday-exchange-zero-day-smb', 'Tue, 08 Dec 2026 00:00:00 +0000');
const RECAP = post('december-2026-patch-tuesday-recap', 'Fri, 01 Jan 2027 00:00:00 +0000');
const EXPLAINER = post('what-is-patch-tuesday', 'Mon, 04 Jan 2027 00:00:00 +0000');
const FOLLOW = post('january-2027-patch-tuesday-follow-up', 'Wed, 13 Jan 2027 00:00:00 +0000');
const tuesday = () => new Date(2027, 0, 12);
const chosen = (posts, preview = false, from = tuesday()) => (choose(posts, from, preview) || {}).path || null;

test('this month\'s report, wherever it sits in the feed', () => {
  assert.equal(chosen([REPORT, DECEMBER]), REPORT.path);
  assert.equal(chosen([DECEMBER, REPORT]), REPORT.path);
  assert.equal(chosen([{ ...REPORT, path: REPORT.path + '.html' }]), REPORT.path + '.html');
});

test('the wrong posts are never chosen', () => {
  for (const wrong of [RECAP, EXPLAINER, DECEMBER]) assert.equal(chosen([wrong]), null, wrong.path);
  assert.equal(chosen([FOLLOW, RECAP, EXPLAINER, REPORT, DECEMBER]), REPORT.path);
  for (const slug of ['january-2026-patch-tuesday-x', 'january-2027-patch-tuesdays', 'our-january-2027-patch-tuesday', 'january-2027-patch-tuesday/x']) {
    assert.equal(chosen([post(slug, REPORT.date)]), null, slug);
  }
  assert.equal(chosen([{ ...REPORT, path: '/case-studies/january-2027-patch-tuesday' }]), null);
});

test('not before the Tuesday', () => {
  assert.equal(chosen([{ ...REPORT, date: 'Mon, 11 Jan 2027 00:00:00 +0000' }]), null);
});

test('two in one month: the first published', () => {
  assert.equal(chosen([FOLLOW, REPORT]), REPORT.path);
  assert.equal(chosen([REPORT, FOLLOW]), REPORT.path);
});

test('the day is read in UTC, for visitors in Honolulu and in Auckland', () => {
  try {
    for (const zone of ['Pacific/Honolulu', 'Pacific/Auckland']) {
      process.env.TZ = zone;
      assert.equal(chosen([REPORT]), REPORT.path, zone);
      assert.equal(chosen([{ ...REPORT, date: 'Mon, 11 Jan 2027 00:00:00 +0000' }]), null, zone);
    }
  } finally {
    process.env.TZ = 'America/Los_Angeles';
  }
});

test('junk dates and missing titles are skipped', () => {
  for (const date of ['', 'soon', undefined, 'Tue, 99 Jan 2027']) assert.equal(chosen([{ ...REPORT, date }], true), null, String(date));
  assert.equal(chosen([{ ...REPORT, title: '' }]), null);
  assert.equal(chosen([{ ...FOLLOW, date: 'soon' }, REPORT]), REPORT.path);
  assert.equal(chosen([]), null);
});

test('the newest report as a stand-in, only with the preview flag', () => {
  const march = new Date(2027, 2, 25);
  const feed = [EXPLAINER, post('spring-patch-tuesday', 'Mon, 01 Mar 2027 00:00:00 +0000'), DECEMBER, REPORT];
  assert.equal(chosen(feed, false, march), null);
  assert.equal(chosen(feed, true, march), REPORT.path);
  assert.equal(chosen([EXPLAINER], true, march), null);
});

/* ------ How long the banner may stand in the strip by itself ------ */

const two = read('patch-tuesday.js').match(/\/\/ ALONE BEGINS([\s\S]*?)\/\/ ALONE ENDS/);
assert.ok(two, 'patch-tuesday.js has its ALONE BEGINS and ALONE ENDS marks');
const { aloneEnds, mayStandAlone } = new Function(two[1] + '; return { aloneEnds, mayStandAlone };')();

test('alone on Patch Tuesday and the day after, not from Thursday 00:00', () => {
  const from = tuesday();
  assert.equal(mayStandAlone(+new Date(2027, 0, 12, 0, 0, 0), from), true);
  assert.equal(mayStandAlone(+new Date(2027, 0, 13, 23, 59, 59, 999), from), true);
  assert.equal(mayStandAlone(+new Date(2027, 0, 14, 0, 0, 0), from), false);
  assert.equal(mayStandAlone(+new Date(2027, 0, 15, 12), from), false);
});

test('two calendar days, also in a week when the clocks change', () => {
  try {
    // No real second Tuesday holds a change in these zones, so take the days
    // around one: 47 and 49 hours in California, and Santiago, where a day
    // starts at 01:00.
    for (const [zone, month, day, hours] of [
      ['America/Los_Angeles', 2, 13, 47],
      ['America/Los_Angeles', 10, 6, 49],
      ['America/Santiago', 8, 4, 47],
    ]) {
      process.env.TZ = zone;
      const from = new Date(2027, month, day);
      const end = new Date(2027, month, day + 2);
      assert.equal(aloneEnds(from), +end, zone + ' ' + month);
      assert.equal((end - from) / 36e5, hours, zone + ' ' + month);
      assert.equal(mayStandAlone(+end - 1, from), true);
      assert.equal(mayStandAlone(+end, from), false);
    }
  } finally {
    process.env.TZ = 'America/Los_Angeles';
  }
});

/* ------ The whole file, as a page runs it ------ */

// What the tab keeps after one visit. The stand-in page has no <main>, so
// nothing is drawn.
const kept = async (file, answer) => {
  const store = {};
  const later = [];
  const now = +new Date(2027, 0, 12, 10);
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const items = [FOLLOW, RECAP, REPORT].map((one) => {
    const fields = { link: 'https://ghosxt.com' + one.path, title: one.title, pubDate: one.date };
    return { querySelector: (name) => ({ textContent: fields[name] }) };
  });
  vm.runInNewContext(read(file), {
    Date: FakeDate,
    URL,
    AbortController,
    DOMParser: class {
      parseFromString() {
        return { querySelector: (name) => (name === 'channel' ? {} : null), querySelectorAll: () => items };
      }
    },
    document: {
      currentScript: { dataset: { from: String(+tuesday()), until: String(+new Date(2027, 0, 16)) } },
      querySelector: () => null,
    },
    location: { origin: 'https://ghosxt.com', pathname: '/' },
    sessionStorage: { getItem: (key) => store[key] || null, setItem: (key, value) => { store[key] = value; } },
    fetch: async () => answer,
    setTimeout: (fn, ms) => ms === 0 && later.push(fn),
    clearTimeout() {},
  });
  await new Promise((done) => setImmediate(done));
  later.forEach((fn) => fn());
  return { now, value: JSON.parse(store['patch-tuesday-report']) };
};

for (const file of ['patch-tuesday.js', 'patch-tuesday.min.js']) {
  test(file + ' keeps the report it found', async () => {
    const { value } = await kept(file, { ok: true, text: async () => '' });
    assert.deepEqual(value, { month: '2027-0', path: REPORT.path, title: REPORT.title });
  });

  test(file + ' leaves a failed feed alone for ten minutes', async () => {
    const { now, value } = await kept(file, { ok: false });
    assert.deepEqual(value, { month: '2027-0', again: now + 6e5 });
  });
}
