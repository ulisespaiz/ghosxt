/* Let it snow: flakes drift over every page for the holidays.

   main.js fetches this file only between the two dates in its SNOW list, so
   outside them nothing here is downloaded and nothing needs to be taken down.
   It is never loaded for visitors who prefer reduced motion or are saving
   data, or on pages about ransomware, where someone may be having a real one.

   The flakes are icy blue because the site is white. The layer ignores clicks
   and sits under the menu bar and the phone's Call and Book bar. "Stop the
   snow" clears it, and a note in this browser tab keeps it off until the tab
   is closed. Nothing is sent. */
(function () {
  const until = Number(document.currentScript.dataset.until);

  const style = document.createElement('style');
  style.textContent = [
    '.snow-sky{position:fixed;left:0;top:0;width:100%;height:100%;z-index:900;pointer-events:none;transition:opacity .6s}',
    '.snow-stop{position:fixed;left:16px;bottom:16px;z-index:901;min-height:44px;margin:0;padding:8px 14px;border:1px solid rgba(0,0,0,.2);border-radius:22px;background:#fff;color:#000;box-shadow:0 2px 8px rgba(0,0,0,.15);font-family:Roboto,sans-serif;font-size:14px;line-height:1.2;font-weight:500;cursor:pointer;touch-action:manipulation}',
    '.snow-stop:hover{border-color:#b71c1c;color:#b71c1c}',
    '.snow-stop:focus-visible{outline:3px solid #000;outline-offset:2px}',
    // Phones: clear the Call and Book bar where the page has one.
    '@media (max-width:968px){.snow-stop{left:12px;bottom:calc(var(--mobile-cta-bar-height,61px) + 12px + env(safe-area-inset-bottom))}body.no-mobile-cta-bar .snow-stop{bottom:calc(12px + env(safe-area-inset-bottom))}}',
    '@media print{.snow-sky,.snow-stop{display:none}}',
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

  let frame = 0;
  let last = 0;
  const end = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', fit);
    [sky, stop, style].forEach((node) => node.remove());
    flakes = [];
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
    flakes.forEach((flake) => {
      flake.y += (flake.fall * step) / height;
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
  frame = requestAnimationFrame((now) => {
    last = now;
    sky.style.opacity = '1';
    draw(now);
  });
})();
