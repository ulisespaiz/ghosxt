/* Let it snow: flakes drift over every page for the holidays and pile up on
   the server racks, the buttons and the letters of the main headline. Touch a
   pile and it falls off, then builds up again.

   main.js fetches this file only between the two dates in its SNOW list, so
   outside them nothing here is downloaded and nothing needs to be taken down.
   It is never loaded for visitors who prefer reduced motion or are saving
   data, or on pages about ransomware, where someone may be having a real one.

   The flakes are icy blue because the site is white. The layer ignores clicks
   and sits under the menu bar and the phone's Call and Book bar. "Stop the
   snow" clears all of it, and a note in this browser tab keeps it off until the tab
   is closed. Nothing is sent. */
(function () {
  const until = Number(document.currentScript.dataset.until);

  const style = document.createElement('style');
  style.textContent = [
    '.snow-sky{position:fixed;left:0;top:0;width:100%;height:100%;z-index:900;pointer-events:none;transition:opacity .6s}',
    '.snow-pile[hidden]{display:none}.snow-pile{position:absolute;pointer-events:none;max-width:none;margin:0}',
    '.snow-stop{position:fixed;left:16px;bottom:16px;z-index:901;min-height:44px;margin:0;padding:8px 14px;border:1px solid rgba(0,0,0,.2);border-radius:22px;background:#fff;color:#000;box-shadow:0 2px 8px rgba(0,0,0,.15);font-family:Roboto,sans-serif;font-size:14px;line-height:1.2;font-weight:500;cursor:pointer;touch-action:manipulation}',
    '.snow-stop:hover{border-color:#b71c1c;color:#b71c1c}',
    '.snow-stop:focus-visible{outline:3px solid #000;outline-offset:2px}',
    // Phones: clear the Call and Book bar where the page has one.
    '@media (max-width:968px){.snow-stop{left:12px;bottom:calc(var(--mobile-cta-bar-height,61px) + 12px + env(safe-area-inset-bottom))}body.no-mobile-cta-bar .snow-stop{bottom:calc(12px + env(safe-area-inset-bottom))}}',
    '@media print{.snow-sky,.snow-pile,.snow-stop{display:none}}',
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
    const wanted = Math.round(Math.min(Math.max((width * height) / 16000, 24), 80));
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
  // Room above each ledge. None at the sides: on a phone that would make the
  // page wider than the screen.
  const PAD = 24;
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
    const deep = pile.deep * pile.grown;
    pile.drawn = pile.grown;
    ink.clearRect(0, -PAD, pile.wide, pile.high);
    pile.ledges.forEach(([left, tops, holds]) => {
      const last = tops.length - 1;
      const crest = () => tops.forEach((top, i) => ink.lineTo(left + i + 0.5, top - deep * holds[i]));
      ink.beginPath();
      crest();
      // The underside hangs over the edge a little, more in some places.
      for (let i = last; i >= 0; i -= 1) {
        const drip = Math.max(0, Math.sin((left + i) / pile.lump * 1.9 + pile.seed * 2));
        ink.lineTo(left + i + 0.5, tops[i] + (1 + pile.hang * drip * drip) * holds[i] * Math.min(1, pile.grown * 2));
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
    if (pile.grown < 0.3) return;
    const box = pile.node.getBoundingClientRect();
    pile.ledges.forEach(([left, tops]) => {
      for (let x = 0; x < tops.length; x += between(5, 11)) {
        clumps.push({
          x: box.left + left + x,
          y: box.top + tops[Math.floor(x)] - pile.deep * pile.grown / 2,
          across: between(-45, 45),
          down: between(-70, 10),
          size: between(3, pile.text ? 6 : 9),
        });
      }
    });
    clumps = clumps.slice(-400);
    pile.grown = 0;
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
      ink: art.getContext('2d'),
      ground: () => (text ? textGround(node) : boxGround(node)),
      grown: 0.15,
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

  let frame = 0;
  let last = 0;
  const end = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', fit);
    clearPiles();
    [sky, stop, style].forEach((node) => node.remove());
    flakes = [];
    clumps = [];
  };

  // The browser pauses this by itself while the tab is in the background.
  const draw = (now) => {
    if (Date.now() >= until) {
      end();
      return;
    }
    const step = Math.min((now - last) / 1000, 0.1);
    last = now;
    pen.clearRect(0, 0, width, height);
    const landings = [];
    piles.forEach((pile) => {
      if (!pile.seen) return;
      if (pile.grown < 1) {
        pile.grown = Math.min(1, pile.grown + step / FULL);
        if (pile.grown - pile.drawn > 0.02 || pile.grown === 1) paint(pile);
      }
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
  window.addEventListener('resize', fit);
  // The headline waits for its web font, or the snow would miss the letters.
  if (sizes && views) {
    ['pointermove', 'pointerdown'].forEach((type) => document.addEventListener(type, touch, { passive: true }));
    LEDGES.forEach(([where, deep]) => document.querySelectorAll(where.join()).forEach((node) => addPile(node, deep, false)));
    document.fonts.ready.then(() => {
      if (sky.isConnected) document.querySelectorAll('h1').forEach((node) => addPile(node, 0, true));
    });
  }
  frame = requestAnimationFrame((now) => {
    last = now;
    sky.style.opacity = '1';
    draw(now);
  });
})();
