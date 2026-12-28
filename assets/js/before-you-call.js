/* "Before you call": the card on /support.

   The first things worth knowing on a support call are which browser, which
   system, what address the internet sees, and whether the connection is slow
   right now. Nothing here runs until a button is pressed. The only requests are
   to this website, and nothing is saved.

   The rule for the system row: when the browser cannot know, say the wider
   true thing. A wrong answer read out on the phone is worse than a short one. */
(function () {
  // PURE BEGINS
  // In-app browsers first, then in this order: each later string also carries
  // the words of the earlier ones.
  const IN_APP = /FBAN|FBAV|Instagram|\bLine\/|; wv\)|\bGSA\//;
  const NAMES = [
    ['Edge', /\b(?:Edg|EdgA|EdgiOS)\/(\d+)/],
    ['Opera', /\b(?:OPR|OPT)\/(\d+)/],
    ['Samsung Internet', /SamsungBrowser\/(\d+)/],
    ['DuckDuckGo', /\b(?:Ddg|DuckDuckGo)\/(\d+)/],
    ['Firefox', /\b(?:Firefox|FxiOS)\/(\d+)/],
    ['Chrome', /\bCriOS\/(\d+)/],
    ['Chrome', /\bChrome\/(\d+)/],
    ['Safari', /\bVersion\/(\d+)[^ ]* (?:Mobile\/\S+ )?Safari\//],
  ];
  const RENAMED = { 'Google Chrome': 'Chrome', 'Microsoft Edge': 'Edge' };

  const browserName = (ua, brands) => {
    if (IN_APP.test(ua) || (brands || []).some((one) => /WebView/i.test(one.brand))) return 'An in-app browser';
    // The list is shuffled on purpose and holds a made-up "Not A Brand" entry.
    const real = (brands || []).filter((one) => !/not.{0,3}a.{0,3}brand/i.test(one.brand));
    const own = real.filter((one) => one.brand !== 'Chromium');
    const pick = own.find((one) => one.brand !== 'Google Chrome') || own[0] || real[0];
    if (pick) return (RENAMED[pick.brand] || pick.brand) + ' ' + String(pick.version).split('.')[0];
    const found = NAMES.find(([, pattern]) => pattern.test(ua));
    return found ? found[0] + ' ' + ua.match(found[1])[1] : 'Not one this page can name';
  };

  /* seen: { ua, platform, version, touch, short }. platform and version come
     from Client Hints where the browser has them, touch is maxTouchPoints and
     short is the screen's shorter side. A version number is only ever taken
     from Client Hints: the browser's own description of itself is frozen. */
  const systemName = (seen) => {
    const ua = seen.ua;
    const touch = seen.touch > 1;
    const hint = seen.platform && seen.platform !== 'Unknown' ? seen.platform : '';
    let family = hint;
    if (/iPhone|iPod/.test(ua)) family = 'iPhone';
    else if (/iPad/.test(ua)) family = 'iPad';
    else if (!family) {
      if (/Android/.test(ua)) family = 'Android';
      else if (/CrOS/.test(ua)) family = 'Chrome OS';
      else if (/Windows/.test(ua)) family = 'Windows';
      else if (/Macintosh/.test(ua)) family = 'macOS';
      else if (/Linux/.test(ua)) family = 'Linux';
    }
    const parts = /^\d+(\.\d+)*$/.test(seen.version || '') ? seen.version.split('.').map(Number) : null;

    if (family === 'iPhone' || family === 'iPad') return family;
    if (family === 'iOS') return 'iPhone or iPad';
    if (family === 'Windows') {
      if (parts && parts[0] >= 13) return 'Windows 11';
      if (parts && parts[0] >= 1 && parts[0] <= 10) return 'Windows 10';
      if (parts && parts[0] === 0) return 'Windows 7, 8 or 8.1';
      return /Windows NT 10\.0/.test(ua) ? 'Windows 10 or 11' : 'Windows';
    }
    if (family === 'macOS') {
      // An iPad asks for desktop sites and calls itself a Mac. So does an
      // iPhone set to do the same, and its screen gives it away.
      if (touch) return seen.short && seen.short < 600 ? 'iPhone' : 'iPad';
      if (!parts || !parts[0]) return 'macOS';
      return 'macOS ' + (parts[0] === 10 ? parts[0] + '.' + (parts[1] || 0) : parts[0]);
    }
    if (family === 'Android') return parts && parts[0] ? 'Android ' + parts[0] : 'Android';
    if (family === 'Chrome OS' || family === 'Chromium OS') return 'ChromeOS';
    // Android asked for the desktop site says Linux, and so does a touch laptop.
    if (family === 'Linux') return touch ? 'Linux or Android' : 'Linux';
    return 'Not one this page can name';
  };

  // The address out of the trace text, or nothing if this is not a trace.
  const readTrace = (text) => {
    const line = String(text).match(/^ip=([0-9a-fA-F.:]{3,45})\r?$/m);
    if (!line) return '';
    const ip = line[1];
    const four = /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/;
    return four.test(ip) || (ip.split(':').length > 2 && /^[0-9a-fA-F:.]+$/.test(ip)) ? ip : '';
  };

  const median = (list) => {
    const sorted = list.slice().sort((a, b) => a - b);
    const half = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
  };

  /* Megabits a second from the marks of a download: the first bytes (firstAt,
     firstBytes), the end of the warm-up (fromAt, fromBytes) and the last bytes
     (lastAt, bytes). The warm-up is left out when enough came after it. */
  const speed = (marks) => {
    const warm = marks.fromAt !== null && marks.lastAt - marks.fromAt >= 250;
    const ms = marks.lastAt - (warm ? marks.fromAt : marks.firstAt);
    const got = marks.bytes - (warm ? marks.fromBytes : marks.firstBytes);
    return ms > 0 && got > 0 ? got * 8 / ms / 1000 : 0;
  };

  // The first request pays for the connection, so it does not count.
  const responseTime = (times) => median(times.slice(1));

  /* The fastest speed the card puts a number on. The test fetches 20 MB and
     leaves out the first 5 MB as warm-up. At 100 Mbps the 15 MB left take 1.2
     seconds, which can be timed. On faster lines the stretch gets too short and
     the number is noise, so the card says only that the line beat 100. */
  const TOP_MBPS = 100;

  const words = (ms, mbps) => Math.max(1, Math.round(ms)) + ' ms response, ' +
    (mbps > TOP_MBPS ? 'more than ' + TOP_MBPS : mbps < 0.1 ? 'under 0.1' : 'about ' + (mbps < 10 ? mbps.toFixed(1) : Math.round(mbps))) + ' Mbps download';

  const report = (rows, when) => [
    'Support details from ghosxt.com/support',
    'Browser: ' + rows.browser,
    'System: ' + rows.system,
    'Public IP address: ' + rows.ip,
    'Connection: ' + rows.connection,
    'Time: ' + when,
  ].join('\n');
  // PURE ENDS

  const card = document.getElementById('before-you-call');
  if (!card) return;

  /* The limits of the test. The data line on the card states them, so change
     both together. At most FILES downloads of the FILE are ever started. */
  const FILE = '/assets/data/speed-test.bin';
  const FILES = 20; // of 1,000,000 bytes each
  const AT_ONCE = 4;
  const ALL_MS = 12000;
  const DOWNLOAD_MS = 8000;
  const PINGS = 5; // after one that is thrown away

  const find = (part) => card.querySelector(part);
  const panel = find('.byc-card');
  const sheet = find('.byc-sheet');
  const close = find('.byc-close');
  const text = find('.byc-text');
  const cell = (row) => find('[data-row="' + row + '"]');
  const get = find('.byc-get');
  const test = find('.byc-test');
  const stop = find('.byc-stop');
  const copy = find('.byc-copy');
  const say = find('.byc-say');
  const heard = find('.byc-heard');
  const result = find('.byc-result');
  const scope = find('.byc-scope');
  const hand = find('.byc-hand');
  const why = find('.byc-why');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const rows = { browser: 'not checked', system: 'not checked', ip: 'not checked', connection: 'not tested' };

  let gathering = null; // the details, while they are being fetched
  let running = null; // the test's AbortController, while it runs
  let startedAt = 0;
  let stopped = false;
  let asked = 0;

  const fill = (row, value) => {
    rows[row] = value;
    cell(row).textContent = value;
  };

  // A screen reader only speaks when the text changes, so empty it first.
  const tell = (node, text) => {
    node.textContent = '';
    setTimeout(() => { node.textContent = text; }, 50);
  };

  // Every request is new, so nothing on the way can answer from memory.
  const request = (url, signal) => {
    asked += 1;
    return fetch(url + '?n=' + Date.now() + '-' + asked, { cache: 'no-store', credentials: 'same-origin', signal });
  };

  const within = (ms, outer) => {
    const own = new AbortController();
    const timer = setTimeout(() => own.abort(), ms);
    const also = () => own.abort();
    if (outer) outer.addEventListener('abort', also);
    if (outer && outer.aborted) own.abort();
    return {
      control: own,
      done: () => {
        clearTimeout(timer);
        if (outer) outer.removeEventListener('abort', also);
      },
    };
  };

  /* ------ BROWSER, SYSTEM, ADDRESS ------ */

  const machine = async () => {
    const hints = navigator.userAgentData;
    const seen = {
      ua: navigator.userAgent,
      platform: hints ? hints.platform : '',
      version: '',
      touch: navigator.maxTouchPoints || 0,
      short: Math.min(window.screen.width, window.screen.height),
    };
    fill('browser', browserName(seen.ua, hints && hints.brands));
    if (hints && hints.getHighEntropyValues) {
      try {
        const high = await Promise.race([
          hints.getHighEntropyValues(['platformVersion']),
          new Promise((resolve) => setTimeout(resolve, 2000, {})),
        ]);
        seen.version = high.platformVersion || '';
      } catch (_) {
        // Refused: the row says the wider thing.
      }
    }
    fill('system', systemName(seen));
  };

  const address = async () => {
    const limit = within(5000);
    let ip = '';
    try {
      const answer = await request('/cdn-cgi/trace', limit.control.signal);
      if (answer.ok) ip = readTrace(await answer.text());
    } catch (_) {}
    limit.done();
    fill('ip', ip || 'Could not get it here');
  };

  const details = () => {
    if (gathering) return gathering;
    fill('ip', 'Looking...');
    gathering = Promise.all([machine(), address()]).then(() => {
      gathering = null;
    });
    return gathering;
  };

  // The box for copying by hand lies over the rows, so that nothing moves.
  const cover = (on) => {
    hand.hidden = !on;
    sheet.classList.toggle('covered', on);
  };

  // The first press opens the card. Later presses look again.
  get.addEventListener('click', async () => {
    if (gathering) return;
    say.textContent = '';
    cover(false);
    if (panel.hidden) {
      panel.hidden = false;
      tell(heard, 'Your details are shown below.');
    }
    await details();
    tell(heard, 'Browser: ' + rows.browser + '. System: ' + rows.system + '. Public IP address: ' + rows.ip + '.');
  });

  /* ------ THE CONNECTION TEST ------ */

  const pingOnce = async (signal) => {
    const limit = within(3000, signal);
    try {
      const began = performance.now();
      const answer = await request('/cdn-cgi/trace', limit.control.signal);
      const took = performance.now() - began;
      await answer.text();
      return took;
    } finally {
      limit.done();
    }
  };

  const download = async (signal) => {
    const limit = within(DOWNLOAD_MS, signal);
    const marks = { firstAt: 0, firstBytes: 0, fromAt: null, fromBytes: 0, lastAt: 0, bytes: 0 };
    let started = 0;
    const count = (size) => {
      const now = performance.now();
      marks.bytes += size;
      marks.lastAt = now;
      if (!marks.firstAt) {
        marks.firstAt = now;
        marks.firstBytes = marks.bytes;
      } else if (marks.fromAt === null && (now - marks.firstAt >= 1000 || marks.bytes >= 5e6)) {
        marks.fromAt = now;
        marks.fromBytes = marks.bytes;
      }
    };
    const stream = async () => {
      while (started < FILES && !limit.control.signal.aborted) {
        started += 1;
        const answer = await request(FILE, limit.control.signal);
        if (!answer.ok) throw new Error('payload ' + answer.status);
        if (answer.body && answer.body.getReader) {
          const reader = answer.body.getReader();
          for (;;) {
            const part = await reader.read();
            if (part.done) break;
            count(part.value.byteLength);
          }
        } else {
          count((await answer.arrayBuffer()).byteLength);
        }
      }
    };
    try {
      await Promise.all(Array.from({ length: AT_ONCE }, stream));
    } catch (error) {
      // Running out of time is how a slow line ends the test. Anything else is
      // a failure, and the other streams stop with it.
      if (!limit.control.signal.aborted) {
        limit.control.abort();
        throw error;
      }
    } finally {
      limit.done();
    }
    return speed(marks);
  };

  const measure = async (signal) => {
    const times = [await pingOnce(signal)];
    for (let i = 0; i < PINGS; i += 1) times.push(await pingOnce(signal));
    const mbps = await download(signal);
    if (!mbps) throw new Error('nothing arrived');
    return words(responseTime(times), mbps);
  };

  // Test and Stop share one place. Focus follows whichever is there.
  const testing = (on) => {
    const from = on ? test : stop;
    const to = on ? stop : test;
    const had = document.activeElement === from;
    from.hidden = true;
    to.hidden = false;
    if (had) to.focus({ preventScroll: true });
  };

  stop.addEventListener('click', () => {
    // The second half of a double press on Test lands here: not a wish to stop.
    if (!running || performance.now() - startedAt < 500) return;
    stopped = true;
    running.abort();
  });

  test.addEventListener('click', async () => {
    if (running) return;
    const control = new AbortController();
    running = control;
    startedAt = performance.now();
    stopped = false;
    say.textContent = '';
    rows.connection = 'test not finished';
    result.textContent = 'Testing...';
    scope.textContent = '';
    testing(true);
    tell(heard, 'Testing your connection.');

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      control.abort();
    }, ALL_MS);

    let found = '';
    try {
      found = await measure(control.signal);
    } catch (_) {}
    clearTimeout(timer);
    running = null;

    if (stopped) {
      rows.connection = 'test stopped before it finished';
      result.textContent = 'Test stopped';
    } else if (found) {
      rows.connection = found + ' (this browser, on this network, to this website)';
      result.textContent = found;
      scope.textContent = 'This browser, on this network, to this website.';
    } else {
      rows.connection = timedOut ? 'test ran out of time' : 'test could not finish';
      result.textContent = timedOut ? 'The test ran out of time' : 'The test could not finish';
    }
    testing(false);
    tell(heard, result.textContent + '.');
  });

  /* ------ COPY ------ */

  // How low something may end: above the phone's Call bar, and above anything
  // floating in its way ("Stop the snow", the New Year pill). The same rule as
  // find-the-risks.js.
  const floor = (box) => {
    const bar = document.querySelector('.mobile-cta-bar');
    let bottom = window.innerHeight - (bar ? bar.offsetHeight : 0) - 12;
    document.querySelectorAll('.mobile-cta-bar ~ *').forEach((node) => {
      const style = getComputedStyle(node);
      if (style.position !== 'fixed' || style.pointerEvents === 'none') return;
      const over = node.getBoundingClientRect();
      if (over.top > window.innerHeight / 2 && over.left < box.right && over.right > box.left) bottom = Math.min(bottom, over.top - 12);
    });
    return bottom;
  };

  // Move the page as little as possible: the sentence and the text under it go
  // below the menu and above the foot. The box itself is as tall as the rows,
  // so it is measured by what is in it.
  const show = () => {
    const across = text.getBoundingClientRect();
    const box = { left: across.left, right: across.right, top: why.getBoundingClientRect().top, bottom: close.getBoundingClientRect().bottom };
    let by = Math.max(0, box.bottom - floor(box));
    if (box.top - by < 90) by = box.top - 90;
    if (by) window.scrollBy({ top: by, behavior: calm.matches ? 'instant' : 'smooth' });
  };

  const shut = () => {
    cover(false);
    say.textContent = '';
    copy.focus({ preventScroll: true });
  };
  close.addEventListener('click', shut);
  hand.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') shut();
  });

  copy.addEventListener('click', async () => {
    if (gathering) {
      tell(say, 'Still getting your details. Press Copy again in a moment.');
      return;
    }
    const lines = report(rows, new Date().toLocaleString('en-US', {
      weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
    }));
    try {
      await navigator.clipboard.writeText(lines);
      cover(false);
      tell(say, 'Copied');
    } catch (_) {
      // Some in-app browsers refuse the clipboard. Show the words to copy by hand.
      text.value = lines;
      cover(true);
      text.focus({ preventScroll: true });
      text.select();
      say.textContent = '';
      show();
    }
  });
})();
