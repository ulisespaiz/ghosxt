/* Find the 10 risks: the game on /find-the-risks.

   The drawing and the written list of answers are in the page, so both work
   without this file. This lays a real button over each thing in the drawing and
   opens a card when one is pressed. A risk's card is copied from its entry in
   the written list: to change what a card says, edit the list in the HTML. What
   the harmless things answer is in ROOMS below.

   Every button looks the same and has a plain name, so neither a mouse nor a
   screen reader gives the answers away. Nothing is stored or sent, and a reload
   starts over. */
(function () {
  const game = document.getElementById('findGame');
  if (!game) return;

  /* [name, x, y, width, height, answer], measured in the units of that room's
     drawing. An answer is the number of a risk, or a line about something that
     is fine. Tab follows this order: left to right in each room. Nothing is
     smaller than 44px on a 390px phone, where the office is the tightest fit
     (56 units), and no two overlap. */
  const GHOST = "I'm not one of the ten. I just like the view from up here.";
  const ROOMS = {
    'front desk': [
      ['Front door', 8, 92, 194, 246, 1],
      ['Clock', 118, 24, 56, 56, 'Nothing wrong with the clock.'],
      ['Coat', 202, 46, 52, 110, 'Just a coat. No badge left in the pocket, either.'],
      ['Wall sign', 258, 38, 114, 124, 2],
      ['Front desk screen', 203, 166, 81, 152, 3],
      ['Card reader', 285, 166, 48, 74, 2],
      ['Plant', 334, 202, 46, 120, 'Nothing wrong with the plant.'],
    ],
    office: [
      ['Copier', 4, 164, 88, 158, 7],
      ['Shredder', 93, 230, 56, 92, "Good. Paper with a name or an account number on it should end here, not in the recycling."],
      ['Window', 114, 22, 132, 108, 'Nothing wrong with the window. The screens face the other way.'],
      ['Left monitor', 149, 158, 108, 97, 4],
      ['Chair', 150, 256, 104, 66, 'Nothing wrong with the chair. Your back may disagree.'],
      ['Object on the floor', 162, 324, 104, 60, 6],
      ['Calendar', 276, 30, 72, 86, "Friday the 13th. Bad luck isn't one of the ten."],
      ['Right monitor', 258, 166, 107, 89, 5],
      ['Filing cabinet', 258, 256, 106, 66, 'Good. It locks, it is locked, and nobody left the key in it.'],
      ['Camera', 386, 10, 66, 57, 8],
      ['Thermostat', 370, 99, 82, 60, 8],
      ['Fish tank', 367, 176, 91, 146, 8],
    ],
    closet: [
      ['Air vent', 40, 18, 88, 48, 'Nothing wrong with the vent. It is open, and this room needs the air.'],
      ['Server rack', 12, 78, 142, 148, 'Nothing wrong with the server. It works hard and asks for very little.'],
      ['Battery backup', 12, 228, 184, 90, 10],
      ['Fire extinguisher', 154, 134, 46, 80, 'Good. On the wall, in reach, with nothing stacked in front of it.'],
      ['Network switch', 164, 58, 120, 50, 'Nothing wrong with the switch. The lights are supposed to do that.'],
      ['Mop and bucket', 200, 130, 93, 222, 9],
      ['Box on the top shelf', 294, 86, 64, 70, GHOST],
      ['Lower shelves', 294, 158, 64, 162, 'Spare cable, neatly coiled. Nothing wrong with that.'],
    ],
  };

  // Their red number goes in the bottom corner, where it covers no lettering.
  const LOW = ['Wall sign', 'Front desk screen', 'Left monitor', 'Right monitor', 'Battery backup', 'Mop and bucket'];

  const find = (part) => game.querySelector(part);
  const count = find('.find-count');
  const status = find('.find-status');
  const slot = find('.find-slot');
  const start = find('.find-start');
  const card = find('.find-card');
  const panel = find('.find-panel');
  const body = find('.find-body');
  const done = find('.find-done');
  const doneTitle = done.querySelector('h3');
  const time = find('.find-time');
  const copy = find('.find-copy');
  const score = find('.find-score');
  const wide = window.matchMedia('(min-width: 1080px)');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  const spots = [];
  const found = new Set();
  let began = 0;
  let took = '';
  let open = null;
  let hint = 0;

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  const button = (cls, text, press) => {
    const node = el('button', cls, text);
    node.type = 'button';
    node.addEventListener('click', press);
    return node;
  };

  // A screen reader only speaks when the text changes, so empty it first.
  const say = (text) => {
    status.textContent = '';
    setTimeout(() => { status.textContent = text; }, 50);
  };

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
  // menu (and the sticky counter on a phone) and above whatever is at the foot.
  const show = (node) => {
    const box = node.getBoundingClientRect();
    const top = wide.matches ? 84 : find('.find-bar').offsetHeight + 80;
    const bottom = floor(box);
    let by = Math.max(0, box.bottom - bottom);
    if (box.top - by < top) by = box.top - top;
    if (by) window.scrollBy({ top: by, behavior: calm.matches ? 'instant' : 'smooth' });
  };

  const stopHint = () => {
    clearTimeout(hint);
    spots.forEach((spot) => spot.node.classList.remove('hinted'));
  };

  // Put the card under the room that was pressed on a phone, and under the
  // building on a wide screen. A card leaving a room above would pull the page
  // up, so the thing that was pressed is held where it was.
  const place = (spot) => {
    const before = spot.node.getBoundingClientRect().top;
    if (wide.matches) slot.appendChild(card);
    else spot.room.appendChild(card);
    start.hidden = true;
    slot.hidden = false;
    card.hidden = false;
    window.scrollBy({ top: spot.node.getBoundingClientRect().top - before, behavior: 'instant' });
  };

  const close = () => {
    if (!open) return;
    const spot = open;
    open = null;
    const before = spot.node.getBoundingClientRect().top;
    card.hidden = true;
    start.hidden = slot.hidden = found.size === 10;
    window.scrollBy({ top: spot.node.getBoundingClientRect().top - before, behavior: 'instant' });
    if (found.size === 10) {
      doneTitle.focus({ preventScroll: true });
      show(done);
    } else {
      spot.node.focus({ preventScroll: true });
      show(spot.node);
    }
  };

  const mark = (number) => spots.filter((spot) => spot.answer === number).forEach((spot) => {
    const dot = el('span', LOW.includes(spot.name) ? 'find-mark low' : 'find-mark', String(number));
    dot.setAttribute('aria-hidden', 'true');
    spot.node.appendChild(dot);
    spot.node.setAttribute('aria-label', spot.name + ', risk ' + number + ', found');
  });

  const tally = () => {
    count.textContent = 'Found ' + found.size + ' of 10';
    game.querySelectorAll('.find-lights').forEach((lights) => {
      const room = lights.closest('.find-room').dataset.room;
      const here = new Set(spots.filter((spot) => spot.place === room && found.has(spot.answer)).map((spot) => spot.answer));
      Array.from(lights.children).forEach((light, i) => light.classList.toggle('on', i < here.size));
    });
  };

  const finish = () => {
    const seconds = Math.max(1, Math.round((performance.now() - began) / 1000));
    took = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    time.textContent = took;
    copy.textContent = 'Copy my score';
    score.hidden = true;
    done.hidden = false;
  };

  const risk = (spot) => {
    const number = spot.answer;
    const fresh = !found.has(number);
    if (fresh) {
      found.add(number);
      mark(number);
      tally();
      if (found.size === 10) finish();
    }
    const entry = document.getElementById('risk-' + number);
    const title = el('h3', '', entry.querySelector('h4').textContent);
    const more = el('div', 'find-more');
    more.append(
      button('find-btn', found.size === 10 ? 'See your score' : 'Keep looking', close),
      entry.querySelector('a').cloneNode(true)
    );
    title.id = 'findTitle';
    panel.textContent = number;
    body.replaceChildren(title, entry.querySelector('.find-ghost').cloneNode(true), entry.querySelector('.find-fix').cloneNode(true), more);
    card.className = 'find-card found';
    card.setAttribute('role', 'group');
    card.setAttribute('aria-labelledby', 'findTitle');
    place(spot);
    open = spot;
    card.focus({ preventScroll: true });
    show(card);
    if (fresh) say('Found ' + found.size + ' of 10.' + (found.size === 10 ? ' You see it coming.' : ''));
  };

  // Something that is fine: one line, no cost, and the player stays put.
  const fine = (spot) => {
    const ghost = spot.answer === GHOST;
    card.className = 'find-card fine';
    card.removeAttribute('role');
    card.removeAttribute('aria-labelledby');
    if (ghost) {
      const face = el('img');
      face.src = '/assets/img/ghosxt-logo-160.webp';
      face.alt = '';
      face.width = face.height = 40;
      panel.replaceChildren(face);
      body.replaceChildren(el('h3', '', 'You found the ghost.'), el('p', 'find-ghost', '"' + GHOST + '"'));
    } else {
      panel.textContent = 'Fine';
      body.replaceChildren(el('p', '', spot.answer));
    }
    open = null;
    place(spot);
    show(card);
    say(ghost ? 'You found the ghost. ' + GHOST : spot.answer);
  };

  const press = (spot) => {
    if (!began) began = performance.now();
    stopHint();
    if (typeof spot.answer === 'number') risk(spot);
    else fine(spot);
  };

  /* ------ PUT THE BUTTONS ON THE DRAWING ------ */

  game.querySelectorAll('.find-room').forEach((room) => {
    const scene = room.querySelector('.find-scene');
    const size = scene.querySelector('svg').viewBox.baseVal;
    ROOMS[room.dataset.room].forEach(([name, x, y, w, h, answer]) => {
      const spot = { name, answer, room, place: room.dataset.room };
      spot.node = button('find-spot', '', () => press(spot));
      spot.node.setAttribute('aria-label', name);
      spot.node.style.cssText = 'left:' + x / size.width * 100 + '%;top:' + y / size.height * 100 + '%;width:' + w / size.width * 100 + '%;height:' + h / size.height * 100 + '%';
      scene.appendChild(spot.node);
      spots.push(spot);
    });
  });

  // The hint picks the unfound risk nearest the middle of the screen, so on a
  // phone it is usually in the room the player is already looking at.
  find('.find-hint').addEventListener('click', () => {
    stopHint();
    const middle = window.innerHeight / 2;
    const away = (spot) => {
      const box = spot.node.getBoundingClientRect();
      return Math.abs((box.top + box.bottom) / 2 - middle);
    };
    const left = spots.filter((spot) => typeof spot.answer === 'number' && !found.has(spot.answer));
    if (!left.length) {
      say('You found all ten.');
      return;
    }
    if (!began) began = performance.now();
    const spot = left.reduce((best, next) => (away(next) < away(best) ? next : best));
    spot.node.classList.add('hinted');
    show(spot.node);
    say('Hint: ' + spot.name + ', in the ' + spot.place + '.');
    hint = setTimeout(stopHint, 2000);
  });

  find('.find-reset').addEventListener('click', () => {
    stopHint();
    found.clear();
    began = 0;
    open = null;
    card.hidden = true;
    done.hidden = true;
    start.hidden = slot.hidden = false;
    spots.forEach((spot) => {
      spot.node.replaceChildren();
      spot.node.setAttribute('aria-label', spot.name);
    });
    tally();
    show(find('.find-building').firstElementChild);
    say('Started over. Found 0 of 10.');
  });

  copy.addEventListener('click', async () => {
    const text = 'I found all 10 IT risks in ' + took + '. Can you? https://ghosxt.com/find-the-risks';
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = 'Copied';
      say('Score copied.');
    } catch (_) {
      // Some in-app browsers refuse the clipboard. Show the words to copy by hand.
      score.value = text;
      score.hidden = false;
      score.focus();
      score.select();
    }
  });

  card.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });

  // Turning a tablet can cross from stacked to side by side: move an open card along.
  wide.addEventListener('change', () => {
    if (card.hidden) return;
    if (wide.matches) slot.appendChild(card);
    else if (open) open.room.appendChild(card);
    else card.hidden = true;
  });
})();
