/* Tests for the tech graveyard (/tech-graveyard).

     node --test audit/tests/*.mjs

   The page changes by itself when a product's last day of support arrives. The
   first half of these tests cuts the rule out of assets/js/tech-graveyard.js,
   between its two DATES marks, and runs it. The second half reads
   tech-graveyard.html and checks that it agrees with itself: the drawing, the
   cards and the JSON-LD may only name what is in the plain table, and
   everything in the table has a plot. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const read = (name) => fs.readFileSync(new URL('../../' + name, import.meta.url), 'utf8');
const SOURCE = read('assets/js/tech-graveyard.js');
const cut = SOURCE.match(/\/\/ DATES BEGINS([\s\S]*?)\/\/ DATES ENDS/);
assert.ok(cut, 'tech-graveyard.js has its DATES BEGINS and DATES ENDS marks');
const daysLeft = new Function(cut[1] + '; return daysLeft;')();

const says = SOURCE.match(/\/\/ MEANS BEGINS([\s\S]*?)\/\/ MEANS ENDS/);
assert.ok(says, 'tech-graveyard.js has its MEANS BEGINS and MEANS ENDS marks');
const means = new Function(cut[1] + says[1] + '; return means;')();

const page = read('tech-graveyard.html');
const plain = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const written = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/* ------ What is on the page ------ */

const table = Array.from(page.matchAll(/<tr id="at-([\w-]+)" data-ends="([\d-]+)" data-kind="(\w+)"(?: data-extended="([\d-]+)")?>([\s\S]*?)<\/tr>/g), ([, id, ends, kind, extended, html]) => ({
  id,
  extended,
  ends,
  kind,
  name: html.match(/<th scope="row">([^<]+)/)[1],
  time: html.match(/<time datetime="([\d-]+)">([^<]+)<\/time>/),
  link: html.match(/<a href="([^"]+)"/)[1],
}));

const plots = page.split('<div class="grave').slice(1)
  .filter((part) => /^(?: [\w-]+)?" data-id="/.test(part))
  .map((part) => {
    const svg = part.match(/<svg[\s\S]*?<\/svg>/)[0];
    const waiting = svg.includes('<g class="grave-plot">');
    const at = svg.indexOf('<g class="grave-stone">');
    return {
      id: part.match(/data-id="([\w-]+)"/)[1],
      line: (part.match(/^[^>]*data-line="([^"]+)"/) || [])[1],
      label: svg.match(/aria-label="([^"]+)"/)[1],
      waiting,
      sign: waiting ? svg.slice(0, at) : '',
      stone: waiting ? svg.slice(at) : svg,
    };
  });
const texts = (svg) => plain(Array.from(svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g), ([, words]) => words).join(' '));

const WAITING = { 'windows-server-2016': '2027-01-12', 'sql-server-2017': '2027-10-12', 'windows-server-2019': '2029-01-09' };

/* ------ The rule: Microsoft's date is the last supported day, Pacific time ------ */

// The first moment of a day in California. January is in winter time, and the
// April, July and October dates are all in summer time.
const pacific = (iso) => Date.parse(iso + (/-(04|07|10)-/.test(iso) ? 'T00:00:00-07:00' : 'T00:00:00-08:00'));

test('the plots in the drawing that wait are the three with a date still ahead when this was written', () => {
  assert.deepEqual(Object.fromEntries(plots.filter((plot) => plot.waiting).map((plot) => [plot.id, table.find((row) => row.id === plot.id).ends])), WAITING);
});

test('Windows Server 2016 around January 12, 2027 in California', () => {
  for (const [when, days] of [
    ['2026-12-24T12:00:00-08:00', 19],
    ['2027-01-11T09:00:00-08:00', 1],
    ['2027-01-11T23:00:00-08:00', 1],
    ['2027-01-12T09:00:00-08:00', 0],
    ['2027-01-12T23:59:59-08:00', 0],
    ['2027-01-13T09:00:00-08:00', -1],
  ]) assert.equal(daysLeft('2027-01-12', new Date(when)), days, when);
});

