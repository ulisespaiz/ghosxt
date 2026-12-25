/* Tests for the season calendar at the end of assets/js/main.js.

     node --test audit/tests/*.mjs
     TZ=Europe/London node --test audit/tests/*.mjs   (any other time zone)

   main.js is a classic script with no exports. The first half of these tests
   cuts out the part between the two CALENDAR marks, which touches no page, and
   runs that. The second half runs the whole file, source and .min copy, against
   a stand-in page and looks at which script it adds. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HOME = process.env.TZ || 'America/Los_Angeles';
process.env.TZ = HOME;

const JS = new URL('../../assets/js/', import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, JS), 'utf8');
const cut = read('main.js').match(/\/\/ CALENDAR BEGINS([\s\S]*?)\/\/ CALENDAR ENDS/);
assert.ok(cut, 'main.js has its CALENDAR BEGINS and CALENDAR ENDS marks');
const { SEASONS, MOVES, whatsOn } = new Function(cut[1] + '; return { SEASONS, MOVES, whatsOn };')();

const pad = (n) => String(n).padStart(2, '0');
const day = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const at = (text) => new Date(text.includes('T') ? text : text + 'T12:00');
const visit = (now, more) => ({ now: at(now), path: '/', host: 'ghosxt.com', search: '', calm: false, saving: false, stopped: () => false, ...more });
const ids = (list, now, more) => whatsOn(list, visit(now, more)).map((entry) => entry.id);
const sample = (more) => ({ id: 'sample', slot: 'banner', file: 'sample', ...more });
// Every day from one date to another on which this one entry is on, at noon.
const daysOn = (entry, from, to) => {
  const found = [];
  for (const d = at(from); d <= at(to); d.setDate(d.getDate() + 1)) {
    if (whatsOn([entry], { ...visit(from), now: new Date(d) }).length) found.push(day(d));
  }
  return found;
};

/* ------ The real list ------ */

test('every line in the list can be read, and its file exists', () => {
  const KNOWN = ['id', 'on', 'year', 'days', 'slot', 'file', 'data', 'dates'];
  assert.equal(new Set(SEASONS.map((entry) => entry.id)).size, SEASONS.length, 'ids are unique');
  for (let i = 0; i < SEASONS.length; i += 1) {
    const entry = SEASONS[i];
    assert.ok(entry, 'line ' + i + ' is empty: look for a doubled comma');
    assert.match(entry.id, /^[a-z][a-z0-9-]*$/);
    assert.notEqual(entry.id, 'none', 'none is taken by ?season=none');
    assert.deepEqual(Object.keys(entry).filter((key) => !KNOWN.includes(key)), [], entry.id + ' has a word the calendar does not know');
    assert.equal(typeof MOVES[entry.slot], 'boolean', entry.id + ' has an unknown slot');
    // The preview finds the entry's next run, so it only answers for a rule that works.
    assert.deepEqual(ids([entry], '2026-12-01', { host: 'localhost', search: '?season=' + entry.id }), [entry.id], entry.id + ' has a date rule that never matches');
    for (const ending of ['.js', '.min.js']) assert.ok(fs.existsSync(new URL(entry.file + ending, JS)), entry.file + ending);
  }
});

test('the snow: every hour from December 2026 to January 2029', () => {
  const snow = SEASONS.filter((entry) => entry.id === 'snow');
  // Written out for each year: [first moment, start of the melt, first moment it is gone].
  const years = [2026, 2027, 2028].map((year) => [23, 26, 27].map((date) => new Date(year, 11, date).getTime()));
  const from = new Date(2026, 11, 1).getTime();
  const to = new Date(2029, 1, 1).getTime();
  let hours = 0;
  const on = [0, 0, 0];
  for (let t = from; t < to; t += 36e5) {
    const [entry] = whatsOn(snow, { ...visit('2026-12-01'), now: new Date(t) });
    const which = years.findIndex(([first, , gone]) => t >= first && t < gone);
    assert.equal(!!entry, which >= 0, new Date(t).toString());
    if (entry) {
      assert.deepEqual([entry.data.thaw, entry.until], years[which].slice(1));
      assert.deepEqual([entry.slot, entry.file], ['sky', 'snow']);
      on[which] += 1;
    }
    hours += 1;
  }
  assert.deepEqual(on, years.map(([first, , gone]) => (gone - first) / 36e5));
  // 793 days, give or take the hour a zone can gain or lose between the two ends.
  assert.equal(hours, Math.ceil((to - from) / 36e5));
  assert.ok(Math.abs(hours - 793 * 24) <= 1);
});

