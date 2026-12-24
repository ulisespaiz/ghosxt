/* Patch Tuesday: from the second Tuesday of the month through that Friday, one
   line at the top of the page links to this month's report on the blog.

   main.js fetches this file only on those days. The report is found in
   /feed.xml, and there is no banner until this month's report is in it, so it
   never points at last month's.

   It must not move the page. Where a page has the "Existing client" strip, the
   line goes inside it and is taken straight back out if the strip changed
   height. Elsewhere it is a bar laid over the empty space at the top of the
   page, left out when there is not enough of it. The x keeps it away until the
   tab is closed. Nothing is sent. */
(function () {
  // false: "Patch Tuesday. See our report." true: the report's own title.
  const USE_TITLE = false;

  const ID = 'patch-tuesday';
  const CACHE = 'patch-tuesday-report';
  const from = new Date(Number(document.currentScript.dataset.from));
  const until = Number(document.currentScript.dataset.until);
  const month = from.getFullYear() + '-' + from.getMonth();
  const preview = /^(localhost|127\.0\.0\.1|.+\.workers\.dev)$/.test(location.hostname) &&
    new URLSearchParams(location.search).get('season') === ID;

  const page = (path) => path.replace(/(\.html|\/)$/, '');

  /* ------ THE REPORT: the newest one in the feed for this month ------ */

  const pick = (xml) => {
    const feed = new DOMParser().parseFromString(xml, 'text/xml');
    if (feed.querySelector('parsererror') || !feed.querySelector('channel')) throw new Error('not a feed');
    const field = (item, name) => ((item.querySelector(name) || {}).textContent || '').trim();
    const reports = Array.from(feed.querySelectorAll('item')).map((item) => {
      let path = '';
      try {
        path = new URL(field(item, 'link'), location.origin).pathname;
      } catch (_) {}
      return { path: path, title: field(item, 'title'), date: new Date(field(item, 'pubDate')) };
    // The path alone, so a preview stays on the preview.
    }).filter((one) => /^\/blog\/[\w-]*patch-tuesday[\w-]*(\.html)?$/.test(one.path) && one.title && !Number.isNaN(one.date.getTime()))
      .sort((a, b) => b.date - a.date);
    // Publishing dates are midnight UTC: read them in UTC, or California gets
    // the day before.
    const found = reports.find((one) => one.date.getUTCFullYear() === from.getFullYear() && one.date.getUTCMonth() === from.getMonth());
    if (found) return { report: found, keep: true };
    // Only for ?season=patch-tuesday on a preview: "today" may be in a month
    // with no report yet, so show the newest there is. Real visits never do.
    return { report: preview ? reports[0] : null, keep: !preview };
  };

  // Kept for the tab: a report for the rest of the session, "not published
  // yet" for an hour.
  const find = async () => {
    try {
      const kept = JSON.parse(sessionStorage.getItem(CACHE));
      if (kept && kept.month === month && (kept.path || Date.now() - kept.at < 36e5)) return kept.path ? kept : null;
    } catch (_) {}
    const giveUp = new AbortController();
    const timer = setTimeout(() => giveUp.abort(), 4000);
    try {
      const answer = await fetch('/feed.xml', { signal: giveUp.signal });
      if (!answer.ok) return null;
      const { report, keep } = pick(await answer.text());
      if (keep) {
        try {
          sessionStorage.setItem(CACHE, JSON.stringify({ month: month, at: Date.now(), path: report && report.path, title: report && report.title }));
        } catch (_) {}
      }
      return report;
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  /* ------ THE LINE ------ */

  const make = (tag, props, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  const show = (report) => {
    if (Date.now() >= until || page(location.pathname) === page(report.path)) return;
    const main = document.querySelector('main');
    if (!main) return;
    const strip = main.querySelector(':scope > .existing-client-callout');

    const style = make('style', {
      textContent: [
        '.ptb-on{position:relative;padding-left:46px;padding-right:46px}',
        '.ptb-bar{position:absolute;left:0;width:100%;box-sizing:border-box;z-index:890}',
        '.ptb-news,.ptb-help{display:inline-block;margin:0 .6em}',
        '.ptb-news strong{color:#000}',
        // 44px to touch. From the top of a one-line strip, so none of it goes under the menu bar.
        '.ptb-hide{position:absolute;right:0;top:max(0px,calc(50% - 22px));z-index:2;width:44px;height:44px;margin:0;padding:0 0 5px;border:0;background:none;color:#000;font:400 22px/1 Roboto,sans-serif;cursor:pointer;touch-action:manipulation}',
        '.ptb-hide:hover{color:#b71c1c}',
        '.ptb-hide:focus-visible{outline:3px solid #000;outline-offset:-4px}',
        '@media print{.ptb-bar,.ptb-news,.ptb-hide{display:none}}',
      ].join('\n'),
    });

    const link = (text) => make('a', { href: report.path }, text);
    const title = () => {
      const parts = report.title.split('Patch Tuesday');
      return parts.flatMap((part, i) => (i ? [make('strong', {}, 'Patch Tuesday'), part] : [part]));
    };
    const news = make('span', { className: 'ptb-news' }, ...(USE_TITLE
      ? [...title(), /[.!?]$/.test(report.title) ? ' ' : '. ', link('Read the report'), '.']
      : [make('strong', {}, 'Patch Tuesday.'), ' ', link('See our report'), '.']));
    const hide = make('button', { type: 'button', className: 'ptb-hide' }, '\u00d7');
    hide.setAttribute('aria-label', 'Hide the Patch Tuesday notice');

    let bar = null;
    let own = null;
    let support = null;
    let lines = [];

    // Put the strip's own words back, the very same nodes.
    const restore = () => {
      if (!own) return;
      strip.replaceChildren(...own);
      strip.classList.remove('ptb-on');
      own = null;
    };

    // The full support line first, the short one next, no banner last. All in
    // one task, so nothing that does not fit is ever painted.
    const fitStrip = () => {
      restore();
      const height = strip.getBoundingClientRect().height;
      const words = Array.from(strip.childNodes);
      for (const help of lines) {
        own = words;
        strip.classList.add('ptb-on');
        strip.replaceChildren(news, ' ', help, hide);
        if (Math.abs(strip.getBoundingClientRect().height - height) < 0.5) return;
        restore();
      }
    };

    // Is there any text, picture, control or drawn box where the bar would go?
    const covers = () => {
      const box = bar.getBoundingClientRect();
      const bottom = Math.max(box.bottom, hide.getBoundingClientRect().bottom) + 2;
      const inZone = (rect) => rect.width > 1 && rect.height > 1 && rect.top < bottom && rect.bottom > box.top + 0.5;
      // The menu bar, the cookie notice and the Call bar float above the page.
      const floats = (node) => {
        for (let at = node; at && at !== document.body; at = at.parentElement) {
          if (at.matches('.navbar') || getComputedStyle(at).position === 'fixed') return true;
        }
        return false;
      };
      const range = document.createRange();
      return Array.from(document.body.querySelectorAll('*')).some((node) => {
        if (bar.contains(node) || node.matches('script,style,noscript')) return false;
        const rects = Array.from(node.childNodes).filter((child) => child.nodeType === 3 && child.data.trim()).flatMap((child) => {
          range.selectNodeContents(child);
          return Array.from(range.getClientRects());
        });
        const rect = node.getBoundingClientRect();
        let hit = rects.some(inZone);
        if (!hit && inZone(rect)) {
          const css = getComputedStyle(node);
          // A full-width background is scenery. A smaller box is something.
          hit = node.matches('img,svg,video,canvas,iframe,input,button,select,textarea,i') ||
            (rect.width < document.documentElement.clientWidth - 2 &&
              (css.backgroundImage !== 'none' || !/^(rgba\(0, 0, 0, 0\)|rgb\(255, 255, 255\))$/.test(css.backgroundColor) ||
                parseFloat(css.borderTopWidth) > 0 || css.boxShadow !== 'none'));
        }
        return hit && getComputedStyle(node).visibility !== 'hidden' && !floats(node);
      });
    };

    const fitBar = () => {
      bar.style.top = '';
      bar.style.visibility = 'hidden';
      // Level with the top of <main>, also where main centres its children
      // (the 404 page).
      const off = main.getBoundingClientRect().top - bar.getBoundingClientRect().top;
      if (off) bar.style.top = bar.offsetTop + off + 'px';
      if (!covers()) bar.style.visibility = '';
    };

    const fit = () => {
      // Moving the words drops the keyboard focus: hand it back to the same
      // control, or to the copy of it.
      const home = bar || strip;
      const focused = document.activeElement;
      const held = home.contains(focused);
      if (strip) fitStrip();
      else fitBar();
      if (!held || document.activeElement === focused) return;
      const href = focused.getAttribute('href');
      const again = focused.isConnected ? focused : home.querySelector(href ? 'a[href="' + href + '"]' : '.ptb-hide');
      if (again) again.focus({ preventScroll: true });
    };

    let queued = false;
    const refit = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (style.isConnected) fit();
      });
    };
    const remove = () => {
      window.removeEventListener('resize', refit);
      if (document.fonts) document.fonts.removeEventListener('loadingdone', refit);
      restore();
      if (bar) bar.remove();
      style.remove();
    };
    const expire = () => {
      if (Date.now() >= until) remove();
    };

    hide.addEventListener('click', () => {
      try {
        sessionStorage.setItem(ID, 'off');
      } catch (_) {}
      const held = document.activeElement === hide;
      remove();
      // A keyboard user lands on the link that was next to the x.
      if (held && support) support.focus({ preventScroll: true });
    });

    document.head.appendChild(style);
    if (strip) {
      support = strip.querySelector('a');
      if (!support) return;
      // Copies, so nothing that was already on screen is seen to move.
      const full = make('span', { className: 'ptb-help' }, ...Array.from(strip.childNodes, (node) => node.cloneNode(true)));
      const brief = make('span', { className: 'ptb-help' }, 'Existing client? ', make('a', { href: support.getAttribute('href') }, 'Get support'), '.');
      lines = [full, brief];
    } else {
      bar = make('div', { className: 'existing-client-callout ptb-bar' }, news, hide);
      main.prepend(bar);
    }
    fit();
    window.addEventListener('resize', refit);
    if (document.fonts) document.fonts.addEventListener('loadingdone', refit);
    // Pages that animate their first screen get a second look.
    if (bar) setTimeout(refit, 2000);
    setTimeout(remove, until - Date.now());
    document.addEventListener('visibilitychange', expire);
  };

  find().then((report) => {
    if (!report) return;
    // Measure in Roboto, not in the stand-in font.
    return (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => show(report));
  });
})();
