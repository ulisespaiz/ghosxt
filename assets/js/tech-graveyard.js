/* The tech graveyard: the stones on /tech-graveyard.

   The drawing, the table of dates and the advice are in the page, so all of it
   reads without this file. This lays a real button over each plot, opens a card
   when one is pressed, counts the days to the dates that are still ahead and
   puts the stone up when one arrives.

   A card is put together from the page: the name and date from that product's
   row in the table, the ghost's line from the stone, the advice from "What to
   do if you find one". To add a product or change a date, edit the table and
   the drawing in the HTML. audit/tests/tech-graveyard.test.mjs checks that the
   two agree. Nothing is stored or sent. */
(function () {
  const yard = document.getElementById('graveyard');
  if (!yard) return;

  // audit/tests/tech-graveyard.test.mjs cuts out and runs what is between these two marks.
  // DATES BEGINS
  // Microsoft's date is the last supported day, in Pacific time, so what counts
  // is the date in California at this moment, wherever the visitor is. More
  // than 0 days left: the plot is still open. 0: the last day, and the stone
  // goes up reading "Support ends". Less than 0: it reads "Support ended".
  // ends: '2027-01-12'. now: a Date.
  const daysLeft = (ends, now) => {
    const parts = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: 'numeric', day: 'numeric' })
      .formatToParts(now).forEach((part) => { parts[part.type] = Number(part.value); });
    // Both sides as midnight UTC, so a clock change cannot make a day short.
    return Math.round((Date.parse(ends + 'T00:00:00Z') - Date.UTC(parts.year, parts.month - 1, parts.day)) / 864e5);
  };
  // DATES ENDS

  const card = document.getElementById('graveCard');
  const panel = card.querySelector('.grave-panel');
  const body = card.querySelector('.grave-body');
  const status = yard.querySelector('.grave-status');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tomb = panel.firstElementChild;
  let open = null;

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };

  // A screen reader only speaks when the text changes, so empty it first.
  const say = (text) => {
    status.textContent = '';
    setTimeout(() => { status.textContent = text; }, 50);
  };

  const count = (days) => days + (days === 1 ? ' day left' : ' days left');

  /* ------ KEEPING THINGS IN VIEW ------ */

  // How low something may end: above the phone's Call bar, and above anything
  // floating in its way. The season effects add their controls ("Stop the snow",
  // the New Year pill) after that bar, once the page has loaded, and a visitor
  // can stop them at any time, so look each time. Their falling snow and paper
  // let clicks through and cover the whole screen, so those do not count.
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

  // Bring something into view, moving the page as little as possible: under the
  // menu and above whatever is at the foot.
  const show = (node) => {
    const box = node.getBoundingClientRect();
    const top = 84;
    let by = Math.max(0, box.bottom - floor(box));
    if (box.top - by < top) by = box.top - top;
    if (by) window.scrollBy({ top: by, behavior: calm.matches ? 'instant' : 'smooth' });
  };

  // Changing the page above a plot would move it, so hold it where it was.
  const hold = (plot, change) => {
    const before = plot.node.getBoundingClientRect().top;
    change();
    window.scrollBy({ top: plot.node.getBoundingClientRect().top - before, behavior: 'instant' });
  };

  /* ------ THE CARD ------ */

  // The card goes in after the last plot of the row that was pressed. How many
  // are in a row depends on the screen, so look.
  const place = (plot) => {
    card.hidden = true;
    const row = plots.filter((other) => other.node.offsetTop === plot.node.offsetTop);
    row[row.length - 1].node.after(card);
    card.hidden = false;
  };

  const close = () => {
    if (!open) return;
    const plot = open;
    open = null;
    plot.button.setAttribute('aria-expanded', 'false');
    hold(plot, () => { card.hidden = true; });
    plot.button.focus({ preventScroll: true });
    show(plot.node);
  };

  const back = () => {
    const button = el('button', 'grave-btn', 'Back to the graves');
    button.type = 'button';
    button.addEventListener('click', close);
    return button;
  };

  const when = (plot) => 'Support ' + (plot.days < 0 ? 'ended ' : 'ends ') + plot.date + '.';

  // Only a product whose row in the table has data-extended gets the sentence
  // about extended updates: Microsoft does not offer them for every product.
  // The attribute holds their last day, and the sentence goes after that day.
  // audit/tests/tech-graveyard.test.mjs cuts out and runs what is between these two marks.
  // MEANS BEGINS
  const means = (plot, now) => {
    if (plot.days > 0) return 'After that day Microsoft stops its regular security fixes. It will keep running, which is why the date is easy to miss.';
    if (plot.days === 0) return 'This is the last day of support, Pacific time. It will still run tomorrow, which is why the date is easy to miss.';
    return 'Microsoft stopped its regular security fixes for it after that day. It keeps running, but ' + (plot.extended && daysLeft(plot.extended, now) >= 0
      ? 'flaws found since then stay open unless it is enrolled in extended updates, and those run out too.'
      : 'flaws found since then can stay open for good.');
  };
  // MEANS ENDS

  const fill = (plot) => {
    const title = el('h3', '', plot.name || 'You found the ghost.');
    title.id = 'graveTitle';
    const more = el('div', 'grave-more');
    more.append(back());
    card.classList.toggle('told', !plot.ghost);
    card.classList.toggle('ghost', !!plot.ghost);
    if (plot.ghost) {
      const face = el('img');
      face.src = '/assets/img/ghosxt-logo-160.webp';
      face.alt = '';
      face.width = face.height = 40;
      panel.replaceChildren(face);
      body.replaceChildren(title, el('p', 'grave-line', '"' + plot.ghost + '"'), more);
      return;
    }
    panel.replaceChildren(tomb);
    const was = el('div');
    const now = el('div');
    const fix = el('p');
    fix.append(el('strong', '', 'What to do: '), plot.advice.querySelector('p').textContent);
    more.append(plot.advice.querySelector('a').cloneNode(true));
    was.append(
      title,
      el('p', 'grave-line', '"' + (plot.days > 0 ? plot.line : plot.epitaph) + '"'),
      el('p', '', plot.what + '. ' + when(plot) + (plot.days > 0 ? ' ' + count(plot.days) + '.' : '')),
      el('p', '', means(plot, new Date()))
    );
    now.append(fix, more);
    body.replaceChildren(was, now);
  };

  const press = (plot) => {
    if (open === plot) {
      close();
      return;
    }
    if (open) open.button.setAttribute('aria-expanded', 'false');
    open = plot;
    plot.button.setAttribute('aria-expanded', 'true');
    fill(plot);
    hold(plot, () => place(plot));
    card.focus({ preventScroll: true });
    show(card);
  };

  card.setAttribute('aria-labelledby', 'graveTitle');
  card.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });

  /* ------ THE PLOTS ------ */

  const plots = Array.from(yard.querySelectorAll('.grave')).map((node) => {
    const plot = { node, button: el('button', 'grave-spot'), ghost: node.dataset.ghost };
    plot.button.type = 'button';
    plot.button.setAttribute('aria-expanded', 'false');
    plot.button.setAttribute('aria-controls', 'graveCard');
    plot.button.addEventListener('click', () => press(plot));
    if (plot.ghost) {
      plot.button.setAttribute('aria-label', 'Bare tree');
    } else {
      const row = document.getElementById('at-' + node.dataset.id);
      const head = row.querySelector('th');
      plot.name = head.firstChild.data;
      plot.what = head.querySelector('span').textContent;
      plot.date = row.querySelector('time').textContent;
      plot.ends = row.dataset.ends;
      plot.extended = row.dataset.extended;
      plot.advice = document.getElementById('fix-' + row.dataset.kind);
      plot.line = node.dataset.line;
      plot.epitaph = Array.from(node.querySelectorAll('.epitaph'), (line) => line.textContent).join(' ');
    }
    // The button says what the picture said.
    node.querySelector('svg').setAttribute('aria-hidden', 'true');
    node.append(plot.button);
    return plot;
  });

  // Set each plot by today's date. Again every minute, so a page left open over
  // midnight puts its stone up too.
  const look = () => {
    plots.forEach((plot) => {
      if (plot.ghost) return;
      const days = daysLeft(plot.ends, new Date());
      if (days === plot.days) return;
      const first = plot.days === undefined;
      const rose = !first && plot.days > 0 && days <= 0;
      plot.days = days;
      plot.node.classList.toggle('up', days <= 0);
      const word = plot.node.querySelector('.grave-word');
      word.textContent = days < 0 ? 'Support ended' : 'Support ends';
      const board = plot.node.querySelector('.grave-count');
      if (board) board.textContent = count(days);
      plot.button.setAttribute('aria-label', plot.name + '. ' + when(plot) + (days > 0 ? ' ' + count(days) + '.' : ''));
      if (rose) say('A new stone: ' + plot.name + '.');
    });
  };
  look();
  setInterval(look, 60000);

  // Turning a phone or resizing changes how many are in a row: move the card along.
  ['(min-width: 700px)', '(min-width: 1080px)'].forEach((size) => {
    window.matchMedia(size).addEventListener('change', () => { if (open) place(open); });
  });
})();
