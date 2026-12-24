// Tests for src/weather.js. Run: node --test audit/tests/
//
// The sample follows the field names and units of a National Weather Service
// observation. Its values are made up: it is not a captured response.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readWeather, handleWeather, forget } from '../../src/weather.js';

const NOW = Date.parse('2026-12-24T07:00:00+00:00');
const code = (weather, extra = {}) => ({ intensity: null, modifier: null, weather, rawString: '', ...extra });
const sample = (textDescription, presentWeather = [], more = {}) => ({
  properties: {
    station: 'https://api.weather.gov/stations/KSNS',
    timestamp: '2026-12-24T06:53:00+00:00',
    textDescription,
    presentWeather,
    temperature: { unitCode: 'wmoUnit:degC', value: 12.2, qualityControl: 'V' },
    windSpeed: { unitCode: 'wmoUnit:km_h-1', value: 0, qualityControl: 'V' },
    ...more,
  },
});
const seen = (observation) => {
  const out = readWeather(observation, NOW);
  return out.kind === 'none' ? 'none' : out.kind + '/' + out.intensity;
};

test('the sample reading is mist: light fog', () => {
  assert.deepEqual(readWeather(sample('Fog/Mist', [code('fog_mist', { rawString: 'BR' })]), NOW), {
    kind: 'fog', intensity: 'light', tempF: 54, label: 'Mist in Salinas, 54\u00b0', observedAt: '2026-12-24T06:53:00+00:00',
  });
});

const CASES = [
  ['fog', 'Fog', [code('fog', { rawString: 'FG' })], 'fog/moderate'],
  ['patchy fog', 'Patches of Fog', [code('fog', { rawString: 'BCFG', modifier: 'patches' })], 'fog/light'],
  ['mist, words only', 'Fog/Mist', [], 'fog/light'],
  ['fog, words only', 'Fog', [], 'fog/moderate'],
  ['light rain', 'Light Rain', [code('rain', { intensity: 'light', rawString: '-RA' })], 'rain/light'],
  ['rain', 'Rain', [code('rain', { rawString: 'RA' })], 'rain/moderate'],
  ['heavy rain', 'Heavy Rain', [code('rain', { intensity: 'heavy', rawString: '+RA' })], 'rain/heavy'],
  ['light rain in mist', 'Light Rain and Fog/Mist', [code('rain', { intensity: 'light', rawString: '-RA' }), code('fog_mist', { rawString: 'BR' })], 'rain/light'],
  ['drizzle', 'Drizzle', [code('drizzle', { rawString: 'DZ' })], 'rain/light'],
  ['showers', 'Showers Rain', [code('rain', { modifier: 'showers', rawString: 'SHRA' })], 'rain/moderate'],
  ['thunder with no rain', 'Thunderstorm', [code('thunderstorms', { rawString: 'TS' })], 'none'],
  ['thunder with no rain, words only', 'Thunderstorm', [], 'none'],
  ['thunder with rain', 'Thunderstorms and Light Rain', [code('thunderstorms', { rawString: 'TS' }), code('rain', { intensity: 'light', rawString: '-RA' })], 'rain/heavy'],
  ['thunder and rain in one code', '', [code('thunderstorms', { rawString: 'TSRA' })], 'rain/heavy'],
  ['thunder with rain, words only', 'Thunderstorms and Rain', [], 'rain/heavy'],
  ['VCFG with no inVicinity flag', 'Fog in Vicinity', [code('fog', { rawString: 'VCFG' })], 'none'],
  ['VCTS with no inVicinity flag', '', [code('thunderstorms', { rawString: 'VCTS' })], 'none'],
  ['light rain, words only', 'Light Rain', [], 'rain/light'],
  ['rain nearby only', 'Showers in Vicinity', [code('rain', { modifier: 'showers', rawString: 'VCSH', inVicinity: true })], 'none'],
  ['thunder nearby, words only', 'Thunderstorm in Vicinity', [], 'none'],
  ['snow', 'Light Snow', [code('snow', { intensity: 'light', rawString: '-SN' })], 'none'],
  ['snow showers', 'Snow Showers', [code('snow', { modifier: 'showers', rawString: 'SHSN' })], 'none'],
  ['haze', 'Haze', [code('haze', { rawString: 'HZ' })], 'none'],
  ['smoke, words only', 'Smoke', [], 'none'],
  ['clear', 'Clear', [], 'none'],
  ['cloudy', 'Cloudy', [], 'none'],
  ['windy', 'Mostly Cloudy and Windy', [], 'none'],
  ['nothing said', '', [], 'none'],
];
for (const [name, text, codes, want] of CASES) {
  test(name + ' is ' + want, () => assert.equal(seen(sample(text, codes)), want));
}

