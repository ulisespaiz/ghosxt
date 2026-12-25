/* New Year's Eve. On December 31 the server lights on the home page fill up
   as midnight gets closer, and a small pill counts down. From midnight through
   January 1, paper confetti falls and settles on the server racks, the buttons
   and the letters of the main headline. Touch a pile and it falls off, then
   builds up again. The ghost in the footer gets a party hat.

   The season calendar at the end of main.js fetches this file only on those two
   days, and never for visitors who prefer reduced motion or are saving data, or
   on pages about ransomware. "Stop" clears all of it, and a note in this browser
   tab keeps it off until the tab is closed. Nothing is sent.

   To look at it early, on a preview address only:
     ?season=new-year               the countdown to tonight's midnight
     ?season=new-year&at=midnight   ten seconds before midnight
     ?season=new-year&at=day        January 1
   "at" only works when the calendar says this is a preview. */
(function () {
  const until = Number(document.currentScript.dataset.until);
  const midnight = Number(document.currentScript.dataset.midnight);

  // A preview can move this file's clock. The calendar decides what one is.
  let skew = 0;
  if (document.currentScript.dataset.preview === '1') {
    const at = { midnight: midnight - 10000, day: midnight + 432e5 }[new URLSearchParams(location.search).get('at')];
    if (at) skew = at - Date.now();
  }
  const now = () => Date.now() + skew;
  if (!midnight || now() >= until) return;

  const RED = '#b71c1c';
  const style = document.createElement('style');
  style.textContent = [
    '.nye-pill{position:fixed;left:16px;bottom:16px;z-index:901;display:flex;align-items:center;margin:0;padding:0 0 0 16px;border:1px solid rgba(0,0,0,.2);border-radius:23px;background:#fff;color:#000;box-shadow:0 2px 8px rgba(0,0,0,.15);font-family:Roboto,sans-serif;font-size:14px;line-height:1.2;font-weight:500;font-variant-numeric:tabular-nums}',
    // Room for the longer of the two lines, so the button does not move at midnight.
    '.nye-text{min-width:10.6em;margin-right:10px;white-space:nowrap}',
    '.nye-stop{min-width:58px;min-height:44px;margin:0;padding:8px 16px 8px 14px;border:0;border-left:1px solid rgba(0,0,0,.2);border-radius:0 22px 22px 0;background:#fff;color:#000;font:inherit;cursor:pointer;touch-action:manipulation}',
    '.nye-stop:hover{color:#b71c1c}',
    '.nye-stop:focus-visible{outline:3px solid #000;outline-offset:2px}',
    // Phones: clear the Call and Book bar where the page has one.
    '@media (max-width:968px){.nye-pill{left:12px;bottom:calc(var(--mobile-cta-bar-height,61px) + 12px + env(safe-area-inset-bottom))}body.no-mobile-cta-bar .nye-pill{bottom:calc(12px + env(safe-area-inset-bottom))}}',
    // Rack lights that midnight has reached hold steady. The rest chase as usual.
    '.stackedserver-wrapper .led.nye-lit{animation:none;background:#b71c1c;box-shadow:0 0 0 1px #b71c1c}',
    '.nye-sky{position:fixed;left:0;top:0;width:100%;height:100%;z-index:900;pointer-events:none}',
    '.nye-pile[hidden]{display:none}.nye-pile{position:absolute;pointer-events:none;max-width:none;margin:0}',
    '@media print{.nye-sky,.nye-pile,.nye-pill,.snow-hat{display:none}}',
  ].join('\n');

  /* ------ THE PILL: the countdown, then the greeting, with Stop ------ */

  const pill = document.createElement('div');
  pill.className = 'nye-pill';
  pill.setAttribute('role', 'region');
  pill.setAttribute('aria-label', 'New Year countdown');
  const text = document.createElement('span');
  text.className = 'nye-text';
  // The ticking numbers are not read out. The greeting is, once.
  const counter = document.createElement('span');
  counter.setAttribute('role', 'timer');
  counter.setAttribute('aria-live', 'off');
  const greeting = document.createElement('span');
  greeting.setAttribute('role', 'status');
  text.append(counter, greeting);
  const stop = document.createElement('button');
  stop.type = 'button';
  stop.className = 'nye-stop';
  stop.textContent = 'Stop';
  stop.setAttribute('aria-label', 'Stop the countdown');
  pill.append(text, stop);

  // The last links on a page cannot be scrolled out from under the pill, so at
  // the end of the page it moves up to the first space that is free of them. A
  // transform: the page does not change and nothing counts as a layout shift.
  let lift = 0;
  const dodge = () => {
    let up = 0;
    const page = document.documentElement;
    if (pill.isConnected && page.scrollHeight - window.innerHeight - window.scrollY < 120) {
      const box = pill.getBoundingClientRect();
      const home = box.top + lift;
      const links = Array.from(document.querySelectorAll('footer a, footer button'), (link) => link.getBoundingClientRect())
        .filter((link) => link.width && link.left < box.right + 4 && link.right > box.left - 4)
        // Lowest first, so one pass climbs past each link in the way.
        .sort((a, b) => b.bottom - a.bottom);
      let top = home;
      links.forEach((link) => {
        if (link.top < top + box.height + 4 && link.bottom > top - 4) top = link.top - box.height - 6;
      });
      up = Math.round(home - top);
    }
    if (up === lift) return;
    lift = up;
    pill.style.transform = up ? 'translateY(' + -up + 'px)' : '';
  };

  const two = (n) => String(n).padStart(2, '0');
  const clock = (seconds) => two(Math.floor(seconds / 3600)) + ':' + two(Math.floor(seconds / 60) % 60) + ':' + two(seconds % 60);

  /* ------ THE RACK LIGHTS ------ */

  const room = document.getElementById('stackedserverWrapper');
  let leds = [];
  let lit = 0;
  const unlight = () => {
    leds.forEach((led) => led.classList.remove('nye-lit'));
    leds = [];
  };
  // The lights of the racks this screen shows, in the order they come on: from
  // the floor up, all racks together.
  const wire = () => {
    unlight();
    if (!room) return;
    const found = [];
    Array.from(room.querySelectorAll('.server-rack')).filter((rack) => rack.offsetWidth).forEach((rack, across) => {
      Array.from(rack.querySelectorAll('.server-unit')).reverse().forEach((unit, up) => {
        unit.querySelectorAll('.led').forEach((led, i) => found.push([up * 1000 + i * 100 + across, led]));
      });
    });
    leds = found.sort((a, b) => a[0] - b[0]).map((one) => one[1]);
  };
  const show = (share) => {
    lit = share;
    const count = Math.floor(leds.length * share);
    leds.forEach((led, i) => led.classList.toggle('nye-lit', i < count));
  };
  // Half the lights fill over December 31, the other half in the last minute.
  // A light not reached yet is left alone, so no rack is ever darker than usual.
  const shareAt = (time) => {
    const left = midnight - time;
    if (left <= 60000) return 1 - 0.5 * Math.max(0, left) / 60000;
    return 0.5 * Math.max(0, Math.min(1, (864e5 - left) / (864e5 - 60000)));
  };

  /* ------ CONFETTI: paper in the air ------ */

  const between = (low, high) => low + Math.random() * (high - low);
  const paper = () => {
    const roll = Math.random();
    return roll < 0.46 ? RED : roll < 0.72 ? '#000' : '#fff';
  };
  // One scrap: a flat rectangle, or a curl of ribbon. "face" is how much of a
  // rectangle is turned toward the reader.
  const scrap = (ink, bit, x, y, turn, face, curl) => {
    ink.save();
    ink.translate(x, y);
    ink.rotate(turn);
    if (bit.ribbon) {
      ink.beginPath();
      for (let i = 0; i <= 10; i += 1) {
        const along = (i / 10 - 0.5) * bit.long;
        const off = Math.sin(i * 0.9 + curl) * bit.wide;
        if (i) ink.lineTo(along, off);
        else ink.moveTo(along, off);
      }
      ink.lineCap = 'butt';
      ink.lineJoin = 'round';
      if (bit.color === '#fff') {
        ink.lineWidth = bit.thick + 1.6;
        ink.strokeStyle = '#000';
        ink.stroke();
      }
      ink.lineWidth = bit.thick;
      ink.strokeStyle = bit.color;
      ink.stroke();
    } else {
      const high = bit.wide * face;
      ink.fillStyle = bit.color;
      ink.fillRect(-bit.long / 2, -high / 2, bit.long, high);
      if (bit.color === '#fff') {
        ink.lineWidth = 0.9;
        ink.strokeStyle = '#000';
        ink.strokeRect(-bit.long / 2, -high / 2, bit.long, high);
      }
    }
    ink.restore();
  };

  const sky = document.createElement('canvas');
  sky.className = 'nye-sky';
  sky.setAttribute('aria-hidden', 'true');
  const pen = sky.getContext('2d');
  let width = 0;
  let height = 0;
  let falling = [];
  // Extra paper for the moment midnight strikes. It falls once and is gone.
  let burst = [];
  // Paper knocked off a pile.
  let loose = [];

  const piece = () => {
    const ribbon = Math.random() < 0.22;
    return {
      ribbon,
      color: paper(),
      long: ribbon ? between(18, 28) : between(8, 12),
      wide: ribbon ? between(2, 3.5) : between(5, 7),
      thick: 2.6,
      fall: between(45, 95),
      sway: between(14, 42),
      pace: between(0.7, 1.6),
      phase: between(0, Math.PI * 2),
      spin: between(-1.6, 1.6),
      flip: between(2.5, 6),
      // Fractions of the screen, so turning a phone keeps it spread out.
      x: Math.random(),
      y: Math.random(),
    };
  };

  const fit = () => {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    sky.width = Math.round(width * scale);
    sky.height = Math.round(height * scale);
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    const wanted = Math.round(Math.min(Math.max((width * height) / 17000, 20), 64));
    while (falling.length < wanted) falling.push(piece());
    falling.length = wanted;
  };

  /* ------ PILES: the same ledges the snow used ------ */

  // [what it lands on, how deep it gets in pixels]. Headlines go by type size.
  const LEDGES = [
    [['.rack-housing'], 15],
    [[
      '.hero-badge', '.center-badge', '.left-badge', '.problem-badge', '.webdev-hero-badge',
      '.pricing-hero-badge', '.ctpat-hero-badge', '.navbar-btn',
    ], 5],
    [[
      '.button-primary', '.button-secondary', '.cta-primary-btn', '.location-btn', '.footer-cta-btn',
      '.pricing-hero-btn-primary', '.webdev-hero-btn-primary', '.ctpat-hero-btn-primary', '.contact-hero-btn',
      '.form-submit', '.calendly-lazy-btn', '.calc-cta-btn', '.calc-web-cta-btn', '.plan-cta-btn',
      '.foundation-cta-primary', '.ctpat-promo-btn', '.read-more-reviews-btn', '.team-card-btn', '.portfolio-card-btn',
      '.key-facts', '.service-card', '.scenario-card', '.pricing-stat-card', '.savings-highlight',
      '.savings-stat', '.savings-card', '.contact-info-box', '.error-popular', '.mobile-cta-bar',
    ], 7],
  ];
  const PAD = 32; // room above each ledge
  const FULL = 16; // seconds from bare to full
  const piles = [];
  // The boxes falling paper lands on, as the screen sees them. Read again only
  // after something that can move them, not on every frame.
  let landings = [];
  let moved = true;
  const stale = () => {
    moved = true;
  };
  const MOVERS = ['scroll', 'transitionend', 'animationend', 'click', 'toggle'];

  // The height of a box's top edge at every pixel across, round corners included.
  const boxGround = (node) => {
    const wide = node.offsetWidth;
    const round = Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, node.offsetHeight / 2, wide / 2);
    return [Array.from({ length: wide }, (_, x) => {
      const into = round - Math.min(x + 0.5, wide - x - 0.5);
      return into > 0 ? round - Math.sqrt(round * round - into * into) : 0;
    })];
  };

  // Which of the paper colours a letter is closest to.
  const hue = (color) => {
    const [r, g] = color.match(/\d+/g).map(Number);
    if (g > 180) return '#fff';
    return r > 100 ? RED : '#000';
  };

  // The top of the ink at every pixel across the first line of a headline, the
  // only line paper settles on: on the lines below it read as accent marks.
  // Each letter is redrawn off screen exactly where the browser put it.
  const textGround = (node, pile) => {
    const home = node.getBoundingClientRect();
    const lines = new Map();
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walker.nextNode()) {
      const words = walker.currentNode;
      const css = getComputedStyle(words.parentNode);
      for (let i = 0; i < words.length; i += 1) {
        if (/\s/.test(words.data[i])) continue;
        range.setStart(words, i);
        range.setEnd(words, i + 1);
        const box = range.getClientRects()[0];
        if (!box || !box.width) continue;
        const key = Math.round(box.top - home.top);
        if (!lines.has(key)) lines.set(key, []);
        lines.get(key).push([css.textTransform === 'uppercase' ? words.data[i].toUpperCase() : words.data[i], box.left - home.left, box.height, css.fontWeight + ' ' + css.fontSize + ' ' + css.fontFamily, box.width, hue(css.color)]);
      }
    }
    const page = document.createElement('canvas');
    const wide = page.width = Math.ceil(home.width);
    const ink = page.getContext('2d', { willReadFrequently: true });
    const found = [];
    Array.from(lines).slice(0, 1).forEach(([top, letters]) => {
      pile.letters = letters.map(([, left, , , across, color]) => [left, left + across, color]);
      page.height = Math.ceil(letters[0][2]);
      letters.forEach(([letter, left, , font]) => {
        ink.font = font;
        ink.fillText(letter, left, ink.measureText(letter).fontBoundingBoxAscent);
      });
      const dots = ink.getImageData(0, 0, wide, page.height).data;
      found.push(Array.from({ length: wide }, (_, x) => {
        for (let y = 0; y < page.height; y += 1) {
          if (dots[(y * wide + x) * 4 + 3] > 110) return top + y;
        }
        return null;
      }));
    });
    return found;
  };

  // A few flat scraps on the tallest letters of a line: capitals and the like.
  // On the short letters they read as accents. No scrap is ever the colour of a
  // letter it touches.
  const lettering = (pile, tops) => {
    const cap = tops.reduce((high, top) => (top !== null && top < high ? top : high), Infinity);
    const bits = [];
    let next = between(0, 20);
    tops.forEach((top, x) => {
      if (x < next || top === null || top > cap + 3) return;
      const long = between(6, 8.5);
      const wide = between(3, 4);
      const turn = between(-0.3, 0.3);
      const under = pile.letters.filter(([from, to]) => from < x + long / 2 + 1 && to > x - long / 2 - 1).map((one) => one[2]);
      const free = [RED, '#fff', '#000'].filter((color) => !under.includes(color));
      if (!free.length) return;
      bits.push({
        ribbon: false,
        // Black paper is the last choice: it changes the shape of a letter most.
        color: free[Math.random() < 0.6 ? 0 : Math.min(1, free.length - 1)],
        long,
        wide,
        x: Math.max(long / 2, Math.min(pile.wide - long / 2, x)),
        y: top - wide / 2 - Math.abs(Math.sin(turn)) * long / 2 - 0.5,
        turn,
        curl: between(0, 6),
        order: Math.random(),
      });
      next = x + between(22, 46);
    });
    return bits.sort((a, b) => a.order - b.order);
  };

  // Cut the ground into ledges wherever it stops or drops away, and decide
  // where each scrap of the finished pile will lie.
  const strew = (pile) => {
    const jump = 8;
    const ledges = [];
    const lines = pile.ground();
    if (pile.text) {
      pile.bits = lines.length ? lettering(pile, lines[0]) : [];
      return;
    }
    lines.forEach((tops) => {
      let start = -1;
      for (let x = 0; x <= tops.length; x += 1) {
        const solid = x < tops.length && tops[x] !== null;
        const joined = solid && start >= 0 && Math.abs(tops[x] - tops[x - 1]) <= jump;
        if (start >= 0 && !joined) {
          if (x - start > 4) ledges.push([start, tops.slice(start, x)]);
          start = -1;
        }
        if (solid && start < 0) start = x;
      }
    });
    const bits = [];
    ledges.forEach(([left, tops]) => {
      // Thin on the Call and Book bar: it sits under the pill and over the page.
      const many = Math.round(tops.length / (pile.fixed ? 7 : 3.2));
      for (let n = 0; n < many; n += 1) {
        const ribbon = Math.random() < 0.16;
        const long = ribbon ? between(14, 22) : between(6, 10);
        // Spread evenly, then nudged, and kept off the very ends.
        const i = Math.floor(Math.max(0, Math.min(tops.length - 1, (n + Math.random()) / many * tops.length)));
        const x = Math.max(long / 2, Math.min(pile.wide - long / 2, left + i));
        // Deeper in the middle of a ledge than at its ends.
        const heap = Math.min(1, Math.sqrt((Math.min(i, tops.length - 1 - i) + 1) / 14));
        const up = Math.random() * Math.random();
        const wide = ribbon ? between(1.5, 2.5) : between(3, 4.8);
        // Paper heaps up unevenly.
        const lumps = 0.7 + 0.3 * Math.sin(x / 11 + tops.length);
        bits.push({
          ribbon,
          color: paper(),
          long,
          wide,
          thick: 2.2,
          x,
          // Resting on top of the edge, not across it.
          y: tops[i] - (ribbon ? wide : wide / 2) - up * pile.deep * heap * lumps,
          turn: between(-0.55, 0.55) * (Math.random() < 0.12 ? 2.4 : 1),
          curl: between(0, 6),
          order: up + Math.random() * 0.5,
        });
      }
      // A ribbon or two hanging over the edge of a box.
      if (tops.length > 60) {
        [[left + 11, 1], [left + tops.length - 12, -1]].forEach(([x, side]) => {
          if (Math.random() < 0.4) return;
          bits.push({ ribbon: true, color: paper(), long: 17, wide: 2, thick: 2.2, x, y: tops[x - left] + 4, turn: side * between(1.1, 1.45), curl: between(0, 6), order: between(0.4, 1) });
        });
      }
    });
    // The bottom of the pile arrives first.
    pile.bits = bits.sort((a, b) => a.order - b.order);
  };

  // Adds what has arrived since the last time. Nothing is drawn twice.
  const paint = (pile) => {
    const many = Math.floor(pile.bits.length * pile.grown);
    for (; pile.shown < many; pile.shown += 1) {
      const bit = pile.bits[pile.shown];
      scrap(pile.ink, bit, bit.x, bit.y, bit.turn, 1, bit.curl);
    }
  };
  const bare = (pile) => {
    pile.ink.clearRect(0, -PAD, pile.wide, pile.high);
    pile.shown = 0;
  };

  // Runs before a pile is added to the page and again when its ledge changes
  // size. An unplaced canvas would make the page jump for a moment.
  const lay = (pile) => {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const css = getComputedStyle(pile.node);
    pile.wide = pile.node.offsetWidth;
    pile.tall = pile.node.offsetHeight;
    pile.high = PAD + (pile.text ? pile.tall : Math.min(pile.tall, 40));
    pile.art.hidden = !pile.wide;
    pile.bits = [];
    pile.shown = 0;
    if (!pile.wide) return;
    pile.art.width = pile.wide * scale;
    pile.art.height = pile.high * scale;
    pile.art.style.cssText = 'width:' + pile.wide + 'px;height:' + pile.high + 'px;left:' + -parseFloat(css.borderLeftWidth) + 'px;top:' + (-PAD - parseFloat(css.borderTopWidth)) + 'px';
    pile.ink.setTransform(scale, 0, 0, scale, 0, PAD * scale);
    strew(pile);
    paint(pile);
  };

  const shake = (pile) => {
    if (pile.shown < pile.bits.length * 0.25) return;
    const box = pile.node.getBoundingClientRect();
    pile.bits.slice(0, pile.shown).forEach((bit) => {
      loose.push(Object.assign({}, bit, {
        x: box.left + bit.x,
        y: box.top + bit.y,
        across: between(-70, 70),
        down: between(-110, 10),
        spin: between(-7, 7),
      }));
    });
    loose = loose.slice(-360);
    pile.grown = 0;
    bare(pile);
  };

  // By position, not by hover events: on the home page the text block lies over
  // the middle racks and would swallow them.
  const touch = (event) => piles.forEach((pile) => {
    if (!pile.seen) return;
    const box = pile.node.getBoundingClientRect();
    const near = event.clientX > box.left && event.clientX < box.right && event.clientY > box.top - 12 && event.clientY < box.bottom;
    if (near && (!pile.near || event.type === 'pointerdown')) shake(pile);
    pile.near = near;
  });

  const sizes = 'ResizeObserver' in window && new ResizeObserver((entries) => entries.forEach((entry) => {
    const pile = piles.find((one) => one.node === entry.target);
    stale();
    if (pile && (pile.wide !== pile.node.offsetWidth || pile.tall !== pile.node.offsetHeight)) lay(pile);
  }));
  const views = 'IntersectionObserver' in window && new IntersectionObserver((entries) => entries.forEach((entry) => {
    const pile = piles.find((one) => one.node === entry.target);
    if (pile) pile.seen = entry.isIntersecting;
    stale();
  }));

  const addPile = (node, deep, isText, grown) => {
    // Faded racks behind a closing call to action would tint the paper pink.
    if (node.closest('.cta-section .stackedserver-wrapper')) return;
    // A box that cuts off what sticks out would cut off the paper too.
    if (getComputedStyle(node).overflow !== 'visible') return;
    const art = document.createElement('canvas');
    art.className = 'nye-pile';
    art.setAttribute('aria-hidden', 'true');
    const pile = {
      node, deep, art, grown,
      text: isText,
      fixed: node.matches('.mobile-cta-bar'),
      ink: art.getContext('2d'),
      ground: () => (isText ? textGround(node, pile) : boxGround(node)),
      placed: getComputedStyle(node).position === 'static',
    };
    lay(pile);
    if (pile.placed) node.style.position = 'relative';
    // Second to last where there is a choice: the badges and the racks style
    // their first and last children differently, and nothing should move.
    node.insertBefore(art, node.children.length > 1 ? node.lastElementChild : null);
    piles.push(pile);
    sizes.observe(node);
    views.observe(node);
  };

  const clearPiles = () => {
    ['pointermove', 'pointerdown'].forEach((type) => document.removeEventListener(type, touch));
    MOVERS.forEach((type) => document.removeEventListener(type, stale, true));
    if (sizes) sizes.disconnect();
    if (views) views.disconnect();
    piles.splice(0).forEach((pile) => {
      pile.art.remove();
      if (!pile.placed) return;
      pile.node.style.position = '';
      if (!pile.node.getAttribute('style')) pile.node.removeAttribute('style');
    });
  };

  /* ------ THE PARTY HAT ------ */

  // An SVG element with its attributes and children.
  const svg = (tag, attrs, children) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs).forEach((name) => node.setAttribute(name, attrs[name]));
    (children || []).forEach((child) => node.appendChild(child));
    return node;
  };

  // Drawn on the logo's own 160px square, so laying it over the ghost at any
  // size puts it on the head. The logo itself is never touched. The class is
  // the Santa hat's, so the ghost's moves and its card treat this one the same.
  const hat = () => svg('svg', { viewBox: '0 0 160 160', class: 'snow-hat', 'aria-hidden': 'true', focusable: 'false' }, [
    svg('g', { transform: 'rotate(-23 50 74)', stroke: '#000', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, [
      svg('path', { d: 'M29 73L50 24L71 73Q50 80 29 73Z', fill: '#b71c1c' }),
      svg('path', { d: 'M42 43L58 43L62 52L38 52Z', fill: '#fff' }),
      svg('path', { d: 'M34 62L66 62L69 68Q50 74 31 68Z', fill: '#fff' }),
      svg('circle', { cx: 50, cy: 22, r: 8, fill: '#fff' }),
    ]),
  ]);

  let crowned = null;
  const fitHat = () => {
    if (!crowned) return;
    const [img, cap] = crowned;
    cap.style.cssText = 'position:absolute;pointer-events:none;max-width:none;left:' + img.offsetLeft + 'px;top:' + img.offsetTop + 'px;width:' + img.offsetWidth + 'px;height:' + img.offsetHeight + 'px';
  };
  const crown = () => {
    window.ghosxtHat = hat;
    const img = document.querySelector('.footer-brand img');
    if (!img) return;
    crowned = [img, hat()];
    img.parentNode.style.position = 'relative';
    fitHat();
    img.parentNode.insertBefore(crowned[1], img.nextSibling);
  };
  const uncrown = () => {
    if (window.ghosxtHat === hat) delete window.ghosxtHat;
    document.querySelectorAll('.snow-hat').forEach((node) => node.remove());
    if (!crowned) return;
    const brand = crowned[0].parentNode;
    brand.style.position = '';
    if (!brand.getAttribute('style')) brand.removeAttribute('style');
    crowned = null;
  };

  /* ------ THE TWO HALVES OF THE NIGHT ------ */

  let timer = 0;
  let release = 0;
  let frame = 0;
  let last = 0;
  let partying = false;

  const resized = () => {
    stale();
    dodge();
    if (partying) {
      fit();
      fitHat();
    }
    // Only while the lights are ours: a narrower screen shows fewer racks.
    if (leds.length) {
      wire();
      show(lit);
    }
  };

  const end = () => {
    clearTimeout(timer);
    clearTimeout(release);
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resized);
    window.removeEventListener('scroll', dodge);
    document.removeEventListener('visibilitychange', wake);
    unlight();
    uncrown();
    clearPiles();
    [sky, pill, style].forEach((node) => node.remove());
    falling = [];
    burst = [];
    loose = [];
  };

  // The browser pauses this by itself while the tab is in the background.
  const draw = (stamp) => {
    if (now() >= until) {
      end();
      return;
    }
    const step = Math.min(Math.max(stamp - last, 0) / 1000, 0.1);
    last = stamp;
    const t = stamp / 1000;
    pen.clearRect(0, 0, width, height);
    piles.forEach((pile) => {
      if (!pile.seen) return;
      if (pile.grown < 1) pile.grown = Math.min(1, pile.grown + step / FULL);
      paint(pile);
    });
    if (moved) {
      moved = false;
      landings = piles.filter((pile) => pile.seen && !pile.text).map((pile) => pile.node.getBoundingClientRect());
    }
    // One piece in the air. False once it has landed or left the screen.
    const fly = (bit) => {
      const before = bit.y * height;
      bit.y += (bit.fall * step) / height;
      const x = bit.x * width + Math.sin(t * bit.pace + bit.phase) * bit.sway;
      const y = bit.y * height;
      if (landings.some((box) => x > box.left && x < box.right && before <= box.top - 6 && y > box.top - 6)) return false;
      if (y > height + 24) return false;
      // It leans into each swing, and turns over as it goes.
      const turn = Math.cos(t * bit.pace + bit.phase) * 0.7 + t * bit.spin * 0.4 + bit.phase;
      scrap(pen, bit, x, y, turn, Math.max(0.15, Math.abs(Math.cos(t * bit.flip + bit.phase))), t * bit.flip + bit.phase);
      return true;
    };
    falling.forEach((bit) => {
      if (fly(bit)) return;
      bit.y = -24 / height;
      bit.x = Math.random();
    });
    burst = burst.filter(fly);
    loose = loose.filter((bit) => {
      // Paper does not drop like a stone: it soon stops speeding up.
      bit.down = Math.min(bit.down + 500 * step, 190);
      bit.across *= 1 - step;
      bit.turn += bit.spin * step;
      bit.x += bit.across * step;
      bit.y += bit.down * step;
      scrap(pen, bit, bit.x, bit.y, bit.turn, Math.max(0.15, Math.abs(Math.cos(t * 7 + bit.curl))), bit.curl);
      return bit.y < height + 20;
    });
    frame = requestAnimationFrame(draw);
  };

  // "live" means the visitor watched midnight arrive.
  const party = (live) => {
    partying = true;
    counter.textContent = '';
    greeting.textContent = 'Happy New Year.';
    pill.setAttribute('aria-label', 'New Year greeting');
    stop.setAttribute('aria-label', 'Stop the confetti');
    if (live) {
      // Every light on for a moment, then the racks go back to work.
      show(1);
      release = setTimeout(unlight, 10000);
    } else {
      unlight();
    }
    if (!pen) return;
    document.body.appendChild(sky);
    fit();
    if (live) {
      // It all comes in from the top.
      falling.forEach((bit) => {
        bit.y = -between(0.02, 0.9);
      });
      burst = Array.from({ length: falling.length * 2 }, () => Object.assign(piece(), { y: -between(0.02, 0.6), fall: between(110, 210) }));
    }
    crown();
    // The headline waits for its web font, or the paper would miss the letters.
    if (sizes && views) {
      ['pointermove', 'pointerdown'].forEach((type) => document.addEventListener(type, touch, { passive: true }));
      MOVERS.forEach((type) => document.addEventListener(type, stale, { capture: true, passive: true }));
      // Anything that makes the page taller or shorter moves what is below it.
      sizes.observe(document.body);
      const grown = live ? 0 : 0.35;
      LEDGES.forEach(([where, deep]) => document.querySelectorAll(where.join()).forEach((node) => addPile(node, deep, false, grown)));
      document.fonts.ready.then(() => {
        if (sky.isConnected) document.querySelectorAll('h1').forEach((node) => addPile(node, 0, true, grown));
      });
    }
    frame = requestAnimationFrame((stamp) => {
      last = stamp;
      draw(stamp);
    });
  };

  // Once a second until midnight. The time left is always read off the clock,
  // never counted, so a sleeping laptop or a slow tab cannot make it wrong.
  let counted = false;
  const tick = () => {
    clearTimeout(timer);
    const time = now();
    if (time >= until) {
      end();
      return;
    }
    if (time >= midnight) {
      party(counted);
      return;
    }
    counted = true;
    counter.textContent = 'New Year in ' + clock(Math.ceil((midnight - time) / 1000));
    show(shareAt(time));
    timer = setTimeout(tick, (midnight - time) % 1000 || 1000);
  };
  // A background tab's timers run late. Catch up the moment it is looked at.
  function wake() {
    if (!document.hidden && !partying) tick();
  }

  stop.addEventListener('click', () => {
    try {
      sessionStorage.setItem('new-year', 'off');
    } catch (_) {}
    end();
  });

  const counting = now() < midnight;
  if (counting) {
    wire();
    document.addEventListener('visibilitychange', wake);
    tick();
  }
  document.head.appendChild(style);
  document.body.appendChild(pill);
  window.addEventListener('resize', resized);
  window.addEventListener('scroll', dodge, { passive: true });
  if (!counting) party(false);
  dodge();
})();