test('the snow: on at the first second, off after the last one', () => {
  for (const year of [2026, 2027, 2028]) {
    const snows = ['22T23:59:59', '23T00:00:00', '26T23:59:59', '27T00:00:00'].map((when) => ids(SEASONS, year + '-12-' + when).includes('snow'));
    assert.deepEqual(snows, [false, true, true, false], String(year));
  }
});

test('a line with "year" runs in that year only', () => {
  const entry = sample({ on: '12-23 to 12-26', year: 2027 });
  assert.deepEqual(daysOn(entry, '2026-01-01', '2029-01-31'), ['2027-12-23', '2027-12-24', '2027-12-25', '2027-12-26']);
});

test('the snow and a New Year effect never want the sky at the same hour', () => {
  const lines = [SEASONS.find((entry) => entry.id === 'snow'), sample({ on: '12-31 to 01-01', slot: 'sky' })];
  const hours = [0, 0];
  for (let t = new Date(2026, 11, 1).getTime(); t < new Date(2029, 1, 1).getTime(); t += 36e5) {
    // Each line on its own: together, the first would hide the second.
    const wanted = lines.map((entry) => whatsOn([entry], { ...visit('2026-12-01'), now: new Date(t) }).length);
    assert.ok(wanted[0] + wanted[1] < 2, new Date(t).toString());
    hours.forEach((_, i) => { hours[i] += wanted[i]; });
  }
  assert.deepEqual(hours, [3 * 96, 3 * 48], 'both were on, each in its own days');
});

test('nothing is on at the moment the screenshot job freezes the clock', () => {
  const tool = fs.readFileSync(new URL('../tools/screenshots.mjs', import.meta.url), 'utf8');
  const [, text] = tool.match(/const CLOCK_START_MS = Date\.parse\('([^']+)'\)/) || [];
  const frozen = Date.parse(text);
  assert.ok(frozen, 'CLOCK_START_MS = Date.parse(\'...\') was not found in audit/tools/screenshots.mjs. If it was rewritten, update this test to read it.');
  // A day either side, because the runner's time zone decides what day it is.
  for (const entry of SEASONS) {
    for (let hour = -24; hour <= 24; hour += 1) {
      const on = whatsOn([entry], { ...visit('2026-03-03', { host: '127.0.0.1' }), now: new Date(frozen + hour * 36e5) });
      assert.equal(on.length, 0, 'The "' + entry.id + '" entry is on within a day of ' + text + ', the date every CI screenshot is taken at, so it would show up in all of them. '
        + 'Change CLOCK_START_MS in audit/tools/screenshots.mjs to a date when nothing in SEASONS (assets/js/main.js) is on, then run this test again.');
    }
  }
});

/* ------ Date rules ------ */

test('a fixed day', () => {
  assert.deepEqual(daysOn(sample({ on: '12-31' }), '2026-01-01', '2028-12-31'), ['2026-12-31', '2027-12-31', '2028-12-31']);
  assert.deepEqual(daysOn(sample({ on: '12-31', year: 2027 }), '2026-01-01', '2028-12-31'), ['2027-12-31']);
  assert.deepEqual(daysOn(sample({ on: '07-03', days: 2 }), '2026-01-01', '2026-12-31'), ['2026-07-03', '2026-07-04']);
});

test('a range that crosses New Year', () => {
  const entry = sample({ on: '12-31 to 01-01' });
  assert.deepEqual(daysOn(entry, '2026-01-01', '2028-01-31'), ['2026-01-01', '2026-12-31', '2027-01-01', '2027-12-31', '2028-01-01']);
  assert.deepEqual([ids([entry], '2026-12-30T23:59:59').length, ids([entry], '2026-12-31T00:00').length, ids([entry], '2027-01-01T23:59:59').length, ids([entry], '2027-01-02T00:00').length], [0, 1, 1, 0]);
  // One year only: the year it starts in.
  assert.deepEqual(daysOn({ ...entry, year: 2026 }, '2026-01-01', '2028-01-31'), ['2026-12-31', '2027-01-01']);
});

test('a whole month', () => {
  const days = daysOn(sample({ on: 'all of October' }), '2026-01-01', '2027-12-31');
  assert.deepEqual([days.length, days[0], days[30], days[31], days[61]], [62, '2026-10-01', '2026-10-31', '2027-10-01', '2027-10-31']);
  assert.equal(daysOn(sample({ on: 'all of February' }), '2028-01-01', '2028-12-31').length, 29);
  assert.equal(daysOn(sample({ on: 'all of December' }), '2026-01-01', '2026-12-31').length, 31);
});