test('each plot turns at midnight Pacific, to the millisecond', () => {
  for (const [id, ends] of Object.entries(WAITING)) {
    const start = pacific(ends);
    const next = start + 24 * 36e5;
    assert.deepEqual([start - 1, start, next - 1, next].map((time) => daysLeft(ends, new Date(time))), [1, 0, 0, -1], id);
  }
});

test('New York and Honolulu: the date in California decides, not the date on the wall', () => {
  // The three clock times of the brief, read off a wall in each place.
  const wall = { 'America/New_York': ['-05:00', '-04:00'], 'Pacific/Honolulu': ['-10:00', '-10:00'], 'America/Los_Angeles': ['-08:00', '-07:00'] };
  const expected = {
    // 23:00 in New York is 20:00 in California, still the day before.
    'America/New_York': [1, 0, -1],
    // 23:00 in Honolulu is already 01:00 or 02:00 on the day itself in California.
    'Pacific/Honolulu': [0, 0, -1],
    'America/Los_Angeles': [1, 0, -1],
  };
  for (const [id, ends] of Object.entries(WAITING)) {
    const day = (plus) => new Date(Date.parse(ends + 'T00:00:00Z') + plus * 864e5).toISOString().slice(0, 10);
    for (const [zone, [winter, summer]] of Object.entries(wall)) {
      const offset = /-10-/.test(ends) ? summer : winter;
      const times = [day(-1) + 'T23:00:00', day(0) + 'T09:00:00', day(1) + 'T09:00:00'].map((time) => new Date(time + offset));
      assert.deepEqual(times.map((time) => daysLeft(ends, time)), expected[zone], id + ' in ' + zone);
    }
  }
});

test('the same moment gives the same answer in every time zone', () => {
  const moments = Object.values(WAITING).flatMap((ends) => [-1, 0, 24 * 36e5 - 1, 24 * 36e5].map((plus) => [ends, pacific(ends) + plus]));
  const code = cut[1] + '; console.log(JSON.stringify(' + JSON.stringify(moments) + '.map(([ends, time]) => daysLeft(ends, new Date(time)))));';
  for (const TZ of ['America/Los_Angeles', 'America/New_York', 'Pacific/Honolulu', 'Pacific/Auckland', 'UTC']) {
    const answer = JSON.parse(execFileSync(process.execPath, ['-e', code], { env: { ...process.env, TZ }, encoding: 'utf8' }));
    assert.deepEqual(answer, [1, 0, 0, -1, 1, 0, 0, -1, 1, 0, 0, -1], TZ);
  }
});

test('one day less every day, also when the clocks change', () => {
  let days = daysLeft('2029-01-09', new Date('2026-12-24T12:00:00-08:00'));
  for (let time = Date.parse('2026-12-25T12:00:00-08:00'); time < Date.parse('2029-01-20T00:00:00Z'); time += 864e5) {
    const next = daysLeft('2029-01-09', new Date(time));
    assert.equal(next, days - 1, new Date(time).toISOString());
    days = next;
  }
});

/* ------ The page agrees with itself ------ */

