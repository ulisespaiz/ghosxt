/* Let it snow: flakes drift over every page for the holidays and pile up on
   the server racks, the buttons and the letters of the main headline. Touch a
   pile and it falls off, then builds up again. The piles get deeper each day
   up to Christmas. The day after is a melt: no new flakes, the piles thin out
   by the visitor's clock and drip, and what is knocked off stays off.

   main.js fetches this file only inside the dates in its SEASONS list, so
   outside them nothing here is downloaded and nothing needs to be taken down.
   It is never loaded for visitors who prefer reduced motion or are saving
   data, or on pages about ransomware, where someone may be having a real one.

   The flakes are icy blue because the site is white. The layer ignores clicks
   and sits under the menu bar and the phone's Call and Book bar. "Stop the
   snow" clears all of it, and a note in this browser tab keeps it off until the tab
   is closed. Nothing is sent. */
(function () {
  const until = Number(document.currentScript.dataset.until);
  const thaw = Number(document.currentScript.dataset.thaw);

  /* ------ THE CALENDAR: what today gets, by the visitor's own clock ------ */

  // How deep the snow lies: the last day before the melt is the deepest.
  const DEPTHS = [1.35, 1, 0.75];
  let today = 0;
  let melting = false;
  let level = 1;
  // Days to go until the melt: 1 is Christmas.
  let left = 3;
  const calendar = () => {
    const now = Date.now();
    melting = now >= thaw;
    left = Math.round((thaw - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
    level = melting
      ? DEPTHS[0] * Math.max(0, (until - now) / (until - thaw))
      : DEPTHS[Math.min(Math.max(left, 1), 3) - 1];
  };
  calendar();

  const style = document.createElement('style');
  style.textContent = [
    '.snow-sky{position:fixed;left:0;top:0;width:100%;height:100%;z-index:900;pointer-events:none;transition:opacity .6s}',
    '.snow-pile[hidden]{display:none}.snow-pile{position:absolute;pointer-events:none;max-width:none;margin:0}',
    '.snow-stop{position:fixed;left:16px;bottom:16px;z-index:901;min-height:44px;margin:0;padding:8px 14px;border:1px solid rgba(0,0,0,.2);border-radius:22px;background:#fff;color:#000;box-shadow:0 2px 8px rgba(0,0,0,.15);font-family:Roboto,sans-serif;font-size:14px;line-height:1.2;font-weight:500;cursor:pointer;touch-action:manipulation}',
    '.snow-stop:hover{border-color:#b71c1c;color:#b71c1c}',
    '.snow-stop:focus-visible{outline:3px solid #000;outline-offset:2px}',
    // Phones: clear the Call and Book bar where the page has one.
    '@media (max-width:968px){.snow-stop{left:12px;bottom:calc(var(--mobile-cta-bar-height,61px) + 12px + env(safe-area-inset-bottom))}body.no-mobile-cta-bar .snow-stop{bottom:calc(12px + env(safe-area-inset-bottom))}}',
    '.snow-lights{position:absolute;left:0;top:calc(100% + 1px);z-index:-1;display:block;max-width:100%;overflow:hidden;pointer-events:none}',
    '.navbar:has(.navbar-mobile-menu.active) .snow-lights{display:none}',
    '.snow-red,.snow-white{animation:snow-red 4s ease-in-out infinite}.snow-white{animation-name:snow-white}',
    // Red stays solid: any fade over white reads as pink. It shrinks a little instead.
    '.snow-red{transform-box:fill-box;transform-origin:50% 0}',
    '@keyframes snow-red{50%{transform:scale(.82)}}@keyframes snow-white{50%{fill:#e4f0f8}}',
    '.snow-gift{position:absolute;z-index:4;width:52px;height:52px;margin:0;padding:0;border:0;border-radius:6px;background:none;cursor:pointer;touch-action:manipulation}',
    '.snow-gift[hidden]{display:none}.snow-gift svg{display:block;overflow:visible}',
    '.snow-gift:focus-visible{outline:3px solid #000;outline-offset:2px}',
    '.snow-lid{transform-origin:8px 25px;transition:transform .3s cubic-bezier(.3,1.6,.5,1)}',
    '.snow-gift.open .snow-lid{transform:translate(-3px,-9px) rotate(-24deg)}',
    '@media print{.snow-sky,.snow-pile,.snow-stop,.snow-lights,.snow-gift,.snow-hat{display:none}}',
  ].join('\n');

  const sky = document.createElement('canvas');
  sky.className = 'snow-sky';
  sky.setAttribute('aria-hidden', 'true');
  sky.style.opacity = '0';
  const pen = sky.getContext('2d');
  if (!pen) return;

  const stop = document.createElement('button');
  stop.type = 'button';
  stop.className = 'snow-stop';
  stop.textContent = 'Stop the snow';

  // Each shape is drawn once at 64px and stamped from then on.
  const shape = (draw) => {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 64;
    const ink = tile.getContext('2d');
    ink.translate(32, 32);
    ink.strokeStyle = ink.fillStyle = '#7fa8c9';
    ink.lineWidth = 4;
    ink.lineCap = 'round';
    draw(ink);
    return tile;
  };
  // Six arms, each with pairs of twigs: [distance along the arm, twig length].
  const crystal = (twigs) => shape((ink) => {
    for (let arm = 0; arm < 6; arm += 1) {
      ink.beginPath();
      ink.moveTo(0, 0);
      ink.lineTo(0, -28);
      twigs.forEach(([at, length]) => {
        ink.moveTo(-length * 0.8, -at - length * 0.6);
        ink.lineTo(0, -at);
        ink.lineTo(length * 0.8, -at - length * 0.6);
      });
      ink.stroke();
      ink.rotate(Math.PI / 3);
    }
  });
  const DOT = shape((ink) => {
    ink.arc(0, 0, 28, 0, Math.PI * 2);
    ink.fill();
  });
  const CRYSTALS = [crystal([[14, 11]]), crystal([[9, 8], [18, 9]])];

  const between = (low, high) => low + Math.random() * (high - low);
  let width = 0;
  let height = 0;
  let flakes = [];

  const makeFlake = () => {
    const far = Math.random() < 0.6;
    return {
      tile: far ? DOT : CRYSTALS[Math.floor(Math.random() * CRYSTALS.length)],
      size: far ? between(3, 6) : between(11, 20),
      alpha: far ? between(0.35, 0.6) : between(0.55, 0.85),
      fall: far ? between(18, 34) : between(34, 58),
      sway: between(8, 26),
      pace: between(0.3, 0.8),
      phase: between(0, Math.PI * 2),
      spin: between(-0.5, 0.5),
      // Fractions of the screen, so turning a phone keeps the snow spread out.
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
    const wanted = melting ? 0 : Math.round(Math.min(Math.max((width * height) / 16000, 24), 80));
    while (flakes.length < wanted) flakes.push(makeFlake());
    flakes.length = wanted;
  };

  /* ------ PILES: what the snow lands on ------ */

  // [what it lands on, how deep it gets in pixels]. Headlines go by type size.
  const LEDGES = [
    [['.rack-housing'], 20],
    [[
      '.hero-badge', '.center-badge', '.left-badge', '.problem-badge', '.webdev-hero-badge',
      '.pricing-hero-badge', '.ctpat-hero-badge', '.hero-trust-chip', '.navbar-btn',
    ], 8],
    [[
      '.button-primary', '.button-secondary', '.cta-primary-btn', '.location-btn', '.footer-cta-btn',
      '.pricing-hero-btn-primary', '.webdev-hero-btn-primary', '.ctpat-hero-btn-primary', '.contact-hero-btn',
      '.form-submit', '.calendly-lazy-btn', '.calc-cta-btn', '.calc-web-cta-btn', '.plan-cta-btn',
      '.foundation-cta-primary', '.ctpat-promo-btn', '.read-more-reviews-btn', '.team-card-btn', '.portfolio-card-btn',
      '.key-facts', '.service-card', '.scenario-card', '.pricing-stat-card', '.savings-highlight',
      '.savings-stat', '.savings-card', '.contact-info-box', '.error-popular', '.mobile-cta-bar',
    ], 11],
  ];
  // Room above each ledge, enough for the deepest day. None at the sides: on a
  // phone that would make the page wider than the screen.
  const PAD = 32;
  const FULL = 14; // seconds from bare to full depth
  const piles = [];

  // The height of a box's top edge at every pixel across, round corners included.
  const boxGround = (node) => {
    const wide = node.offsetWidth;
    const round = Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, node.offsetHeight / 2, wide / 2);
    return [Array.from({ length: wide }, (_, x) => {
      const into = round - Math.min(x + 0.5, wide - x - 0.5);
      return into > 0 ? round - Math.sqrt(round * round - into * into) : 0;
    })];
  };

  // The top of the ink at every pixel across, one list per line of text. Each
  // letter is redrawn off screen exactly where the browser put it.
  const textGround = (node) => {
    const home = node.getBoundingClientRect();
    const lines = new Map();
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walker.nextNode()) {
      const text = walker.currentNode;
      const css = getComputedStyle(text.parentNode);
      for (let i = 0; i < text.length; i += 1) {
        if (/\s/.test(text.data[i])) continue;
        range.setStart(text, i);
        range.setEnd(text, i + 1);
        const box = range.getClientRects()[0];
        if (!box || !box.width) continue;
        const key = Math.round(box.top - home.top);
        if (!lines.has(key)) lines.set(key, []);
        lines.get(key).push([css.textTransform === 'uppercase' ? text.data[i].toUpperCase() : text.data[i], box.left - home.left, box.height, css.fontWeight + ' ' + css.fontSize + ' ' + css.fontFamily]);
      }
    }
    const page = document.createElement('canvas');
    const wide = page.width = Math.ceil(home.width);
    const ink = page.getContext('2d', { willReadFrequently: true });
    const found = [];
    lines.forEach((letters, top) => {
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

  // Cut the ground into ledges wherever it stops or drops away, and work out
  // how much snow each pixel can hold: less near an edge and on a slope.
  const survey = (pile) => {
    const jump = pile.text ? 3 : 8;
    const lip = pile.text ? 5 : 9;
    pile.ledges = [];
    pile.ground().forEach((tops) => {
      let start = -1;
      for (let x = 0; x <= tops.length; x += 1) {
        const solid = x < tops.length && tops[x] !== null;
        const joined = solid && start >= 0 && Math.abs(tops[x] - tops[x - 1]) <= jump;
        if (start >= 0 && !joined) {
          if (x - start > 4) pile.ledges.push([start, tops.slice(start, x)]);
          start = -1;
        }
        if (solid && start < 0) start = x;
      }
    });
    pile.ledges = pile.ledges.map(([left, tops]) => {
      const last = tops.length - 1;
      return [left, tops, tops.map((_, i) => {
        const x = left + i;
        const edge = Math.min(1, Math.sqrt((Math.min(i, last - i) + 0.2) / lip));
        const slope = (tops[Math.min(i + 2, last)] - tops[Math.max(i - 2, 0)]) / 4;
        const lumps = 0.74 + 0.18 * Math.sin(x / pile.lump + pile.seed) + 0.08 * Math.sin(x / pile.lump * 2.7 + pile.seed * 3);
        return edge * lumps / (1 + slope * slope * 1.5);
      })];
    });
  };

  const paint = (pile) => {
    const ink = pile.ink;
    // The Call and Book bar stays put over the page, so its snow never gets
    // deeper than usual: more would hide words and crowd the stop button.
    const amount = pile.grown * (pile.fixed ? Math.min(level, 1) : level);
    const deep = pile.deep * amount;
    pile.drawn = pile.grown;
    pile.level = level;
    ink.clearRect(0, -PAD, pile.wide, pile.high);
    // Melted right away, or knocked off with nothing coming back.
    if (amount < 0.04 && (melting || pile.shaken)) return;
    pile.ledges.forEach(([left, tops, holds]) => {
      const last = tops.length - 1;
      const crest = () => tops.forEach((top, i) => ink.lineTo(left + i + 0.5, top - deep * holds[i]));
      ink.beginPath();
      crest();
      // The underside hangs over the edge a little, more in some places.
      for (let i = last; i >= 0; i -= 1) {
        const drip = Math.max(0, Math.sin((left + i) / pile.lump * 1.9 + pile.seed * 2));
        ink.lineTo(left + i + 0.5, tops[i] + (1 + pile.hang * drip * drip) * holds[i] * Math.min(1, amount * 2));
      }
      ink.closePath();
      const high = Math.min(...tops);
      const shade = ink.createLinearGradient(0, high - pile.deep, 0, high + 4);
      shade.addColorStop(0, '#fff');
      shade.addColorStop(1, pile.text ? '#e4f0f8' : '#d3e5f1');
      ink.fillStyle = shade;
      ink.fill();
      ink.lineWidth = pile.text ? 1 : 1.25;
      ink.strokeStyle = '#8fb4cf';
      ink.stroke();
    });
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
    if (!pile.wide) return;
    if (pile.text) pile.deep = parseFloat(css.fontSize) * 0.13;
    pile.art.width = pile.wide * scale;
    pile.art.height = pile.high * scale;
    pile.art.style.cssText = 'width:' + pile.wide + 'px;height:' + pile.high + 'px;left:' + -parseFloat(css.borderLeftWidth) + 'px;top:' + (-PAD - parseFloat(css.borderTopWidth)) + 'px';
    pile.ink.setTransform(scale, 0, 0, scale, 0, PAD * scale);
    survey(pile);
    paint(pile);
  };

  let clumps = [];
  const shake = (pile) => {
    if (pile.grown < 0.3 || pile.keep) return;
    const box = pile.node.getBoundingClientRect();
    pile.ledges.forEach(([left, tops]) => {
      for (let x = 0; x < tops.length; x += between(5, 11)) {
        clumps.push({
          x: box.left + left + x,
          y: box.top + tops[Math.floor(x)] - pile.deep * pile.grown * level / 2,
          across: between(-45, 45),
          down: between(-70, 10),
          size: between(3, pile.text ? 6 : 9),
        });
      }
    });
    clumps = clumps.slice(-400);
    pile.grown = 0;
    pile.shaken = true;
    paint(pile);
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
    if (pile && (pile.wide !== pile.node.offsetWidth || pile.tall !== pile.node.offsetHeight)) lay(pile);
  }));
  const views = 'IntersectionObserver' in window && new IntersectionObserver((entries) => entries.forEach((entry) => {
    const pile = piles.find((one) => one.node === entry.target);
    if (pile) pile.seen = entry.isIntersecting;
  }));

  const addPile = (node, deep, text) => {
    // A box that cuts off what sticks out would cut off the snow too.
    if (getComputedStyle(node).overflow !== 'visible') return;
    const art = document.createElement('canvas');
    art.className = 'snow-pile';
    art.setAttribute('aria-hidden', 'true');
    const pile = {
      node, deep, text, art,
      fixed: node.matches('.mobile-cta-bar'),
      ink: art.getContext('2d'),
      ground: () => (text ? textGround(node) : boxGround(node)),
      // There is no building up on the melt day: what is there is left over.
      grown: melting ? 1 : 0.15,
      lump: text ? 7 : 13,
      hang: text ? 1.5 : 5,
      seed: between(0, 6),
      ledges: [],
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
    if (sizes) sizes.disconnect();
    if (views) views.disconnect();
    piles.splice(0).forEach((pile) => {
      pile.art.remove();
      if (!pile.placed) return;
      pile.node.style.position = '';
      if (!pile.node.getAttribute('style')) pile.node.removeAttribute('style');
    });
  };

  /* ------ THE MELT: drops from the underside of the piles ------ */

  let drops = [];
  let nextDrop = 0;
  const drip = () => {
    const wet = piles.filter((pile) => pile.seen && !pile.shaken && pile.ledges.length);
    if (!wet.length || drops.length > 14) return;
    const pile = wet[Math.floor(Math.random() * wet.length)];
    const [start, tops, holds] = pile.ledges[Math.floor(Math.random() * pile.ledges.length)];
    const i = Math.floor(Math.random() * tops.length);
    if (holds[i] < 0.4) return;
    const box = pile.node.getBoundingClientRect();
    // In page coordinates, so a drop stays with its pile while scrolling.
    drops.push({
      x: box.left + start + i,
      y: box.top + window.scrollY + tops[i] + 3,
      swell: between(0.4, 1.1),
      down: 0,
      fallen: 0,
      far: between(45, 100),
    });
  };
  const fallDrops = (step) => {
    nextDrop -= step;
    if (nextDrop <= 0) {
      drip();
      nextDrop = between(0.15, 0.45);
    }
    pen.fillStyle = '#7fa8c9';
    drops = drops.filter((drop) => {
      let size = 1;
      if (drop.swell > 0) {
        drop.swell -= step;
        size = Math.min(1, 1.2 - drop.swell);
      } else {
        drop.down += 500 * step;
        drop.fallen += drop.down * step;
      }
      const y = drop.y - window.scrollY + drop.fallen;
      pen.globalAlpha = Math.max(0, Math.min(1, (drop.far - drop.fallen) / 30));
      pen.beginPath();
      pen.moveTo(drop.x, y - 5 * size);
      pen.quadraticCurveTo(drop.x + 2.6 * size, y - size, drop.x + 2.4 * size, y);
      pen.arc(drop.x, y, 2.4 * size, 0, Math.PI);
      pen.quadraticCurveTo(drop.x - 2.6 * size, y - size, drop.x, y - 5 * size);
      pen.fill();
      return drop.fallen < drop.far;
    });
    pen.globalAlpha = 1;
  };

  /* ------ DRAWINGS: the hat, the lights and the gift ------ */

  // An SVG element with its attributes and children.
  const svg = (tag, attrs, children) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs).forEach((name) => node.setAttribute(name, attrs[name]));
    (children || []).forEach((child) => node.appendChild(child));
    return node;
  };

  // The Santa hat, drawn on the logo's own 160px square, so laying it over the
  // ghost at any size puts it on the head. The logo itself is never touched.
  const hat = () => svg('svg', { viewBox: '0 0 160 160', class: 'snow-hat', 'aria-hidden': 'true', focusable: 'false' }, [
    svg('g', { transform: 'rotate(-23 50 74)', stroke: '#000', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, [
      // The cone, flopped over to the side away from the flames.
      svg('path', { d: 'M73 70C71 50 60 34 43 34C27 34 16 44 12 61L21 63C23 55 27 51 32 50C29 56 28 63 28 70Z', fill: '#b71c1c' }),
      svg('rect', { x: 23, y: 66, width: 54, height: 13, rx: 6.5, fill: '#fff' }),
      svg('circle', { cx: 15, cy: 66, r: 8, fill: '#fff' }),
    ]),
  ]);

  // The footer ghost ducks and hops. The hat sits in a box exactly over the
  // image, and main.js gives it the same animation.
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
    // In case the ghost is in the middle of a peek right now.
    if (img.getAnimations) {
      img.getAnimations().forEach((moving) => {
        crowned[1].animate(moving.effect.getKeyframes(), moving.effect.getTiming()).currentTime = moving.currentTime;
      });
    }
  };
  const uncrown = () => {
    delete window.ghosxtHat;
    document.querySelectorAll('.snow-hat').forEach((node) => node.remove());
    if (!crowned) return;
    const brand = crowned[0].parentNode;
    brand.style.position = '';
    if (!brand.getAttribute('style')) brand.removeAttribute('style');
    crowned = null;
  };

  // A string of bulbs hung under the menu bar. It sits behind the bar's own
  // contents, so the dropdowns and the phone menu open over it.
  const navbar = document.querySelector('.navbar');
  let lights = null;
  const string = () => {
    if (lights) lights.remove();
    lights = null;
    if (!navbar) return;
    const wide = navbar.clientWidth;
    const spans = Math.max(1, Math.round(wide / 118));
    const span = wide / spans;
    // Some pages have a line of text right under the bar. There the wire is
    // pulled tighter and the bulbs are smaller, so they end above the words.
    const tight = !!document.querySelector('.existing-client-callout');
    const dip = tight ? 5 : 10;
    const size = tight ? 0.75 : 1;
    const parts = [];
    let wire = 'M0 1';
    let count = 0;
    for (let i = 0; i < spans; i += 1) {
      wire += 'Q' + (span * (i + 0.5)).toFixed(1) + ' ' + dip + ' ' + (span * (i + 1)).toFixed(1) + ' 1';
      [0.2, 0.5, 0.8].forEach((t) => {
        // The wire's height at this point of the curve.
        const y = 1 + 2 * (dip - 1) * t * (1 - t);
        const red = count % 2 === 0;
        const bulb = svg('ellipse', { cx: 0, cy: 7, rx: 3, ry: 4.2, class: red ? 'snow-red' : 'snow-white', fill: red ? '#b71c1c' : '#fff', stroke: '#000', 'stroke-width': 1 });
        // Out of step with each other.
        bulb.style.animationDelay = -((count * 1.7) % 4).toFixed(1) + 's';
        parts.push(svg('g', { transform: 'translate(' + (span * (i + t)).toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + (count % 3 - 1) * 9 + ') scale(' + size + ')' }, [
          svg('rect', { x: -1.75, y: -0.5, width: 3.5, height: 3.5, fill: '#000' }),
          bulb,
        ]));
        count += 1;
      });
    }
    for (let i = 1; i < spans; i += 1) parts.push(svg('circle', { cx: (span * i).toFixed(1), cy: 1.5, r: 1.5, fill: '#000' }));
    parts.unshift(svg('path', { d: wire, fill: 'none', stroke: '#000', 'stroke-width': 1 }));
    lights = svg('svg', { class: 'snow-lights', width: wide, height: 18, viewBox: '0 0 ' + wide + ' 18', 'aria-hidden': 'true', focusable: 'false' }, parts);
    navbar.appendChild(lights);
  };

  // Christmas Day, home page: a gift in the snow on one of the middle racks. It
  // hangs off the hero section, because the headline block lies over the racks
  // and would swallow the click.
  const hero = document.querySelector('.hero-section');
  let gift = null;
  let giftPile = null;
  let opening = 0;
  const fitGift = () => {
    if (!gift) return;
    const racks = Array.from(hero.querySelectorAll('.stackedserver-wrapper .server-rack')).filter((rack) => rack.offsetWidth);
    const rack = racks[Math.floor(racks.length / 2)];
    gift.hidden = !rack;
    if (!rack) return;
    const housing = rack.querySelector('.rack-housing');
    const home = hero.getBoundingClientRect();
    const box = rack.getBoundingClientRect();
    const top = box.top + housing.offsetTop - 62;
    let across = box.left + box.width / 2 - 26;
    // On a phone the line under the buttons reaches down to the racks. Move to
    // the far side of the rack so the bow does not sit on the words.
    const words = document.createRange();
    const callout = hero.querySelector('.hero-trust-callout');
    if (callout) {
      words.selectNodeContents(callout);
      if (Array.from(words.getClientRects()).some((word) => word.bottom > top + 6 && word.right > across + 8 && word.left < across + 44)) across = box.right - 50;
    }
    gift.style.left = Math.round(across - home.left) + 'px';
    gift.style.top = Math.round(top - home.top) + 'px';
    if (giftPile) giftPile.keep = false;
    giftPile = piles.find((pile) => pile.node === housing);
    // The gift needs its snow under it: full from the start, and it stays.
    if (giftPile) {
      giftPile.keep = true;
      giftPile.shaken = false;
      giftPile.grown = 1;
      paint(giftPile);
    }
  };
  const heroSize = hero && 'ResizeObserver' in window && new ResizeObserver(fitGift);
  const wrap = () => {
    if (!hero || gift || !hero.querySelector('.server-rack')) return;
    gift = document.createElement('button');
    gift.type = 'button';
    gift.className = 'snow-gift';
    gift.setAttribute('aria-label', 'Open the gift');
    const ink = { stroke: '#000', 'stroke-width': 1.25, 'stroke-linejoin': 'round' };
    const line = (tag, attrs) => svg(tag, Object.assign({}, ink, attrs));
    gift.appendChild(svg('svg', { viewBox: '0 0 52 52', width: 52, height: 52, 'aria-hidden': 'true', focusable: 'false' }, [
      line('rect', { x: 11, y: 24, width: 30, height: 22, fill: '#fff' }),
      line('rect', { x: 23, y: 24, width: 6, height: 22, fill: '#b71c1c' }),
      svg('g', { class: 'snow-lid' }, [
        line('rect', { x: 8.5, y: 18, width: 35, height: 7, fill: '#fff' }),
        line('rect', { x: 23, y: 18, width: 6, height: 7, fill: '#b71c1c' }),
        line('path', { d: 'M26 18C22 8 12 8 13 13C14 18 21 18 26 18C31 18 38 18 39 13C40 8 30 8 26 18Z', fill: '#b71c1c' }),
        line('circle', { cx: 26, cy: 17, r: 2.5, fill: '#b71c1c' }),
      ]),
      // Snow banked against the box.
      svg('path', { d: 'M1 52C4 45 10 42 16 44C21 40 30 41 34 44C41 41 49 45 51 52Z', fill: '#fff', stroke: '#8fb4cf', 'stroke-width': 1.25 }),
    ]));
    gift.addEventListener('click', () => {
      gift.classList.add('open');
      clearTimeout(opening);
      // The lid pops first, then main.js fetches the ghost's card.
      opening = setTimeout(() => document.dispatchEvent(new CustomEvent('ghosxt:gift')), 350);
    });
    fitGift();
    hero.appendChild(gift);
    if (heroSize) heroSize.observe(hero);
  };
  const unwrap = () => {
    clearTimeout(opening);
    if (heroSize) heroSize.disconnect();
    if (gift) gift.remove();
    gift = null;
    if (giftPile) giftPile.keep = false;
    giftPile = null;
  };
  const atHome = /^\/(index(\.html)?)?$/.test(location.pathname);

  // Runs at the start, and again when a tab is open over midnight.
  const newDay = () => {
    today = new Date().getDate();
    if (melting) {
      flakes = [];
      uncrown();
      // Every pile starts the melt at Christmas depth, except the ones knocked off.
      piles.forEach((pile) => {
        if (pile.shaken) return;
        pile.grown = 1;
        paint(pile);
      });
    } else if (!crowned) {
      crown();
    }
    if (!melting && left === 1 && atHome) wrap();
    else unwrap();
  };

  const refit = () => {
    fit();
    fitHat();
    string();
    fitGift();
  };

  let frame = 0;
  let last = 0;
  const end = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', refit);
    unwrap();
    uncrown();
    if (lights) lights.remove();
    lights = null;
    clearPiles();
    [sky, stop, style].forEach((node) => node.remove());
    flakes = [];
    clumps = [];
    drops = [];
  };

  // The browser pauses this by itself while the tab is in the background.
  const draw = (now) => {
    if (Date.now() >= until) {
      end();
      return;
    }
    const step = Math.min((now - last) / 1000, 0.1);
    last = now;
    calendar();
    if (new Date().getDate() !== today) newDay();
    pen.clearRect(0, 0, width, height);
    if (melting) fallDrops(step);
    const landings = [];
    piles.forEach((pile) => {
      if (!pile.seen) return;
      if (!melting && pile.grown < 1) {
        pile.grown = Math.min(1, pile.grown + step / FULL);
        if (pile.grown === 1) pile.shaken = false;
        if (pile.grown - pile.drawn > 0.02 || pile.grown === 1) paint(pile);
      }
      // A new day, or the melt has moved on.
      if (Math.abs(pile.level - level) > 0.01) paint(pile);
      if (!pile.text) landings.push(pile.node.getBoundingClientRect());
    });
    clumps = clumps.filter((clump) => {
      clump.down += 620 * step;
      clump.x += clump.across * step;
      clump.y += clump.down * step;
      pen.globalAlpha = 0.8;
      pen.drawImage(DOT, clump.x - clump.size / 2, clump.y - clump.size / 2, clump.size, clump.size);
      return clump.y < height + 10;
    });
    flakes.forEach((flake) => {
      const before = flake.y * height;
      flake.y += (flake.fall * step) / height;
      // The big flakes land. The small ones are further away and drift past.
      if (flake.tile !== DOT) {
        const x = flake.x * width + Math.sin(now / 1000 * flake.pace + flake.phase) * flake.sway;
        if (landings.some((box) => x > box.left && x < box.right && before <= box.top - 6 && flake.y * height > box.top - 6)) flake.y = 2;
      }
      if (flake.y * height > height + 24) {
        flake.y = -24 / height;
        flake.x = Math.random();
      }
      const t = now / 1000;
      pen.save();
      pen.globalAlpha = flake.alpha;
      pen.translate(flake.x * width + Math.sin(t * flake.pace + flake.phase) * flake.sway, flake.y * height);
      pen.rotate(t * flake.spin + flake.phase);
      pen.drawImage(flake.tile, -flake.size / 2, -flake.size / 2, flake.size, flake.size);
      pen.restore();
    });
    frame = requestAnimationFrame(draw);
  };

  stop.addEventListener('click', () => {
    try {
      sessionStorage.setItem('snow', 'off');
    } catch (_) {}
    end();
  });

  fit();
  document.head.appendChild(style);
  document.body.appendChild(sky);
  document.body.appendChild(stop);
  string();
  window.addEventListener('resize', refit);
  // The headline waits for its web font, or the snow would miss the letters.
  if (sizes && views) {
    ['pointermove', 'pointerdown'].forEach((type) => document.addEventListener(type, touch, { passive: true }));
    LEDGES.forEach(([where, deep]) => document.querySelectorAll(where.join()).forEach((node) => addPile(node, deep, false)));
    document.fonts.ready.then(() => {
      if (sky.isConnected) document.querySelectorAll('h1').forEach((node) => addPile(node, 0, true));
    });
  }
  // On the melt day this also fills the piles.
  newDay();
  frame = requestAnimationFrame((now) => {
    last = now;
    sky.style.opacity = '1';
    draw(now);
  });
})();