// Written out from a printed calendar's Tuesday column (Python's calendar module).
const SECOND_TUESDAYS = `
  2026-12-08 2027-01-12 2027-02-09 2027-03-09 2027-04-13 2027-05-11
  2027-06-08 2027-07-13 2027-08-10 2027-09-14 2027-10-12 2027-11-09
  2027-12-14 2028-01-11 2028-02-08 2028-03-14 2028-04-11 2028-05-09
  2028-06-13 2028-07-11 2028-08-08 2028-09-12 2028-10-10 2028-11-14
  2028-12-12 2029-01-09 2029-02-13 2029-03-13 2029-04-10 2029-05-08
  2029-06-12 2029-07-10 2029-08-14 2029-09-11 2029-10-09 2029-11-13
`.trim().split(/\s+/);

test('second Tuesday, 36 months against a list of real dates', () => {
  assert.equal(SECOND_TUESDAYS.length, 36);
  assert.deepEqual(daysOn(sample({ on: 'second Tuesday' }), '2026-12-01', '2029-11-30'), SECOND_TUESDAYS);
});

test('second Tuesday and the three days after', () => {
  const wanted = SECOND_TUESDAYS.flatMap((text) => [0, 1, 2, 3].map((plus) => {
    const d = at(text);
    d.setDate(d.getDate() + plus);
    return day(d);
  }));
  assert.deepEqual(daysOn(sample({ on: 'second Tuesday', days: 4 }), '2026-12-01', '2029-11-30'), wanted);
});

test('a weekday of one month', () => {
  assert.deepEqual(daysOn(sample({ on: 'first Thursday of May' }), '2026-01-01', '2028-12-31'), ['2026-05-07', '2027-05-06', '2028-05-04']);
  assert.deepEqual(daysOn(sample({ on: 'fourth Thursday of November' }), '2026-01-01', '2028-12-31'), ['2026-11-26', '2027-11-25', '2028-11-23']);
});

test('a weekday rule that runs over the end of its month', () => {
  assert.deepEqual(daysOn(sample({ on: 'fourth Tuesday of December', days: 5 }), '2027-12-01', '2028-01-31'), ['2027-12-28', '2027-12-29', '2027-12-30', '2027-12-31', '2028-01-01']);
});

test('leap years', () => {
  assert.deepEqual(daysOn(sample({ on: '02-29' }), '2026-01-01', '2032-12-31'), ['2028-02-29', '2032-02-29']);
  assert.deepEqual(daysOn(sample({ on: '02-28 to 02-29' }), '2027-01-01', '2028-12-31'), ['2027-02-28', '2028-02-28', '2028-02-29']);
  assert.deepEqual(daysOn(sample({ on: '02-28 to 03-01' }), '2027-01-01', '2028-12-31'), ['2027-02-28', '2027-03-01', '2028-02-28', '2028-02-29', '2028-03-01']);
});

test('days are calendar days, also when the clocks change', () => {
  // 2027-03-14 has 23 hours and 2027-11-07 has 25 in California.
  for (const [on, start, end] of [['03-14', '2027-03-14', '2027-03-15'], ['11-07', '2027-11-07', '2027-11-08']]) {
    const [entry] = whatsOn([sample({ on, days: 1, dates: { mark: 1 } })], visit(start));
    assert.deepEqual([entry.data.mark, entry.until], [+at(start + 'T00:00'), +at(end + 'T00:00')]);
  }
});

test('the visitor\'s own clock decides', () => {
  try {
    for (const zone of ['Pacific/Auckland', 'Pacific/Honolulu', 'Asia/Kolkata']) {
      process.env.TZ = zone;
      assert.deepEqual(['2026-12-22T23:59', '2026-12-23T00:00', '2026-12-26T23:59', '2026-12-27T00:00'].map((now) => ids(SEASONS, now).includes('snow')), [false, true, true, false], zone);
    }
  } finally {
    process.env.TZ = HOME;
  }
});

