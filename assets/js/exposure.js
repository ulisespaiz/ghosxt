/* The exposure check. Step 1 shows what this page learned when it was opened.
   Step 2 asks /api/exposure/domain about a domain and shows the answer. The
   wording of every result is written in src/exposure.js, not here.

   Every slot on the page is there from the start and only its text changes, so
   nothing moves when an answer arrives. Nothing is stored in the browser, and
   the domain goes out in the body of the request, never in an address. */
(function () {
  const get = (id) => document.getElementById(id);
  const form = get('exposureForm');
  if (!form) return;

  /* ------ STEP 1: what the page already knows ------ */

  const fact = (name, text) => {
    const slot = document.querySelector('[data-fact="' + name + '"]');
    slot.textContent = text;
    // Long names are cut off with dots on a phone. This keeps the rest reachable.
    slot.title = text;
  };

  // Chrome and its relatives say what they are. Everyone else gets a light read
  // of the user agent text, and "Not shared" when that does not settle it.
  const browser = () => {
    const data = navigator.userAgentData;
    if (data && data.brands && data.brands.length) {
      const real = data.brands.filter((one) => !/not.*brand/i.test(one.brand));
      const best = real.find((one) => one.brand !== 'Chromium') || real[0];
      if (best) return best.brand + ' ' + best.version + (data.platform ? ' on ' + data.platform : '');
    }
    const agent = navigator.userAgent;
    // Order matters: Edge, Opera and Samsung also say Chrome, and Chrome says Safari.
    const match = [
      ['Edge', /Edg(?:A|iOS)?\/(\d+)/],
      ['Opera', /OPR\/(\d+)/],
      ['Samsung Internet', /SamsungBrowser\/(\d+)/],
      ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
      ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
      ['Safari', /Version\/(\d+)[\d.]* (?:Mobile\/\S+ )?Safari/],
    ].map(([name, test]) => [name, test.exec(agent)]).find(([, hit]) => hit);
    // Android also says Linux, so it comes first. An iPad can say it is a Mac.
    const system = [
      ['iOS', /iPhone|iPod/],
      ['iPadOS', /iPad/],
      ['Android', /Android/],
      ['Windows', /Windows/],
      ['ChromeOS', /CrOS/],
      [navigator.maxTouchPoints > 1 ? 'macOS or iPadOS' : 'macOS', /Macintosh/],
      ['Linux', /Linux/],
    ].filter(([, test]) => test.test(agent)).map(([name]) => name)[0] || '';
    const name = match ? match[0] + ' ' + match[1][1] : '';
    return name && system ? name + ' on ' + system : name || system || 'Not shared';
  };

  let zone = '';
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch (_) {}
  fact('browser', browser());
  fact('device', [screen.width + ' x ' + screen.height, zone, navigator.language].filter(Boolean).join(', '));

  const country = (code) => {
    // XX and T1 are the codes for "unknown" and Tor, not countries.
    if (!/^[A-Z]{2}$/.test(code || '') || code === 'XX') return '';
    try {
      return new Intl.DisplayNames(['en'], { type: 'region' }).of(code);
    } catch (_) {
      return code;
    }
  };

  fetch('/api/exposure/me', { cache: 'no-store' })
    .then((response) => (response.ok ? response.json() : Promise.reject()))
    .then((me) => {
      const place = [me.city, me.region !== me.city && me.region, me.country !== 'US' && country(me.country)].filter(Boolean);
      fact('location', place.join(', ') || country(me.country) || 'Not known');
      fact('provider', me.provider || 'Not known');
      fact('ip', me.ip || 'Not known');
    })
    .catch(() => ['location', 'provider', 'ip'].forEach((name) => fact(name, 'Could not look this up right now.')));

  /* ------ STEP 2: the domain ------ */

  const field = get('exposureDomain');
  const go = get('exposureGo');
  const error = get('exposureError');
  const verdict = get('exposureVerdict');
  const advice = get('exposureAdvice');
  const extra = get('exposureExtra');
  const copy = get('exposureCopy');
  const copied = get('exposureCopied');
  const rows = Array.from(document.querySelectorAll('#exposureRows [data-row]'));
  let report = null;

  const paragraphs = (box, lines, raw) => {
    box.replaceChildren(...lines.map((line) => {
      const p = document.createElement('p');
      p.textContent = line;
      return p;
    }));
    if (raw && raw.length) {
      const pre = document.createElement('pre');
      pre.textContent = raw.join('\n');
      box.append(pre);
    }
  };

  const show = (state, forText, title, summary) => {
    verdict.dataset.verdict = state;
    verdict.querySelector('.xc-for').textContent = forText;
    verdict.querySelector('h3').textContent = title;
    verdict.querySelector('.xc-summary').textContent = summary;
  };

  const showRow = (row, status, label, line, more, raw) => {
    row.dataset.status = status;
    row.querySelector('.xc-status').textContent = label;
    row.querySelector('.xc-line').textContent = line;
    paragraphs(row.querySelector('.xc-more'), more, raw);
  };

  // What the page says before a check, put back while the next one runs.
  const atRest = {
    lines: rows.map((row) => row.querySelector('.xc-line').textContent),
    advice: advice.textContent,
    extra: extra.querySelector('p').textContent,
  };
  const reset = () => {
    report = null;
    copy.disabled = true;
    copied.textContent = '';
    rows.forEach((row, i) => {
      row.querySelector('details').open = false;
      showRow(row, '', 'Not checked', atRest.lines[i], ['Run the check to see this.']);
    });
    extra.open = false;
    paragraphs(extra.querySelector('.xc-more'), [atRest.extra]);
    advice.textContent = atRest.advice;
  };

  const showReport = () => {
    show(report.verdict, 'Result for ' + report.domain, report.title, report.summary);
    report.rows.forEach((one) => {
      const row = rows.find((node) => node.dataset.row === one.id);
      if (row) showRow(row, one.status, one.label, one.line, one.more.length || one.raw.length ? one.more : ['Nothing more to show.'], one.raw);
    });
    advice.textContent = report.advice;
    paragraphs(extra.querySelector('.xc-more'), report.extra);
    copy.disabled = false;
  };

  const fail = (message) => {
    show('', 'Your result', 'Nothing checked yet', 'Type a domain above and the answer shows up here, with the evidence below it.');
    error.textContent = message;
    field.setAttribute('aria-invalid', 'true');
    field.focus();
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (go.disabled) return;
    error.textContent = '';
    field.removeAttribute('aria-invalid');
    reset();
    if (!field.value.trim()) {
      fail('Type your domain first, like yourcompany.com.');
      return;
    }
    // A disabled button loses the focus. Give it back afterwards.
    const hadFocus = document.activeElement === go;
    go.disabled = true;
    go.firstElementChild.textContent = 'Checking...';
    show('', 'Your result', 'Checking...', 'Asking public DNS. This takes a few seconds at most.');
    let problem = '';
    const giveUp = new AbortController();
    const timer = setTimeout(() => giveUp.abort(), 15000);
    try {
      const response = await fetch('/api/exposure/domain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: field.value }),
        signal: giveUp.signal,
      });
      // An answer that is not JSON came from the server, not from this code, so
      // it is not the visitor's connection either.
      const answer = await response.json().catch(() => null);
      if (response.ok) report = answer;
      else problem = answer && answer.error;
    } catch (_) {
      problem = 'The check did not get through. Look at your connection and try again.';
    }
    clearTimeout(timer);
    go.disabled = false;
    if (hadFocus) go.focus({ preventScroll: true });
    go.firstElementChild.textContent = 'Check my domain';
    if (!report) {
      fail(problem || 'Something went wrong on our side. Try again in a minute.');
      return;
    }
    showReport();
    // The result is a live region, so a screen reader reads it out without the
    // focus moving. On a phone, drop the keyboard so it does not cover the answer.
    if (window.matchMedia('(pointer: coarse)').matches) field.blur();
    const box = verdict.getBoundingClientRect();
    if (box.top < 90 || box.bottom > window.innerHeight - 70) verdict.scrollIntoView({ block: 'start' });
  });

  const asText = () => [
    'Exposure check for ' + report.domain + ', ' + new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    '',
    'Result: ' + report.title,
    report.summary,
    '',
    ...report.rows.flatMap((one, i) => [
      rows[i].querySelector('h3').textContent + ': ' + one.label + '. ' + one.line,
      ...one.raw.map((record) => '  ' + record),
    ]),
    ...report.extra,
    '',
    'What to do about it: ' + report.advice,
    '',
    'Read from public DNS by https://ghosxt.com/exposure-check',
  ].join('\n');

  copy.addEventListener('click', async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(asText());
      copied.textContent = 'Copied. Send it to whoever runs your email.';
    } catch (_) {
      copied.textContent = 'Your browser blocked the copy. Select the text instead.';
    }
  });
})();