test('labels are written for each kind', () => {
  assert.equal(readWeather(sample('Light Rain'), NOW).label, 'Light rain in Salinas, 54\u00b0');
  assert.equal(readWeather(sample('Heavy Rain'), NOW).label, 'Raining in Salinas, 54\u00b0');
});

test('mist is named mist, fog is named fog', () => {
  const label = (text, codes = []) => readWeather(sample(text, codes), NOW).label;
  assert.equal(label('Fog/Mist'), 'Mist in Salinas, 54\u00b0');
  assert.equal(label('', [code('fog_mist', { rawString: 'BR' })]), 'Mist in Salinas, 54\u00b0');
  assert.equal(label('', [code('fog', { rawString: 'FG' })]), 'Fog in Salinas, 54\u00b0');
  assert.equal(label('', [code('fog', { rawString: 'BCFG', modifier: 'patches' })]), 'Fog in Salinas, 54\u00b0');
});

test('a good reading with no rain or fog keeps the temperature and time', () => {
  assert.deepEqual(readWeather(sample('Clear'), NOW), { kind: 'none', tempF: 54, observedAt: '2026-12-24T06:53:00+00:00' });
});

test('a temperature that is not in degC is left out', () => {
  const out = readWeather(sample('Fog', [], { temperature: { unitCode: 'wmoUnit:degF', value: 54 } }), NOW);
  assert.equal(out.tempF, null);
  assert.equal(out.label, 'Fog in Salinas');
});

test('a time in the future beyond clock skew says clock', () => {
  assert.deepEqual(readWeather(sample('Fog', [], { timestamp: '2026-12-24T07:30:00+00:00' }), NOW), { kind: 'none', why: 'clock' });
  assert.equal(seen(sample('Fog', [], { timestamp: '2026-12-24T07:05:00+00:00' })), 'fog/moderate');
});

test('presentWeather null falls back to the words', () => {
  assert.equal(seen(sample('Light Rain', null)), 'rain/light');
});

test('a missing temperature leaves the number off', () => {
  const out = readWeather(sample('Fog', [], { temperature: { unitCode: 'wmoUnit:degC', value: null, qualityControl: 'Z' } }), NOW);
  assert.equal(out.tempF, null);
  assert.equal(out.label, 'Fog in Salinas');
});

test('a reading more than 90 minutes old, or with no time, is none', () => {
  assert.equal(seen(sample('Fog', [], { timestamp: '2026-12-24T05:29:00+00:00' })), 'none');
  assert.equal(seen(sample('Fog', [], { timestamp: '2026-12-24T05:31:00+00:00' })), 'fog/moderate');
});

test('an old reading says how old, in whole minutes', () => {
  const out = readWeather(sample('Fog', [], { timestamp: '2026-12-24T05:00:30+00:00' }), NOW);
  assert.deepEqual(out, { kind: 'none', why: 'old-reading', ageMin: 119 });
});

test('no properties or no usable time is no-reading', () => {
  const bad = [null, {}, { properties: null }, sample('Fog', [], { timestamp: null }), sample('Fog', [], { timestamp: 'soon' })];
  for (const observation of bad) assert.deepEqual(readWeather(observation, NOW), { kind: 'none', why: 'no-reading' });
});

test('an ordinary live shape is read, with or without a temperature', () => {
  const live = (value) => ({ properties: {
    timestamp: '2026-12-24T06:53:00+00:00', textDescription: 'Cloudy', presentWeather: [],
    temperature: { unitCode: 'wmoUnit:degC', value, qualityControl: value === null ? 'Z' : 'V' },
  } });
  assert.deepEqual(readWeather(live(9.4), NOW), { kind: 'none', tempF: 49, observedAt: '2026-12-24T06:53:00+00:00' });
  assert.deepEqual(readWeather(live(null), NOW), { kind: 'none', tempF: null, observedAt: '2026-12-24T06:53:00+00:00' });
});

/* ------ the route ------ */

const ask = () => handleWeather(new Request('https://ghosxt.com/api/weather?x=' + Math.random()));
const upstream = (t, answer) => t.mock.method(globalThis, 'fetch', answer);
const fresh = () => {
  const out = sample('Fog', [code('fog', { rawString: 'FG' })]);
  out.properties.timestamp = new Date().toISOString();
  return Response.json(out);
};

beforeEach(() => {
  forget();
  delete globalThis.caches;
});