test('a day without a midnight starts at 01:00', () => {
  try {
    process.env.TZ = 'America/Havana';
    // Cuba's clocks went from 00:00 to 01:00 on this day.
    const one = new Date(2013, 2, 10, 1).getTime();
    assert.equal(new Date(one - 1).getDate(), 9, 'this day has no midnight');
    const entry = sample({ on: '03-10', dates: { mark: 1 } });
    assert.deepEqual(whatsOn([entry], { ...visit('2013-03-10'), now: new Date(one - 1) }), []);
    const [first] = whatsOn([entry], { ...visit('2013-03-10'), now: new Date(one) });
    assert.deepEqual([first.data.mark, first.until], [one, new Date(2013, 2, 11).getTime()]);
    // A run that ends the day before is over at that same moment.
    const [before] = whatsOn([sample({ on: '03-09' })], { ...visit('2013-03-10'), now: new Date(one - 1) });
    assert.equal(before.until, one);
  } finally {
    process.env.TZ = HOME;
  }
});

test('long runs are seen on their last day, and a run of 90 days is refused', () => {
  const last = (on, days, date) => {
    const entry = sample({ on, days });
    assert.deepEqual(daysOn(entry, date, date), [date], on);
    const next = at(date);
    next.setDate(next.getDate() + 1);
    assert.deepEqual(daysOn(entry, day(next), day(next)), [], on);
  };
  last('12-01 to 01-30', undefined, '2027-01-30'); // 61 days
  last('01-01 to 03-30', undefined, '2027-03-30'); // 89 days
  last('01-31 to 04-29', undefined, '2027-04-29'); // 89 days, three months back
  assert.deepEqual(daysOn(sample({ on: '09-01', days: 90 }), '2027-08-31', '2027-12-31'), []);
});

test('a range that starts and ends on the same day', () => {
  assert.deepEqual(daysOn(sample({ on: '12-25 to 12-25' }), '2026-01-01', '2027-12-31'), ['2026-12-25', '2027-12-25']);
});

test('extra spaces in a rule do no harm', () => {
  for (const [on, date] of [[' 12-31 ', '2026-12-31'], ['12-23  to 12-26', '2026-12-26'], ['second  Tuesday ', '2026-12-08'], ['all of  October', '2026-10-31']]) {
    assert.deepEqual(daysOn(sample({ on }), date, date), [date], on);
  }
});

test('the effect gets its fixed values', () => {
  const [entry] = whatsOn([sample({ on: '12-31', data: { words: 'hi' }, dates: { next: 2 } })], visit('2026-12-31'));
  assert.deepEqual(entry.data, { words: 'hi', next: +new Date(2027, 0, 1) });
});

/* ------ Slots and guards ------ */

const SKY = { id: 'sky-one', on: '12-31', slot: 'sky', file: 'a' };
const SKY_TWO = { id: 'sky-two', on: 'all of December', slot: 'sky', file: 'b' };
const BANNER = { id: 'line', on: '12-31', slot: 'banner', file: 'c' };

test('one per slot, and the first in the list wins', () => {
  assert.deepEqual(ids([SKY, SKY_TWO, BANNER], '2026-12-31'), ['sky-one', 'line']);
  assert.deepEqual(ids([SKY_TWO, SKY, BANNER], '2026-12-31'), ['sky-two', 'line']);
  assert.deepEqual(ids([SKY, SKY_TWO, BANNER], '2026-12-30'), ['sky-two']);
});

test('reduced motion: nothing in the sky, a still banner is fine', () => {
  assert.deepEqual(ids([SKY, BANNER], '2026-12-31', { calm: true }), ['line']);
});

test('data saver and pages about ransomware: nothing at all', () => {
  assert.deepEqual(ids([SKY, BANNER], '2026-12-31', { saving: true }), []);
  for (const path of ['/ransomware-recovery', '/ransomware-recovery.html', '/blog/what-ransomware-costs']) {
    assert.deepEqual(ids([SKY, BANNER], '2026-12-31', { path }), []);
  }
});

test('stopped: that one stays off, and the next in line does not take its place', () => {
  assert.deepEqual(ids([SKY, SKY_TWO, BANNER], '2026-12-31', { stopped: (id) => id === 'sky-one' }), ['line']);
});

/* ------ The preview: ?season=<id> ------ */

const PREVIEW = ['localhost', '127.0.0.1', 'a1b2-ghosxt.example.dev', 'preview.ghosxt.com', 'ghosxt.com.example.dev', 'notghosxt.com', 'ghosxtxcom'];
const LIVE = ['ghosxt.com', 'www.ghosxt.com', 'GHOSXT.com', 'WWW.Ghosxt.Com', 'ghosxt.com.', 'www.ghosxt.com.'];

