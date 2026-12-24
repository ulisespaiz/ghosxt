/* Live Salinas weather: when it is raining or foggy at home base, the page
   gets a little of it, with a line that says so and a button that stops it.

   main.js asks /api/weather and fetches this file only when the answer is rain
   or fog. It is never loaded next to the snow, after the visitor stopped
   either one, for visitors who prefer reduced motion or are saving data, or on
   pages about ransomware.

   This runs on a business site on working days, so it stays faint. The layer
   multiplies with the page: white picks up the blue and black text stays
   black. It ignores clicks and sits under the menu bar and the phone's Call
   and Book bar. Stop clears all of it, and a note in this browser tab keeps it
   off until the tab is closed. Nothing is sent. It also ends by itself after
   half an hour, so a tab left open does not report old weather. */
(function () {
  const { kind, intensity, label } = document.currentScript.dataset;
  const fog = kind === 'fog';

  const sky = document.createElement('canvas');
  sky.className = 'weather-sky';
  sky.setAttribute('aria-hidden', 'true');
  sky.style.opacity = '0';
  const pen = sky.getContext('2d');
  if (!pen) return;

  const style = document.createElement('style');
  style.textContent = [
    '.weather-sky{position:fixed;left:0;top:0;width:100%;height:100%;z-index:900;pointer-events:none;mix-blend-mode:multiply;transition:opacity 1.2s}',
    '.weather-pill{position:fixed;left:16px;bottom:16px;z-index:901;display:flex;align-items:center;margin:0;padding:0 0 0 14px;border:1px solid rgba(0,0,0,.2);border-radius:23px;background:#fff;color:#000;box-shadow:0 2px 8px rgba(0,0,0,.15);font-family:Roboto,sans-serif;font-size:14px;line-height:1.2;white-space:nowrap}',
    '.weather-stop{min-width:56px;min-height:44px;margin:0 0 0 10px;padding:8px 14px 8px 12px;border:0;border-left:1px solid rgba(0,0,0,.2);border-radius:0 22px 22px 0;background:transparent;color:#000;font:500 14px/1.2 Roboto,sans-serif;cursor:pointer;touch-action:manipulation}',
    '.weather-stop:hover{color:#b71c1c}',
    '.weather-stop:focus-visible{outline:3px solid #000;outline-offset:2px}',
    // Phones: clear the Call and Book bar where the page has one.
    '@media (max-width:968px){.weather-pill{left:12px;bottom:calc(var(--mobile-cta-bar-height,61px) + 12px + env(safe-area-inset-bottom))}body.no-mobile-cta-bar .weather-pill{bottom:calc(12px + env(safe-area-inset-bottom))}}',
    '@media print{.weather-sky,.weather-pill{display:none}}',
  ].join('\n');

  const pill = document.createElement('div');
  pill.className = 'weather-pill';
  const words = document.createElement('span');
  words.textContent = label;
  const stop = document.createElement('button');
  stop.type = 'button';
  stop.className = 'weather-stop';
  stop.textContent = 'Stop';
  stop.setAttribute('aria-label', 'Stop the ' + kind + ' effect');
  pill.append(words, stop);

  const between = (low, high) => low + Math.random() * (high - low);
  let width = 0;
  let height = 0;

  /* ------ RAIN: thin slanted streaks ------ */

  // [screen area in pixels per streak, opacity, fall in pixels a second]
  const RAIN = {
    light: [17000, 0.62, 520],
    moderate: [12000, 0.6, 650],
    heavy: [7500, 0.7, 780],
  };
  const SLANT = 0.18; // across for every pixel down
  let drops = [];

  const makeDrop = () => ({
    // Fractions of the screen, so turning a phone keeps the rain spread out.
    x: Math.random(),
    y: Math.random(),
    long: between(11, 22),
    speed: between(0.8, 1.2),
    faint: between(0.6, 1),
  });

  const rain = (step) => {
    const [, alpha, fall] = RAIN[intensity] || RAIN.light;
    // Room to the left, so the slant does not leave a bare corner.
    const spread = width + height * SLANT;
    pen.lineWidth = 1.1;
    pen.lineCap = 'round';
    pen.strokeStyle = '#7fa8c9';
    drops.forEach((drop) => {
      drop.y += (fall * drop.speed * step) / height;
      if (drop.y > 1) {
        drop.y = -drop.long / height;
        drop.x = Math.random();
      }
      const x = drop.x * spread - height * SLANT + drop.y * height * SLANT;
      const y = drop.y * height;
      pen.globalAlpha = alpha * drop.faint;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + drop.long * SLANT, y + drop.long);
      pen.stroke();
    });
  };

  /* ------ FOG: three wide soft bands, the marine layer ------ */

  // Peak opacity. The bands do not overlap, so nothing on the page gets more.
  const FOG = { light: 0.14, moderate: 0.18, heavy: 0.2 };
  // [middle of the band as a share of the screen, drift in pixels a second]
  const BANDS = [[0.17, 9], [0.5, -6], [0.83, 13]];
  let bands = [];

  // Soft round puffs on a strip that joins up with itself end to end.
  const makeBand = ([middle, drift]) => {
    const strip = document.createElement('canvas');
    strip.width = 512;
    strip.height = 128;
    const ink = strip.getContext('2d');
    const puff = (x, y, wide, tall, alpha) => {
      ink.save();
      ink.translate(x, y);
      ink.scale(wide, tall);
      const soft = ink.createRadialGradient(0, 0, 0, 0, 0, 1);
      soft.addColorStop(0, 'rgba(127,168,201,' + alpha + ')');
      soft.addColorStop(1, 'rgba(127,168,201,0)');
      ink.fillStyle = soft;
      ink.fillRect(-1, -1, 2, 2);
      ink.restore();
    };
    for (let i = 0; i < 14; i += 1) {
      const x = (i + Math.random()) * (512 / 14);
      const y = between(50, 78);
      const wide = between(70, 150);
      const tall = between(30, 48);
      const alpha = between(0.45, 0.85);
      [-512, 0, 512].forEach((shift) => puff(x + shift, y, wide, tall, alpha));
    }
    return { fill: pen.createPattern(strip, 'repeat-x'), middle, drift, at: Math.random() };
  };

  const mist = (step) => {
    pen.globalAlpha = FOG[intensity] || FOG.light;
    const long = Math.max(width * 1.6, 900);
    const tall = height * 0.33;
    bands.forEach((band) => {
      band.at = (band.at + (band.drift * step) / long + 1) % 1;
      // A repeating fill, so there is no seam where the strip meets itself.
      const shift = band.at * long;
      const sx = long / 512;
      pen.save();
      pen.translate(shift, band.middle * height - tall / 2);
      pen.scale(sx, tall / 128);
      pen.fillStyle = band.fill;
      pen.fillRect(-shift / sx, 0, width / sx, 128);
      pen.restore();
    });
  };

  /* ------ SHARED ------ */

  const fit = () => {
    // Fog has no edges, so it is drawn small and stretched: far less work.
    const scale = fog ? 0.25 : Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    sky.width = Math.round(width * scale);
    sky.height = Math.round(height * scale);
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    if (fog) return;
    const [each] = RAIN[intensity] || RAIN.light;
    const wanted = Math.round(Math.min(Math.max((width * height) / each, 14), 260));
    while (drops.length < wanted) drops.push(makeDrop());
    drops.length = wanted;
  };

  // The browser pauses this by itself while the tab is in the background.
  let frame = 0;
  let last = 0;
  let expiry = 0;
  const draw = (now) => {
    const step = Math.min(Math.max(now - last, 0) / 1000, 0.1);
    last = now;
    pen.clearRect(0, 0, width, height);
    (fog ? mist : rain)(step);
    frame = requestAnimationFrame(draw);
  };
  // Resizing wipes the canvas; the next frame paints it again.
  const end = () => {
    cancelAnimationFrame(frame);
    clearTimeout(expiry);
    window.removeEventListener('resize', fit);
    [sky, pill, style].forEach((node) => node.remove());
  };

  stop.addEventListener('click', () => {
    try {
      sessionStorage.setItem('weather', 'off');
    } catch (_) {}
    end();
  });

  if (fog) bands = BANDS.map(makeBand);
  fit();
  document.head.appendChild(style);
  document.body.appendChild(sky);
  document.body.appendChild(pill);
  window.addEventListener('resize', fit);
  expiry = setTimeout(end, 30 * 60 * 1000);
  frame = requestAnimationFrame((now) => {
    last = now;
    sky.style.opacity = '1';
    draw(now);
  });
})();
