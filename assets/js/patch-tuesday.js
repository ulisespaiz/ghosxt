/* Patch Tuesday: from the second Tuesday of the month through that Friday, one
   line at the top of the page links to this month's report on the blog.

   main.js fetches this file only on those days. The report is found in
   /feed.xml, and there is no banner until this month's report is in it, so it
   never points at last month's.

   It must not move the page. Where a page has the "Existing client" strip, the
   line goes inside it and is taken straight back out if the strip changed
   height. Where there is no room for both, on phones, it has the strip to
   itself on Patch Tuesday and the day after, and the x brings the support line
   back. To see the two days after that on a preview, add
   ?season=patch-tuesday&at=late. Elsewhere it is a bar laid over the empty space at the top of the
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
  // main.js says when ?season=patch-tuesday is why this is running.
  const preview = document.currentScript.dataset.preview === '1';

  // A preview starts on day one. "at=late" shows it as days three and four.
  const late = preview && new URLSearchParams(location.search).get('at') === 'late';

  // audit/tests/patch-tuesday.test.mjs cuts out and runs what is between these two marks.
  // ALONE BEGINS
  // The first moment the banner may no longer stand in the strip without the
  // support line: Thursday 00:00. Counted in calendar days, because clocks change.
  const aloneEnds = (from) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + 2).getTime();
  const mayStandAlone = (now, from) => now < aloneEnds(from);
  // ALONE ENDS

  const page = (path) => path.replace(/(\.html|\/)$/, '');

  /* ------ THE REPORT: this month's, out of the feed ------ */

  // audit/tests/patch-tuesday.test.mjs cuts out and runs what is between these two marks.
  // REPORT BEGINS
  // posts: { path, title, date } from the feed. from: midnight of the run's
  // Tuesday. The address has to name that month and year, and the post cannot
  // be older than that Tuesday. Of several, the first published is the report
  // and the rest are follow-ups.
  const choose = (posts, from, preview) => {
    const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    const address = (month, year) => new RegExp('^/blog/' + month + '-' + year + '-patch-tuesday(-[\\w-]*)?(\\.html)?$');
    const dated = posts.map((post) => ({ path: post.path, title: post.title, time: new Date(post.date).getTime() }))
      .filter((post) => post.title && !Number.isNaN(post.time))
      .sort((a, b) => a.time - b.time);
    // Publishing dates are midnight UTC, so the Tuesday is too: by local time,
    // California would get the day before.
    const tuesday = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
    const wanted = address(MONTHS[from.getMonth()], from.getFullYear());
    const found = dated.find((post) => wanted.test(post.path) && post.time >= tuesday);
    if (found || !preview) return found || null;
    // Only for ?season=patch-tuesday: "today" may be in a month with no report
    // yet, so show the newest there is. Real visits never do.
    const any = address('(' + MONTHS.join('|') + ')', '\\d{4}');
    return dated.filter((post) => any.test(post.path)).pop() || null;
  };
  // REPORT ENDS

  const read = (xml) => {
    const feed = new DOMParser().parseFromString(xml, 'text/xml');
    if (feed.querySelector('parsererror') || !feed.querySelector('channel')) throw new Error('not a feed');
    const field = (item, name) => ((item.querySelector(name) || {}).textContent || '').trim();
    return Array.from(feed.querySelectorAll('item')).map((item) => {
      let path = '';
      try {
        // The path alone, so a preview stays on the preview.
        path = new URL(field(item, 'link'), location.origin).pathname;
      } catch (_) {}
      return { path: path, title: field(item, 'title'), date: field(item, 'pubDate') };
    });
  };

  // Kept for the tab: a report for the rest of the session, "not published
  // yet" for an hour, a feed that failed for ten minutes. A preview keeps
  // nothing, so it always shows what the feed holds now.
  const remember = (what) => {
    if (preview) return;
    try {
      sessionStorage.setItem(CACHE, JSON.stringify(Object.assign({ month: month }, what)));
    } catch (_) {}
  };

  const find = async () => {
    try {
      const kept = !preview && JSON.parse(sessionStorage.getItem(CACHE));
      if (kept && kept.month === month && (kept.path || Date.now() < kept.again)) return kept.path ? kept : null;
    } catch (_) {}
    const giveUp = new AbortController();
    const timer = setTimeout(() => giveUp.abort(), 4000);
    try {
      const answer = await fetch('/feed.xml', { signal: giveUp.signal });
      if (!answer.ok) throw new Error('no feed');
      const report = choose(read(await answer.text()), from, preview);
      remember(report ? { path: report.path, title: report.title } : { again: Date.now() + 36e5 });
      return report;
    } catch (_) {
      // A tick later: leaving the page also cuts the fetch off, and that is
      // not the feed's fault.
      setTimeout(() => remember({ again: Date.now() + 6e5 }), 0);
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
        // For reduced motion main.css gives everything a very short transition,
        // and a height read right after a change would be the old one.
        '.ptb-still,.ptb-still *,.ptb-bar,.ptb-bar *{transition:none!important}',
        '.ptb-on{position:relative;padding-left:46px;padding-right:46px}',
        '.ptb-bar{position:absolute;left:0;width:100%;box-sizing:border-box;z-index:890}',
        '.ptb-news,.ptb-help{display:inline-block;margin:0 .6em}',
        '.ptb-news strong{color:#000}',
        // 44px to touch. From the top of a one-line strip, so none of it goes under the menu bar.
        '.ptb-hide{position:absolute;right:0;top:max(0px,calc(50% - 22px));z-index:2;width:44px;height:44px;margin:0;padding:0 0 5px;border:0;background:none;color:#000;font:400 22px/1 Roboto,sans-serif;cursor:pointer;touch-action:manipulation}',
        '.ptb-hide:hover{color:#b71c1c}',
        '.ptb-hide:focus-visible{outline:3px solid #000;outline-offset:-4px}',
        // On paper the support line stays. Where the banner stood alone, it does.
        '@media print{.ptb-bar,.ptb-hide,.ptb-news:has(~.ptb-help){display:none}}',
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
    const name = 'Hide the Patch Tuesday notice';
    hide.setAttribute('aria-label', name);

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

    // The full support line first, the short one next, then for two days the
    // banner by itself, and no banner last. All in one task, so nothing that
    // does not fit is ever painted.
    const fitStrip = () => {
      restore();
      const height = strip.getBoundingClientRect().height;
      const words = Array.from(strip.childNodes);
      const choices = !late && mayStandAlone(Date.now(), from) ? [...lines, null] : lines;
      for (const help of choices) {
        own = words;
        strip.classList.add('ptb-on');
        strip.replaceChildren(...(help ? [news, ' ', help, hide] : [news, hide]));
        // Alone, the x is the only way back to the support link.
        hide.setAttribute('aria-label', help ? name : name + ' and show the support link');
        if (Math.abs(strip.getBoundingClientRect().height - height) < 0.5) return;
        restore();
      }
    };

    // Is there any text, picture, control or drawn box where the bar would go?
    const covers = () => {
      const box = bar.getBoundingClientRect();
      const bottom = Math.max(box.bottom, hide.getBoundingClientRect().bottom) + 2;
      const inZone = (rect) => rect.width > 1 && rect.height > 1 && rect.top < bottom && rect.bottom > box.top + 0.5;
      // The cookie notice and the Call bar float above the page.
      const floats = (node) => {
        for (let at = node; at && at !== document.body; at = at.parentElement) {
          if (getComputedStyle(at).position === 'fixed') return true;
        }
        return false;
      };
      const range = document.createRange();
      const inWords = (child) => {
        if (child.nodeType !== 3 || !child.data.trim()) return false;
        range.selectNodeContents(child);
        return Array.from(range.getClientRects()).some(inZone);
      };
      const inWay = (node) => {
        if (node === bar || node.matches('script,style,noscript,.navbar')) return false;
        const rect = node.getBoundingClientRect();
        // Only the top of the page can be under the bar: a box that starts well
        // below it is skipped with all that is in it. This is what keeps the
        // look short on long pages.
        if (rect.top > bottom + 200) return false;
        if (!rect.width && !rect.height && getComputedStyle(node).display === 'none') return false;
        let hit = Array.from(node.childNodes).some(inWords);
        if (!hit && inZone(rect)) {
          const css = getComputedStyle(node);
          // A full-width background is scenery. A smaller box is something.
          hit = node.matches('img,svg,video,canvas,iframe,input,button,select,textarea,i') ||
            (rect.width < document.documentElement.clientWidth - 2 &&
              (css.backgroundImage !== 'none' || !/^(rgba\(0, 0, 0, 0\)|rgb\(255, 255, 255\))$/.test(css.backgroundColor) ||
                parseFloat(css.borderTopWidth) > 0 || css.boxShadow !== 'none'));
        }
        if (hit && getComputedStyle(node).visibility !== 'hidden' && !floats(node)) return true;
        return Array.from(node.children).some(inWay);
      };
      return Array.from(document.body.children).some(inWay);
    };

    const fitBar = () => {
      // Level with the top of <main>, also where main centres its children
      // (the 404 page). Written only when it is off, so a refit on a page that
      // has not changed makes no work for the browser.
      const off = main.getBoundingClientRect().top - bar.getBoundingClientRect().top;
      if (Math.abs(off) > 0.5) bar.style.top = bar.offsetTop + off + 'px';
      const hidden = covers() ? 'hidden' : '';
      if (bar.style.visibility !== hidden) bar.style.visibility = hidden;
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
      // Where the support link has just made way, the x is what brings it back.
      const again = focused.isConnected ? focused : (href && home.querySelector('a[href="' + href + '"]')) || home.querySelector('.ptb-hide') || home.querySelector('a');
      if (again) again.focus({ preventScroll: true });
    };

    let watch = null;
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
      document.removeEventListener('visibilitychange', expire);
      if (document.fonts) document.fonts.removeEventListener('loadingdone', refit);
      if (watch) watch.disconnect();
      restore();
      if (strip) {
        // Let the old padding land before transitions come back.
        strip.getBoundingClientRect();
        strip.classList.remove('ptb-still');
      }
      if (bar) bar.remove();
      style.remove();
    };
    // A tab left open: gone after Friday, and in the strip the support line is
    // back from Thursday.
    const expire = () => {
      if (Date.now() >= until) remove();
      else if (strip) refit();
    };

    hide.addEventListener('click', () => {
      try {
        sessionStorage.setItem(ID, 'off');
      } catch (_) {}
      const held = document.activeElement === hide;
      remove();
      if (!held) return;
      // A keyboard user lands on the link that was next to the x, or where
      // there was none, at the start of the page's content.
      if (support) {
        support.focus({ preventScroll: true });
        return;
      }
      main.setAttribute('tabindex', '-1');
      main.style.outline = 'none';
      main.addEventListener('blur', () => {
        main.removeAttribute('tabindex');
        main.style.outline = '';
        if (!main.getAttribute('style')) main.removeAttribute('style');
      }, { once: true });
      main.focus({ preventScroll: true });
    });

    document.head.appendChild(style);
    if (strip) {
      support = strip.querySelector('a');
      if (!support) return;
      // Copies, so nothing that was already on screen is seen to move.
      const full = make('span', { className: 'ptb-help' }, ...Array.from(strip.childNodes, (node) => node.cloneNode(true)));
      const brief = make('span', { className: 'ptb-help' }, 'Existing client? ', make('a', { href: support.getAttribute('href') }, 'Get support'), '.');
      lines = [full, brief];
      strip.classList.add('ptb-still');
    } else {
      bar = make('div', { className: 'existing-client-callout ptb-bar' }, news, hide);
      main.prepend(bar);
    }
    fit();
    // A new window width, text made larger, or anything that moves the top of
    // the page: all of them change the size of one of these.
    if ('ResizeObserver' in window) {
      watch = new ResizeObserver(refit);
      (strip ? [strip] : [bar, main, document.querySelector('.navbar')]).forEach((node) => node && watch.observe(node));
    } else {
      window.addEventListener('resize', refit);
    }
    if (document.fonts) document.fonts.addEventListener('loadingdone', refit);
    // Pages that animate their first screen get a second look.
    if (bar) setTimeout(refit, 2000);
    setTimeout(remove, until - Date.now());
    if (strip && mayStandAlone(Date.now(), from)) setTimeout(refit, aloneEnds(from) - Date.now());
    document.addEventListener('visibilitychange', expire);
  };

  find().then((report) => {
    if (!report) return;
    // Measure in Roboto, not in the stand-in font.
    return (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => show(report));
  });
})();