test('preview hosts can ask for one entry, or none, on any day', () => {
  for (const host of PREVIEW) {
    assert.deepEqual(ids([SKY, SKY_TWO, BANNER], '2027-06-01', { host, search: '?season=sky-two' }), ['sky-two'], host);
    assert.deepEqual(ids([SKY, BANNER], '2026-12-31', { host, search: '?a=1&season=none' }), [], host);
    // Not in the list: as if it was not there.
    for (const search of ['?season=nope', '?season=', '?season=SKY-ONE', '?season=__proto__']) {
      assert.deepEqual(ids([SKY, BANNER], '2026-12-31', { host, search }), ['sky-one', 'line'], search);
      assert.deepEqual(ids([SKY, BANNER], '2027-06-01', { host, search }), [], search);
    }
  }
});

test('the live site ignores it', () => {
  for (const host of LIVE) {
    assert.deepEqual(ids([SKY, BANNER], '2027-06-01', { host, search: '?season=sky-one' }), [], host);
    assert.deepEqual(ids([SKY, BANNER], '2026-12-31', { host, search: '?season=none' }), ['sky-one', 'line'], host);
  }
});

test('a preview is the first day, and keeps its length', () => {
  const more = { host: 'localhost', search: '?season=snow' };
  // Before, during and after its real dates, and in a later year.
  for (const now of ['2026-07-04', '2026-12-25', '2026-12-30', '2031-02-10']) {
    const [entry] = whatsOn(SEASONS, visit(now, more));
    const midnight = (plus) => +new Date(at(now).getFullYear(), at(now).getMonth(), at(now).getDate() + plus);
    assert.deepEqual([entry.data.thaw, entry.until], [midnight(3), midnight(4)], now);
  }
  // 31 days, one of them an hour short where the clocks change in March.
  const [march] = whatsOn([sample({ on: 'all of March' })], visit('2026-07-04', { host: 'localhost', search: '?season=sample' }));
  assert.equal(march.until, +new Date(2026, 6, 35));
  const [leap] = whatsOn([sample({ on: '02-29' })], visit('2026-07-04', { host: 'localhost', search: '?season=sample' }));
  assert.equal(leap.until, +at('2026-07-05T00:00'));
});

test('an effect is told when it is a preview, and only then', () => {
  const [asked] = whatsOn(SEASONS, visit('2026-12-24', { host: 'localhost', search: '?season=snow' }));
  assert.equal(asked.data.preview, 1);
  for (const more of [{ host: 'localhost' }, { host: 'localhost', search: '?season=nope' }, { search: '?season=snow' }]) {
    const [entry] = whatsOn(SEASONS, visit('2026-12-24', more));
    assert.equal('preview' in entry.data, false);
  }
});

test('the guards still apply to a preview', () => {
  const more = { host: 'localhost', search: '?season=sky-one' };
  assert.deepEqual(ids([SKY], '2027-06-01', { ...more, calm: true }), []);
  assert.deepEqual(ids([SKY], '2027-06-01', { ...more, saving: true }), []);
  assert.deepEqual(ids([SKY], '2027-06-01', { ...more, path: '/ransomware-recovery' }), []);
  assert.deepEqual(ids([SKY], '2027-06-01', { ...more, stopped: () => true }), []);
});

/* ------ Mistakes ------ */

const BAD = [
  null, undefined, 7, 'snow', {}, { id: 'x' },
  sample({ on: undefined }), sample({ on: 12 }), sample({ on: '' }), sample({ on: 'someday' }),
  sample({ on: '13-01' }), sample({ on: '12-32' }), sample({ on: '04-31' }), sample({ on: '12/31' }), sample({ on: '12-1' }),
  sample({ on: '12-31 to' }), sample({ on: '12-31 to 13-01' }), sample({ on: '2026-12-31' }),
  // End before start: read as crossing New Year, that would be nearly all year.
  sample({ on: '12-26 to 12-23' }),
  sample({ on: 'all of Octember' }), sample({ on: 'October' }),
  sample({ on: 'second Teusday' }), sample({ on: 'sixth Tuesday' }), sample({ on: 'second Tuesday of Mai' }),
  sample({ on: '12-31', days: 0 }), sample({ on: '12-31', days: -3 }), sample({ on: '12-31', days: 'four' }), sample({ on: '12-31', days: 4000 }),
  sample({ on: '12-31', days: 1.5 }), sample({ on: '12-31', days: '' }), sample({ on: '12-31', days: null }),
  sample({ on: '12-31', dates: { thaw: 'four' } }), sample({ on: '12-31', dates: { thaw: 0 } }), sample({ on: '12-31', dates: { thaw: 1.5 } }),
  sample({ on: '12-31', dates: { good: 1, thaw: undefined } }),
  sample({ on: '12-31', year: 'soon' }), sample({ on: '12-31', slot: 'floor' }), sample({ on: '12-31', slot: undefined }),
  sample({ on: '12-31', slot: 'toString' }), sample({ on: '12-31', file: undefined }), sample({ on: '12-31', id: undefined }),
];

