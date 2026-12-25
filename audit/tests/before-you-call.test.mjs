/* Tests for assets/js/before-you-call.js: what the card calls a browser and a
   system, how it reads the address, and the speed arithmetic.

     node --test audit/tests/*.mjs

   They cut out the part between the two PURE marks, which touches no page. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../../assets/js/before-you-call.js', import.meta.url), 'utf8');
const cut = source.match(/\/\/ PURE BEGINS([\s\S]*?)\/\/ PURE ENDS/);
assert.ok(cut, 'before-you-call.js has its PURE BEGINS and PURE ENDS marks');
const { browserName, systemName, readTrace, median, responseTime, speed, words, report } = new Function(
  cut[1] + '; return { browserName, systemName, readTrace, median, responseTime, speed, words, report };')();

const MOZ = 'Mozilla/5.0 ';
const BLINK = ' AppleWebKit/537.36 (KHTML, like Gecko) ';
const KIT = ' AppleWebKit/605.1.15 (KHTML, like Gecko) ';
const WIN = MOZ + '(Windows NT 10.0; Win64; x64)' + BLINK + 'Chrome/131.0.0.0 Safari/537.36';
const EDGE = WIN + ' Edg/131.0.0.0';
const OPERA = WIN.replace('131', '130') + ' OPR/115.0.0.0';
const WIN_FIREFOX = MOZ + '(Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';
const MAC_SAFARI = MOZ + '(Macintosh; Intel Mac OS X 10_15_7)' + KIT + 'Version/18.2 Safari/605.1.15';
const MAC_CHROME = MOZ + '(Macintosh; Intel Mac OS X 10_15_7)' + BLINK + 'Chrome/131.0.0.0 Safari/537.36';
const MAC_FIREFOX = MOZ + '(Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0';
const IPAD_AS_MAC = MOZ + '(Macintosh; Intel Mac OS X 10_15_7)' + KIT + 'Version/26.0 Safari/605.1.15';
const IPHONE_26 = MOZ + '(iPhone; CPU iPhone OS 18_6 like Mac OS X)' + KIT + 'Version/26.0 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = MOZ + '(iPhone; CPU iPhone OS 18_7 like Mac OS X)' + KIT + 'CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
const IPHONE_FIREFOX = MOZ + '(iPhone; CPU iPhone OS 18_7 like Mac OS X)' + KIT + 'FxiOS/133.0 Mobile/15E148 Safari/605.1.15';
const IPHONE_EDGE = MOZ + '(iPhone; CPU iPhone OS 18_7 like Mac OS X)' + KIT + 'Version/18.0 EdgiOS/131.0.2903.92 Mobile/15E148 Safari/604.1';
const IPAD = MOZ + '(iPad; CPU OS 18_6 like Mac OS X)' + KIT + 'Version/26.0 Mobile/15E148 Safari/604.1';
const ANDROID = MOZ + '(Linux; Android 10; K)' + BLINK + 'Chrome/131.0.0.0 Mobile Safari/537.36';
const ANDROID_FIREFOX = MOZ + '(Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0';
const CHROMEBOOK = MOZ + '(X11; CrOS x86_64 14541.0.0)' + BLINK + 'Chrome/131.0.0.0 Safari/537.36';
const LINUX = MOZ + '(X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0';
const FACEBOOK = MOZ + '(iPhone; CPU iPhone OS 18_7 like Mac OS X)' + KIT + 'Mobile/15E148 [FBAN/FBIOS;FBAV/495.0.0.0;]';
const INSTAGRAM = IPHONE_26 + ' Instagram 360.0.0.0';
const LINE = IPHONE_26 + ' Line/14.21.0';
const WEBVIEW = MOZ + '(Linux; Android 10; K; wv)' + BLINK + 'Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36';

const brands = (name, version = '131') => [
  { brand: 'Not_A Brand', version: '24' },
  { brand: 'Chromium', version },
  ...(name ? [{ brand: name, version }] : []),
];
const system = (ua, more = {}) => systemName({ ua, platform: '', version: '', touch: 0, short: 900, ...more });

test('Windows 10 against 11: only Client Hints can tell', () => {
  const win = (version) => system(WIN, { platform: 'Windows', version });
  assert.equal(win('15.0.0'), 'Windows 11');
  assert.equal(win('13.0.0'), 'Windows 11');
  assert.equal(win('19.0.0'), 'Windows 11');
  assert.equal(win('10.0.0'), 'Windows 10');
  assert.equal(win('1.0.0'), 'Windows 10');
  assert.equal(win('0.3.0'), 'Windows 7, 8 or 8.1');
  for (const unknown of ['11.0.0', '12.0.0', '', 'nonsense']) assert.equal(win(unknown), 'Windows 10 or 11', unknown);
  for (const ua of [WIN, WIN_FIREFOX, EDGE]) assert.equal(system(ua), 'Windows 10 or 11');
  assert.equal(system(WIN_FIREFOX.replace('NT 10.0', 'NT 6.1')), 'Windows');
});

test('a frozen macOS version is never printed', () => {
  for (const ua of [MAC_SAFARI, MAC_CHROME, MAC_FIREFOX]) assert.equal(system(ua), 'macOS', ua);
  assert.equal(system(MAC_CHROME, { platform: 'macOS', version: '15.2.0' }), 'macOS 15');
  assert.equal(system(MAC_CHROME, { platform: 'macOS', version: '26.1.0' }), 'macOS 26');
  assert.equal(system(MAC_CHROME, { platform: 'macOS', version: '10.15.7' }), 'macOS 10.15');
  assert.equal(system(MAC_CHROME, { platform: 'macOS', version: '' }), 'macOS');
});

test('an iPad that says it is a Mac, and an iPhone asking for the desktop site', () => {
  assert.equal(system(IPAD_AS_MAC, { touch: 5, short: 820 }), 'iPad');
  assert.equal(system(IPAD_AS_MAC, { touch: 5, short: 744 }), 'iPad');
  assert.equal(system(IPAD_AS_MAC, { touch: 5, short: 390 }), 'iPhone');
  assert.equal(system(IPAD_AS_MAC, { touch: 0 }), 'macOS');
  assert.equal(system(IPAD), 'iPad');
});

test('an iPhone never gets a system version; Safari carries the number', () => {
  for (const ua of [IPHONE_26, IPHONE_CHROME, IPHONE_FIREFOX]) assert.equal(system(ua, { touch: 5, short: 390 }), 'iPhone');
  assert.equal(browserName(IPHONE_26), 'Safari 26');
});

test('Android 10; K is not a version', () => {
  assert.equal(system(ANDROID), 'Android');
  assert.equal(system(ANDROID, { platform: 'Android', version: '' }), 'Android');
  assert.equal(system(ANDROID, { platform: 'Android', version: '15.0.0' }), 'Android 15');
  assert.equal(system(ANDROID_FIREFOX), 'Android');
});

test('ChromeOS and Linux by name, and the desktop site on a touch screen', () => {
  assert.equal(system(CHROMEBOOK), 'ChromeOS');
  assert.equal(system(CHROMEBOOK, { platform: 'Chrome OS', version: '16000.0.0' }), 'ChromeOS');
  assert.equal(system(LINUX), 'Linux');
  assert.equal(system(LINUX, { platform: 'Linux', version: '6.5.0' }), 'Linux');
  assert.equal(system(LINUX, { touch: 5 }), 'Linux or Android');
  assert.equal(system('curl/8.0'), 'Not one this page can name');
});

test('browser names from the User-Agent string', () => {
  const cases = [
    [EDGE, 'Edge 131'], [OPERA, 'Opera 115'], [WIN_FIREFOX, 'Firefox 133'], [WIN, 'Chrome 131'],
    [MAC_SAFARI, 'Safari 18'], [MAC_CHROME, 'Chrome 131'], [IPHONE_CHROME, 'Chrome 131'],
    [IPHONE_FIREFOX, 'Firefox 133'], [IPHONE_EDGE, 'Edge 131'], [IPAD, 'Safari 26'],
    [CHROMEBOOK, 'Chrome 131'], [ANDROID, 'Chrome 131'], [ANDROID_FIREFOX, 'Firefox 133'],
    ['curl/8.0', 'Not one this page can name'],
  ];
  for (const [ua, name] of cases) assert.equal(browserName(ua), name, ua);
});

test('browser names from Client Hints, whatever the order of the list', () => {
  for (const [brand, name] of [['Google Chrome', 'Chrome 131'], ['Microsoft Edge', 'Edge 131'], ['Opera', 'Opera 131'], ['Brave', 'Brave 131'], [null, 'Chromium 131']]) {
    const list = brands(brand);
    assert.equal(browserName(WIN, list), name);
    assert.equal(browserName(WIN, list.slice().reverse()), name);
  }
  for (const decoy of ['Not A(Brand', 'Not/A)Brand', 'Not)A;Brand', ' Not;A Brand', 'Not:A-Brand']) {
    assert.equal(browserName(WIN, [{ brand: decoy, version: '99' }, { brand: 'Google Chrome', version: '131' }]), 'Chrome 131', decoy);
  }
});

test('in-app browsers', () => {
  for (const ua of [FACEBOOK, INSTAGRAM, LINE, WEBVIEW]) assert.equal(browserName(ua), 'An in-app browser', ua);
  assert.equal(browserName(WEBVIEW, brands('Android WebView')), 'An in-app browser');
});

test('the trace: IPv4, IPv6, no ip line, not a trace at all', () => {
  const trace = (ip) => 'fl=1f1\nh=ghosxt.com\n' + (ip ? 'ip=' + ip + '\n' : '') + 'ts=1\nuag=Mozilla ip=1.2.3.4\n';
  assert.equal(readTrace(trace('203.0.113.7')), '203.0.113.7');
  assert.equal(readTrace(trace('2001:db8:85a3::8a2e:370:7334')), '2001:db8:85a3::8a2e:370:7334');
  assert.equal(readTrace(trace('203.0.113.7').replace(/\n/g, '\r\n')), '203.0.113.7');
  assert.equal(readTrace(trace('')), '');
  assert.equal(readTrace('<!doctype html><p>Page not found. ip=203.0.113.7</p>'), '');
  assert.equal(readTrace(''), '');
  for (const bad of ['999.1.1.1', 'abc', '1.2.3', 'dead:beef']) assert.equal(readTrace(trace(bad)), '', bad);
});

test('the speed arithmetic', () => {
  assert.equal(median([5, 1, 9, 3, 7]), 5);
  assert.equal(median([4, 2]), 3);
  // 12,500,000 bytes in the second after the warm-up is 100 Mbps.
  assert.equal(speed({ firstAt: 100, firstBytes: 65536, fromAt: 1100, fromBytes: 5e6, lastAt: 2100, bytes: 17.5e6 }), 100);
  // No warm-up mark, or too little after it: count from the first bytes.
  assert.equal(speed({ firstAt: 0, firstBytes: 0, fromAt: null, fromBytes: 0, lastAt: 1000, bytes: 625000 }), 5);
  assert.equal(speed({ firstAt: 0, firstBytes: 0, fromAt: 990, fromBytes: 600000, lastAt: 1000, bytes: 625000 }), 5);
  assert.equal(speed({ firstAt: 0, firstBytes: 0, fromAt: null, fromBytes: 0, lastAt: 0, bytes: 0 }), 0);
});

test('a slow first connection is not the response time', () => {
  assert.equal(responseTime([1205, 28, 31, 29, 30, 27]), 29);
  assert.equal(responseTime([1205, 28, 900, 29, 900, 27]), 29);
});

test('above 100 Mbps the card gives a floor, not a number', () => {
  const speedWords = (mbps) => words(30, mbps).replace('30 ms response, ', '');
  assert.equal(speedWords(99), 'about 99 Mbps download');
  assert.equal(speedWords(99.6), 'about 100 Mbps download');
  assert.equal(speedWords(100), 'about 100 Mbps download');
  assert.equal(speedWords(100.01), 'more than 100 Mbps download');
  assert.equal(speedWords(1108), 'more than 100 Mbps download');
  assert.match(report({ browser: 'a', system: 'b', ip: 'c', connection: words(30, 715) }, 'd'), /Connection: 30 ms response, more than 100 Mbps download\n/);
});

test('the words read out and pasted', () => {
  assert.equal(words(38.4, 92.3), '38 ms response, about 92 Mbps download');
  assert.equal(words(0.2, 4.86), '1 ms response, about 4.9 Mbps download');
  assert.equal(words(900, 0.04), '900 ms response, under 0.1 Mbps download');
  assert.equal(
    report({ browser: 'Chrome 131', system: 'Windows 11', ip: '203.0.113.7', connection: 'not tested' }, 'Thu, Dec 24, 2026, 3:12 PM PST'),
    'Support details from ghosxt.com/support\nBrowser: Chrome 131\nSystem: Windows 11\nPublic IP address: 203.0.113.7\nConnection: not tested\nTime: Thu, Dec 24, 2026, 3:12 PM PST');
});