test('the table: dates in order, each written the way it is stored', () => {
  assert.ok(table.length >= 16);
  assert.equal(new Set(table.map((row) => row.id)).size, table.length);
  assert.equal(table.length, (page.match(/<tr id="at-/g) || []).length, 'every row could be read');
  assert.deepEqual(table.map((row) => row.ends), table.map((row) => row.ends).sort());
  for (const row of table) {
    assert.deepEqual(row.time.slice(1), [row.ends, written(row.ends)], row.id);
    assert.match(row.link, /^https:\/\/learn\.microsoft\.com\/en-us\/lifecycle\/(products|end-of-support)\/[\w-]+$/, row.id);
  }
});

test('every row has one plot and every plot has one row, in the same order', () => {
  assert.equal(plots.length, (page.match(/data-id="/g) || []).length, 'every plot could be read');
  assert.deepEqual(plots.map((plot) => plot.id), table.map((row) => row.id));
});

test('each plot says the name and date of its row, and no other date', () => {
  for (const plot of plots) {
    const { name, ends } = table.find((row) => row.id === plot.id);
    const date = written(ends);
    assert.ok(plot.label.includes(' ' + name + '. ') && plot.label.endsWith(' ' + date + '.'), plot.label);
    // A stone that is not up yet is in the file all the same, and the script
    // sets its word when it goes up.
    assert.ok(texts(plot.stone).startsWith(name + (plot.waiting ? ' Last day of support ' : ' Support ended ') + date + ' '), texts(plot.stone));
    assert.ok(plot.stone.includes('grave-word'), plot.id + ' has the word that the script sets');
    assert.ok(plot.stone.includes('epitaph'), plot.id);
    if (plot.waiting) {
      assert.equal(texts(plot.sign), name + ' Last day of support ' + date, 'true before and after the date');
      assert.ok(plot.line, plot.id + ' has a line for before its date');
    }
    assert.equal(/\d+ days? left/.test(plot.sign + plot.stone), false, 'no count is written into the page');
  }
});

test('the cards take their dates from the table, and each kind has its advice', () => {
  assert.equal(/\b(19|20)\d\d\b/.test(SOURCE.replace(cut[0], '')), false, 'a year is written into the script');
  for (const kind of new Set(table.map((row) => row.kind))) {
    const [, advice] = page.match(new RegExp('<article class="grave-fix" id="fix-' + kind + '">([\\s\\S]*?)</article>')) || [];
    assert.ok(advice, 'advice for ' + kind);
    assert.match(advice, /<p>[^<]{40,}<\/p>\s*<a href="\/[\w-]+">[^<]+<\/a>/);
    assert.equal(/\b(19|20)\d\d\b/.test(advice), false, 'no date in shared advice');
  }
});

test('only products with extended updates get the sentence about them, up to their last day', () => {
  // The last day of extended updates on Microsoft's pages, checked on
  // 2026-12-25. Before changing one here and in the table, look at its page.
  const EXTENDED = { 'windows-10': '2028-10-10', 'sql-server-2016': '2029-07-17', 'windows-server-2016': '2030-01-08' };
  assert.deepEqual(Object.fromEntries(table.filter((row) => row.extended).map((row) => [row.id, row.extended])), EXTENDED);
  const HOUR = 36e5;
  for (const row of table) {
    const said = (time) => means({ days: daysLeft(row.ends, new Date(time)), extended: row.extended }, new Date(time));
    const general = (time) => assert.match(said(time), /flaws found since then can stay open for good\.$/, row.id + ' at ' + new Date(time).toISOString());
    const support = pacific(row.ends);
    // Before its date and on the day, no card mentions them.
    for (const time of [support - 400 * 24 * HOUR, support - 12 * HOUR, support + 12 * HOUR]) assert.equal(/extended/i.test(said(time)), false, row.id);
    if (!EXTENDED[row.id]) {
      for (const days of [2, 30, 400, 4000]) general(support + days * 24 * HOUR);
      continue;
    }
    const last = pacific(EXTENDED[row.id]);
    // The day after support, then the day before, the first and last moment of the last day, and the day after.
    for (const time of [support + 36 * HOUR, last - 12 * HOUR, last, last + 24 * HOUR - 1]) {
      assert.match(said(time), /unless it is enrolled in extended updates, and those run out too\.$/, row.id + ' at ' + new Date(time).toISOString());
    }
    for (const time of [last + 24 * HOUR, last + 36 * HOUR, last + 4000 * 24 * HOUR]) general(time);
  }
  // The advice is shared between products, and the lines on the drawing are not the place.
  for (const [article] of page.matchAll(/<article class="grave-fix"[\s\S]*?<\/article>/g)) assert.equal(/extended/i.test(article), false, article);
  assert.equal(/extended/i.test(page.match(/<section class="graveyard"[\s\S]*?<\/section>/)[0]), false);
  // An answer that mentions them is about one of the three.
  const names = table.filter((row) => row.extended).map((row) => row.name);
  const answers = Array.from(page.matchAll(/<summary>([\s\S]*?)<\/summary>\s*<div class="answer">([\s\S]*?)<\/div>/g)).filter(([, , answer]) => /extended/i.test(answer));
  assert.ok(answers.length);
  for (const [, question] of answers) assert.ok(names.some((name) => question.includes(name + ' ') || question.includes(name + '?')), question);
});

test('the JSON-LD: every product and date is in the table, and the questions are the visible ones', () => {
  const graph = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const faq = graph.find((node) => node['@type'] === 'FAQPage').mainEntity;
  const shown = Array.from(page.matchAll(/<summary>([\s\S]*?)<\/summary>\s*<div class="answer">([\s\S]*?)<\/div>/g), ([, q, a]) => [plain(q), plain(a)]);
  assert.deepEqual(faq.map((entry) => [entry.name, entry.acceptedAnswer.text]), shown);

  const said = JSON.stringify(graph.filter((node) => ['FAQPage', 'WebPage'].includes(node['@type'])));
  const dates = said.match(/\b[A-Z][a-z]+ \d{1,2}, \d{4}\b/g);
  assert.ok(dates.length);
  for (const date of dates) assert.ok(table.some((row) => written(row.ends) === date), date);
  // A name with its version: "Exchange 2019" is in the row "Exchange Server 2016 and 2019".
  const products = said.match(/\b(Windows Server|SQL Server|Exchange Server|Exchange|Office|Windows) (?:XP|\d[\d.]*\d|\d)\b/g).filter((name) => name !== 'Windows 11');
  assert.ok(products.length);
  for (const name of products) {
    const family = name.replace(/ \S+$/, '');
    const version = name.split(' ').pop();
    assert.ok(table.some((row) => row.name.startsWith(family) && row.name.split(' ').includes(version)), name);
  }
});

test('nothing in the file says a date that was still ahead "ends" or "ended"', () => {
  // Nobody will edit the page the day after, and a crawler reads the hidden
  // stones too. What is written into it has to
  // read right before, on and after each date: "Last day of support" does.
  // Label by label in the drawing, and sentence by sentence in the rest.
  const ahead = Object.values(WAITING).map(written);
  const bad = (said) => ahead.some((date) => said.includes(date)) && /\b(ends|ended|will end|is ending)\b/i.test(said);
  assert.ok(bad('Support ends ' + ahead[0]) && bad('Support ended ' + ahead[0]) && !bad('Last day of support ' + ahead[0]));
  for (const plot of plots) for (const said of [plot.label, texts(plot.sign), texts(plot.stone)]) assert.equal(bad(said), false, said);
  const head = Array.from(page.matchAll(/<title>([^<]+)|<meta [^>]*content="([^"]+)"/g), ([, title, content]) => title || content);
  const data = page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1].split('\n');
  const body = plain(page.match(/<main[\s\S]*<\/main>/)[0].replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<\/(p|li|h\d|td|th|tr|summary|div|dd)>/g, '. '));
  for (const said of [...head, ...data, body].flatMap((text) => text.split(/(?<=[.?])\s/))) assert.equal(bad(said), false, said);
  // All four copies of the description are the same.
  const [description] = page.match(/(?<=name="description" content=")[^"]+/);
  assert.equal(page.split(description).length - 1, 4);
});

test('no sentence counts days or says a date is still to come', () => {
  const body = plain(page.match(/<main[\s\S]*<\/main>/)[0].replace(/<svg[\s\S]*?<\/svg>/g, ' '));
  assert.equal(/\bin \d+ days|\bnext (week|month|year)\b|\bthis (week|month|year)\b|\bsoon\b|\bcurrently\b/i.test(body), false);
});