test('a bad line is skipped and never breaks the good ones', () => {
  for (const bad of BAD) {
    for (let month = 1; month <= 12; month += 1) {
      for (const date of ['01', '12', '28']) assert.deepEqual(ids([bad], '2026-' + pad(month) + '-' + date), [], JSON.stringify(bad));
    }
    for (const now of ['2026-12-31', '2027-01-01', '2027-02-01']) assert.deepEqual(ids([bad], now), [], JSON.stringify(bad));
    assert.deepEqual(ids([bad, SKY, BANNER], '2026-12-31'), ['sky-one', 'line'], JSON.stringify(bad));
    assert.deepEqual(ids([bad, SKY], '2027-06-01', { host: 'localhost', search: '?season=sky-one' }), ['sky-one'], JSON.stringify(bad));
    assert.doesNotThrow(() => ids([bad], '2027-06-01', { host: 'localhost', search: '?season=sample' }));
  }
});

test('a number typed with quotes still counts as a number', () => {
  assert.deepEqual(daysOn(sample({ on: '12-31', days: '2', year: '2026' }), '2026-01-01', '2028-01-31'), ['2026-12-31', '2027-01-01']);
});

test('a clock set to another age', () => {
  for (const now of ['1970-01-01', '1969-12-31', '2099-12-22']) assert.deepEqual(ids(SEASONS, now).includes('snow'), false);
  for (const now of ['1969-12-24', '2099-12-24']) assert.deepEqual(ids(SEASONS, now).includes('snow'), true);
  assert.deepEqual(ids([SKY], '2099-12-31'), ['sky-one']);
  assert.deepEqual(whatsOn([SKY], { ...visit('2026-12-31'), now: new Date(NaN) }), []);
});

/* ------ The whole file, as a page runs it ------ */

const visitPage = (file, now, more = {}) => {
  const added = [];
  const onLoad = [];
  const RealDate = Date;
  const clock = { now: +at(now) };
  const listeners = [];
  class FakeDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [clock.now])); }
    static now() { return clock.now; }
  }
  const store = { ...more.store };
  const page = {
    Date: FakeDate,
    URLSearchParams,
    console: { log() {}, warn() {} },
    navigator: { connection: { saveData: !!more.saving } },
    location: { pathname: '/', hostname: 'ghosxt.com', search: '', ...more.location },
    matchMedia: () => ({ matches: !!more.calm }),
    sessionStorage: {
      getItem: (key) => {
        if (more.blocked) throw new Error('blocked');
        return key in store ? store[key] : null;
      },
    },
    addEventListener: (type, fn) => type === 'load' && onLoad.push(fn),
    document: {
      readyState: 'loading',
      currentScript: more.noScript ? null : { src: 'https://ghosxt.com/assets/js/' + file + '?v=2026-12-24a' },
      addEventListener() {},
      // A browser refuses the same names in dataset.
      createElement: () => ({
        dataset: new Proxy({}, {
          set(data, name, value) {
            if (/-[a-z]/.test(name)) throw new SyntaxError(name + ' is not a valid name');
            data[name] = String(value);
            return true;
          },
        }),
        addEventListener: (type, fn) => type === 'error' && listeners.push(fn),
      }),
      head: { appendChild: (node) => added.push(node) },
    },
  };
  page.window = page;
  Object.assign(page, more.page);
  const list = /const SEASONS ?= ?\[/;
  assert.match(read(file), list);
  vm.runInNewContext(read(file).replace(list, (start) => start + (more.lines || '')), page);
  assert.equal(added.length, 0, 'nothing is added before the load event');
  onLoad.forEach((fn) => fn());
  return { added: added.map((node) => ({ src: node.src, data: { ...node.dataset } })), page, clock, store, fail: () => listeners.forEach((fn) => fn()) };
};