test('asks the feed once, says who is asking, and holds the answer', async (t) => {
  const feed = upstream(t, async () => fresh());
  const first = await ask();
  await ask();
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('Cache-Control'), 'public, max-age=600');
  assert.equal((await first.json()).kind, 'fog');
  assert.equal(feed.mock.callCount(), 1);
  const [url, options] = feed.mock.calls[0].arguments;
  assert.equal(url, 'https://api.weather.gov/stations/KSNS/observations/latest');
  assert.equal(options.headers['User-Agent'], 'ghosxt.com weather line (sales@ghosxt.com)');
});

test('another copy of the Worker takes the answer from the edge cache', async (t) => {
  const shelf = new Map();
  globalThis.caches = { default: { match: async (key) => shelf.get(key)?.clone(), put: async (key, res) => shelf.set(key, res) } };
  const feed = upstream(t, async () => fresh());
  await ask();
  forget();
  assert.equal((await (await ask()).json()).kind, 'fog');
  assert.equal(feed.mock.callCount(), 1);
});

const hang = (signal) => new Promise((_, reject) => {
  const alive = setTimeout(() => {}, 20000);
  signal.addEventListener('abort', () => { clearTimeout(alive); reject(signal.reason); });
});
const failures = [
  ['upstream 500', 'feed-500', async () => new Response('no', { status: 500 })],
  ['upstream 403', 'feed-403', async () => new Response('no', { status: 403 })],
  ['malformed JSON', 'not-json', async () => new Response('<html>busy</html>')],
  ['network error', 'network', async () => { throw new TypeError('fetch failed: secret detail'); }],
  ['a body that breaks off', 'network', async () => ({ ok: true, json: async () => { throw new TypeError('terminated'); } })],
  ['JSON with no reading', 'no-reading', async () => Response.json({ title: 'Not Found' })],
  ['upstream timeout', 'timeout', (url, { signal }) => hang(signal)],
  ['a body that never ends', 'timeout', async (url, { signal }) => ({ ok: true, json: () => hang(signal) })],
];
for (const [name, why, answer] of failures) {
  test(name + ' gives a 200 none saying ' + why + ', held so the feed is not asked again', async (t) => {
    const feed = upstream(t, answer);
    const res = await ask();
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Cache-Control'), 'public, max-age=300');
    assert.deepEqual(await res.json(), { kind: 'none', why });
    await ask();
    assert.equal(feed.mock.callCount(), 1);
  });
}

test('the feed gets six seconds', async (t) => {
  const limit = t.mock.method(AbortSignal, 'timeout');
  upstream(t, async () => fresh());
  await ask();
  assert.equal(limit.mock.calls[0].arguments[0], 6000);
});

test('a good reading with nothing to show is held like any good answer', async (t) => {
  upstream(t, async () => Response.json({ properties: { timestamp: new Date().toISOString(), textDescription: 'Clear', presentWeather: [] } }));
  const res = await ask();
  assert.equal(res.headers.get('Cache-Control'), 'public, max-age=600');
  assert.equal('why' in (await res.json()), false);
});

test('20 cold calls at once ask the feed once', async (t) => {
  const feed = upstream(t, () => new Promise((done) => setTimeout(() => done(fresh()), 50)));
  const answers = await Promise.all(Array.from({ length: 20 }, () => ask()));
  assert.equal(feed.mock.callCount(), 1);
  for (const res of answers) assert.equal((await res.json()).kind, 'fog');
});

test('asks the feed again once the ten minutes are up', async (t) => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const feed = upstream(t, async () => fresh());
  await ask();
  now += 599000;
  await ask();
  assert.equal(feed.mock.callCount(), 1);
  now += 2000;
  await ask();
  assert.equal(feed.mock.callCount(), 2);
});

test('an expired edge cache entry is not served', async (t) => {
  const old = { body: { kind: 'rain', label: 'old' }, failed: false, until: Date.now() - 1 };
  globalThis.caches = { default: { match: async () => Response.json(old), put: async () => {} } };
  const feed = upstream(t, async () => fresh());
  assert.equal((await (await ask()).json()).kind, 'fog');
  assert.equal(feed.mock.callCount(), 1);
});

test('only GET and HEAD are answered', async (t) => {
  const feed = upstream(t, async () => fresh());
  for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS']) {
    const res = await handleWeather(new Request('https://ghosxt.com/api/weather', { method }));
    assert.equal(res.status, 405);
    assert.equal(res.headers.get('Allow'), 'GET, HEAD');
  }
  assert.equal(feed.mock.callCount(), 0);
  const head = await handleWeather(new Request('https://ghosxt.com/api/weather', { method: 'HEAD' }));
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('a broken edge cache does not break the answer', async (t) => {
  globalThis.caches = { default: { match: async () => { throw new Error('x'); }, put: async () => { throw new Error('x'); } } };
  upstream(t, async () => fresh());
  assert.equal((await (await ask()).json()).kind, 'fog');
});