for (const file of ['main.js', 'main.min.js']) {
  const ending = file.replace('main', '');

  test(file + ' adds snow' + ending + ' with its two times', () => {
    for (const year of [2026, 2027]) {
      assert.deepEqual(visitPage(file, year + '-12-24').added, [{
        src: 'https://ghosxt.com/assets/js/snow' + ending + '?v=2026-12-24a',
        data: { thaw: String(+new Date(year, 11, 26)), until: String(+new Date(year, 11, 27)) },
      }]);
    }
    const { page, clock, store } = visitPage(file, '2026-12-24');
    // What is in the sky: the snow, until it is stopped or over.
    assert.equal(page.ghosxtSeason('sky'), 'snow');
    assert.equal(page.ghosxtSeason('banner'), null);
    store.snow = 'off';
    assert.equal(page.ghosxtSeason('sky'), null);
    delete store.snow;
    clock.now = +new Date(2026, 11, 27);
    assert.equal(page.ghosxtSeason('sky'), null);
  });

  test(file + ' adds no snow when a guard says no', () => {
    const none = (now, more) => {
      const { added, page } = visitPage(file, now, more);
      assert.deepEqual(added.filter((node) => /snow/.test(node.src)), []);
      assert.equal(page.ghosxtSeason('sky') === 'snow', false);
    };
    none('2026-12-22');
    none('2026-12-27');
    none('2027-12-22');
    none('2027-12-27');
    none('2026-12-24', { calm: true });
    none('2026-12-24', { saving: true });
    none('2026-12-24', { store: { snow: 'off' } });
    none('2026-12-24', { location: { pathname: '/ransomware-recovery' } });
    none('2027-06-01', { location: { search: '?season=snow' } });
  });

  test(file + ' tells the effect it is a preview', () => {
    const { added } = visitPage(file, '2027-06-01', { location: { hostname: 'localhost', search: '?season=snow' } });
    assert.equal(added[0].data.preview, '1');
  });

  test(file + ' knows a file did not load', () => {
    const { page, fail } = visitPage(file, '2026-12-24');
    assert.equal(page.ghosxtSeason('sky'), 'snow');
    fail();
    assert.equal(page.ghosxtSeason('sky'), null);
  });

  test(file + ' skips a data name that cannot be an attribute, and goes on', () => {
    const lines = "{ id: 'x', on: '12-24', slot: 'banner', file: 'x', data: { 'a-b': 1 } },";
    const { added, page } = visitPage(file, '2026-12-24', { lines });
    assert.deepEqual(added.map((node) => /snow/.test(node.src)), [true]);
    assert.deepEqual([page.ghosxtSeason('banner'), page.ghosxtSeason('sky')], [null, 'snow']);
  });

  test(file + ' stays quiet when it cannot tell its own address or the calendar fails', () => {
    // No currentScript, and a browser without URLSearchParams.
    for (const more of [{ noScript: true }, { location: { hostname: 'localhost' }, page: { URLSearchParams: undefined } }]) {
      const { added, page } = visitPage(file, '2026-12-24', more);
      assert.deepEqual(added, []);
      assert.equal(page.ghosxtSeason('sky'), null);
    }
  });

  test(file + ' still snows when storage is blocked', () => {
    assert.equal(visitPage(file, '2026-12-24', { blocked: true }).added.length, 1);
  });
}

/* ------ The Patch Tuesday banner ------ */

test('patch tuesday: that Tuesday to that Friday, each of 24 months', () => {
  const line = SEASONS.filter((entry) => entry.id === 'patch-tuesday');
  assert.equal(line.length, 1);
  assert.deepEqual([line[0].slot, line[0].file, MOVES[line[0].slot]], ['banner', 'patch-tuesday', false]);
  for (const tuesday of SECOND_TUESDAYS.slice(0, 24)) {
    const midnight = (more) => {
      const d = at(tuesday + 'T00:00');
      d.setDate(d.getDate() + more);
      return d;
    };
    const on = (moment) => whatsOn(line, { ...visit('2026-12-01'), now: moment });
    assert.equal(on(new Date(midnight(-1).getTime() + 12 * 36e5)).length, 0, 'the Monday before ' + tuesday);
    assert.equal(on(new Date(midnight(0) - 1)).length, 0, 'the last moment of Monday ' + tuesday);
    for (let i = 0; i < 4; i += 1) {
      for (const moment of [midnight(i), new Date(midnight(i + 1) - 1)]) {
        const [entry] = on(moment);
        assert.ok(entry, moment.toString());
        assert.deepEqual([entry.data.from, entry.until], [+midnight(0), +midnight(4)], moment.toString());
      }
    }
    assert.equal(midnight(4).getDay(), 6);
    assert.equal(on(midnight(4)).length, 0, 'Saturday after ' + tuesday);
  }
});

for (const file of ['main.js', 'main.min.js']) {
  test(file + ' adds the patch tuesday file with its two times', () => {
    const ending = file.replace('main', '');
    const { added, page } = visitPage(file, '2027-01-12');
    assert.deepEqual(added, [{
      src: 'https://ghosxt.com/assets/js/patch-tuesday' + ending + '?v=2026-12-24a',
      data: { from: String(+new Date(2027, 0, 12)), until: String(+new Date(2027, 0, 16)) },
    }]);
    assert.equal(page.ghosxtSeason('banner'), 'patch-tuesday');
    assert.deepEqual(visitPage(file, '2027-01-11').added, []);
    assert.deepEqual(visitPage(file, '2027-01-16').added, []);
    assert.deepEqual(visitPage(file, '2027-01-12', { store: { 'patch-tuesday': 'off' } }).added, []);
    assert.deepEqual(visitPage(file, '2027-01-12', { location: { pathname: '/ransomware-recovery' } }).added, []);
    // Still text, so reduced motion still gets it.
    assert.equal(visitPage(file, '2027-01-12', { calm: true }).added.length, 1);
  });
}

/* ------ New Year's Eve ------ */

test('new year: December 31 00:00 to January 1 23:59, three years running', () => {
  for (const year of [2026, 2027, 2028]) {
    const on = (now) => whatsOn(SEASONS, visit(now)).find((entry) => entry.id === 'new-year');
    assert.equal(on(year + '-12-30T23:59:59'), undefined);
    assert.equal(on((year + 1) + '-01-02T00:00:00'), undefined);
    for (const now of [year + '-12-31T00:00:00', year + '-12-31T23:59:59', (year + 1) + '-01-01T00:00:00', (year + 1) + '-01-01T23:59:59']) {
      const entry = on(now);
      assert.ok(entry, now);
      assert.deepEqual([entry.slot, entry.file], ['sky', 'newyear'], now);
      assert.deepEqual([entry.data.midnight, entry.until], [+new Date(year + 1, 0, 1), +new Date(year + 1, 0, 2)], now);
    }
  }
});

test('new year: it has the sky to itself', () => {
  for (const now of ['2026-12-31T10:00', '2027-01-01T10:00']) {
    assert.deepEqual(whatsOn(SEASONS, visit(now)).filter((entry) => entry.slot === 'sky').map((entry) => entry.id), ['new-year'], now);
  }
});

for (const file of ['main.js', 'main.min.js']) {
  test(file + ' adds newyear with midnight and its end', () => {
    const { added, page, store } = visitPage(file, '2026-12-31');
    assert.deepEqual(added, [{
      src: 'https://ghosxt.com/assets/js/newyear' + file.replace('main', '') + '?v=2026-12-24a',
      data: { midnight: String(+new Date(2027, 0, 1)), until: String(+new Date(2027, 0, 2)) },
    }]);
    assert.equal(page.ghosxtSeason('sky'), 'new-year');
    store['new-year'] = 'off';
    assert.equal(page.ghosxtSeason('sky'), null);
    assert.deepEqual(visitPage(file, '2026-12-31', { store: { 'new-year': 'off' } }).added, []);
  });
}

/* ------ All of the above in other time zones ------ */

// Skipped in the copies it starts, or they would start copies too.
if (!process.env.CALENDAR_ZONE_RUN) {
  test('the whole file passes in other time zones', { concurrency: true }, async (t) => {
    const zones = ['America/Havana', 'Pacific/Kiritimati', 'Asia/Kathmandu', 'Australia/Lord_Howe', 'Europe/London'];
    await Promise.all(zones.map((zone) => t.test(zone, async () => {
      // Throws on a misspelled zone. TZ would silently mean UTC.
      new Intl.DateTimeFormat('en', { timeZone: zone });
      const env = { ...process.env, TZ: zone, CALENDAR_ZONE_RUN: '1' };
      // Set by the test runner. With it, the copy would report to nobody.
      delete env.NODE_TEST_CONTEXT;
      const { code, output } = await new Promise((done) => {
        execFile(process.execPath, ['--test', '--test-reporter=tap', fileURLToPath(import.meta.url)], { env }, (error, stdout, stderr) => done({ code: error ? error.code : 0, output: stdout + stderr }));
      });
      assert.equal(code, 0, output);
      assert.match(output, /^# pass [1-9]\d+$/m, 'the copy ran its tests');
    })));
  });
}
