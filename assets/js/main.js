// Conversion event tracking.
// Sends a JSON beacon to /api/track for high-intent clicks (Calendly, tel:,
// contact form submit). The endpoint is currently a no-op on the worker side;
// these events also surface in Cloudflare Web Analytics via the data-cf-beacon
// scripts. Keeping this client-side hook in one place so we can swap the
// destination later without editing every page.
(function () {
  function send(name, detail) {
    try {
      const payload = JSON.stringify({
        e: name,
        d: detail || {},
        p: location.pathname,
        t: Date.now(),
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/track', new Blob([payload], { type: 'application/json' }));
      }
    } catch (_) {}
  }

  document.addEventListener('click', function (e) {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (href.indexOf('calendly.com') !== -1) {
      send('cta_calendly_click', { href: href, text: (a.textContent || '').trim().slice(0, 80) });
    } else if (href.indexOf('tel:') === 0) {
      send('cta_tel_click', { href: href });
    }
  }, { capture: true, passive: true });

  document.addEventListener('DOMContentLoaded', function () {
    const form = document.getElementById('contactForm');
    if (!form) return;
    form.addEventListener('submit', function () {
      send('contact_form_submit_attempt', {});
    });
    document.addEventListener('contact:success', function () {
      send('contact_form_submit_success', {});
    });
    document.addEventListener('calendly.event_scheduled', function () {
      send('calendly_booking_complete', {});
    });
    /* Pricing calculator intent events, dispatched by pricing.js. The
       generic cta_calendly_click event above still fires for the
       calculator's Book-a-Call button (it matches any calendly.com
       href); pricing_book_call_click adds the tier/users/total/addons
       context that the generic event can't capture. */
    document.addEventListener('pricing:tier', function (e) {
      send('pricing_tier_selected', e.detail || {});
    });
    document.addEventListener('pricing:addon', function (e) {
      send('pricing_addon_selected', e.detail || {});
    });
    document.addEventListener('pricing:cta-click', function (e) {
      send('pricing_book_call_click', e.detail || {});
    });
    window.addEventListener('message', function (e) {
      if (!e || !e.data || typeof e.data !== 'object') return;
      if (e.data.event === 'calendly.event_scheduled') {
        send('calendly_booking_complete', {});
      }
    });
  });
})();


// Scroll to Top Button Functionality
document.addEventListener('DOMContentLoaded', function() {
    const scrollToTopBtn = document.getElementById('scrollToTop');
    if (!scrollToTopBtn) return;

    // Show/hide button based on scroll position
    window.addEventListener('scroll', () => {
        if (window.pageYOffset > 300) {
            scrollToTopBtn.classList.add('visible');
        } else {
            scrollToTopBtn.classList.remove('visible');
        }
    }, { passive: true });
    
    // Scroll to top when button is clicked
    scrollToTopBtn.addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
});

document.addEventListener('DOMContentLoaded', function() {
    // Mobile menu toggle
    const mobileToggle = document.getElementById('mobileToggle');
    const mobileMenu = document.getElementById('mobileMenu');
    const navbarOverlay = document.getElementById('navbarOverlay');
    const body = document.body;
    if (!mobileToggle || !mobileMenu || !navbarOverlay) return;

    const closeMobileMenu = () => {
        mobileMenu.classList.remove('active');
        navbarOverlay.classList.remove('active');
        body.classList.remove('menu-open');
        mobileToggle.setAttribute('aria-expanded', 'false');
        mobileToggle.setAttribute('aria-label', 'Open navigation menu');
        mobileToggle.querySelector('i').className = 'fi fi-rs-burger-menu';
    };

    mobileToggle.addEventListener('click', () => {
        mobileMenu.classList.toggle('active');
        const isOpen = mobileMenu.classList.contains('active');
        mobileToggle.setAttribute('aria-expanded', String(isOpen));
        mobileToggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
        
        // Toggle overlay - ADD THIS
        if (isOpen) {
            navbarOverlay.classList.add('active');
            body.classList.add('menu-open');
        } else {
            navbarOverlay.classList.remove('active');
            body.classList.remove('menu-open');
        }
        
        mobileToggle.querySelector('i').className = isOpen ? 'fi fi-rs-cross' : 'fi fi-rs-burger-menu';
    });

    // Mobile accordion functionality
    const accordionTriggers = document.querySelectorAll('.mobile-accordion-trigger');
    
    accordionTriggers.forEach(trigger => {
        trigger.addEventListener('click', () => {
            const accordion = trigger.parentElement;
            const isActive = accordion.classList.contains('active');

            // Close all accordions
            document.querySelectorAll('.mobile-accordion').forEach(acc => {
                acc.classList.remove('active');
                const t = acc.querySelector('.mobile-accordion-trigger');
                if (t) t.setAttribute('aria-expanded', 'false');
            });

            // Open clicked accordion if it wasn't active
            if (!isActive) {
                accordion.classList.add('active');
                trigger.setAttribute('aria-expanded', 'true');
            }
        });
    });

    // Close mobile menu when clicking the overlay
    navbarOverlay.addEventListener('click', () => {
        closeMobileMenu();
    });

    // Close mobile menu when clicking outside
    document.addEventListener('click', (e) => {
        if (mobileMenu.classList.contains('active') && 
            !mobileMenu.contains(e.target) && 
            !mobileToggle.contains(e.target)) {
            closeMobileMenu();
        }
    });

    // Close mobile menu when pressing Escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && mobileMenu.classList.contains('active')) {
            closeMobileMenu();
        }
    });

    // Close mobile menu when clicking a link
    const mobileLinks = document.querySelectorAll('.mobile-link, .mobile-dropdown-item, .mobile-btn');
    mobileLinks.forEach(link => {
        link.addEventListener('click', () => {
            closeMobileMenu();
        });
    });

    // Turning a tablet can bring in the desktop header, which has no button
    // to close this menu.
    window.addEventListener('resize', () => {
        if (mobileMenu.classList.contains('active') && getComputedStyle(mobileToggle).display === 'none') {
            closeMobileMenu();
        }
    });

    // // Theme toggle functionality
    // const themeToggle = document.getElementById('themeToggle');
    
    // themeToggle.addEventListener('click', () => {
    //     themeToggle.classList.toggle('dark');
    //     // You can add actual theme switching logic here if needed
    // });

    // Sticky navbar: add a shadow once the page is scrolled so the header
    // (and the red Call button) reads as a distinct, always-present bar.
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        const onScroll = () => {
            navbar.classList.toggle('scrolled', window.pageYOffset > 8);
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
    }
});

// Desktop header on a touch screen (landscape tablet, touch laptop). There is
// no hover, so a tap on a label followed its link and the menu under it could
// not be opened. The first tap now opens the menu, the second follows the link.
document.addEventListener('DOMContentLoaded', function () {
    const dropdowns = document.querySelectorAll('.navbar-dropdown');
    const closeAll = () => dropdowns.forEach((dropdown) => dropdown.classList.remove('open'));
    dropdowns.forEach((dropdown) => {
        const trigger = dropdown.querySelector('.dropdown-trigger');
        const menu = dropdown.querySelector('.dropdown-menu');
        if (!trigger || !menu) return;
        let opensMenu = false;
        trigger.addEventListener('pointerdown', (e) => {
            opensMenu = e.pointerType === 'touch' && getComputedStyle(menu).visibility === 'hidden';
        });
        trigger.addEventListener('click', (e) => {
            if (!opensMenu) return;
            opensMenu = false;
            e.preventDefault();
            dropdown.classList.add('open');
        });
        menu.addEventListener('click', closeAll);
    });
    document.addEventListener('pointerdown', (e) => {
        dropdowns.forEach((dropdown) => {
            if (!dropdown.contains(e.target)) dropdown.classList.remove('open');
        });
    });
    // A touch laptop has a mouse too. Once it moves, hover takes over.
    document.addEventListener('pointerover', (e) => {
        if (e.pointerType === 'mouse') closeAll();
    });
    // Back can bring a page out of memory exactly as it was left.
    window.addEventListener('pageshow', closeAll);
});

// Active-page highlight. Compares each nav link's resolved pathname to the
// current URL (the browser resolves relative/`../` hrefs for us), so it works
// across root and /blog/ pages without per-page edits.
document.addEventListener('DOMContentLoaded', function () {
    const norm = (p) => p.replace(/index\.html$/, '').replace(/\/+$/, '') || '/';
    const current = norm(location.pathname);
    const links = document.querySelectorAll(
        '.navbar-link[href], .dropdown-item[href], .mobile-link[href], .mobile-dropdown-item[href]'
    );
    links.forEach((a) => {
        if (norm(a.pathname) !== current) return;
        a.classList.add('active');
        a.setAttribute('aria-current', 'page');
        // Bubble the highlight up to the parent dropdown / accordion trigger.
        const dd = a.closest('.navbar-dropdown');
        if (dd) dd.querySelector('.dropdown-trigger')?.classList.add('active');
        const acc = a.closest('.mobile-accordion');
        if (acc) acc.querySelector('.mobile-accordion-trigger')?.classList.add('active');
    });
});

// ------ Motion: scroll reveal, FAQ open animation, reading progress, lazy
// image fade. Styles live in the MOTION section of main.css. Everything here
// respects prefers-reduced-motion and degrades to the plain page without JS.
(function () {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ready = (fn) => {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
        else fn();
    };

    // Scroll reveal, inner pages only: the home page has its own animations.
    ready(function () {
        if (document.getElementById('gridCanvas')) return;
        document.body.classList.add('motion-inner');
        if (reducedMotion || !('IntersectionObserver' in window)) return;
        const selector = [
            '.key-facts', '.service-card', '.icon-card', '.scenario-card', '.location-cta',
            '.location-faq details', '.faq-item', '.blog-card', '.blog-post-cta',
            '.certification-card', '.portfolio-card', '.stripe-card',
        ].join(', ');
        const fold = window.innerHeight;
        const items = [];
        document.querySelectorAll(selector).forEach((el) => {
            // Leave anything that touches the first screen alone so nothing flashes.
            if (el.getBoundingClientRect().top < fold) return;
            el.classList.add('reveal');
            items.push(el);
        });
        if (!items.length) return;
        // Short stagger between siblings in the same grid or list.
        items.forEach((el) => {
            const siblings = Array.from(el.parentElement.children).filter((c) => c.classList.contains('reveal'));
            const i = siblings.indexOf(el);
            if (i > 0) el.style.transitionDelay = Math.min(i, 4) * 60 + 'ms';
        });
        // Once revealed, hand the block back to its own styles: drop both
        // classes and the stagger delay so later hover transitions are untouched.
        // Each block settles on its own: when its own transition ends (a
        // child's hover transition bubbling up must not count), or one second
        // after it was shown, which covers a stylesheet that cancels the
        // transition. There is no page-wide timer: an earlier version settled
        // every block four seconds after load, so visitors who read the first
        // screen for longer than that never saw the reveal at all.
        const timers = new Map();
        const settle = (el) => {
            clearTimeout(timers.get(el));
            timers.delete(el);
            el.classList.remove('reveal', 'is-visible');
            el.style.transitionDelay = '';
        };
        const io = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const el = entry.target;
                io.unobserve(el);
                const onEnd = (event) => {
                    if (event.target !== el) return;
                    el.removeEventListener('transitionend', onEnd);
                    settle(el);
                };
                el.addEventListener('transitionend', onEnd);
                timers.set(el, setTimeout(() => {
                    el.removeEventListener('transitionend', onEnd);
                    settle(el);
                }, 1000));
                el.classList.add('is-visible');
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
        items.forEach((el) => io.observe(el));
    });

    // FAQ open and close animation for the <details> accordions. The answer is
    // the single element after the summary; anything else keeps native behaviour.
    ready(function () {
        if (reducedMotion) return;
        document.querySelectorAll('.location-faq details, details.faq-item').forEach((details) => {
            const summary = details.querySelector(':scope > summary');
            const panel = summary && summary.nextElementSibling;
            if (!summary || !panel || panel.nextElementSibling || typeof panel.animate !== 'function') return;
            let running = null;
            summary.addEventListener('click', (event) => {
                event.preventDefault();
                if (running) return;
                // Padding tweens with the height so the answer never jumps by
                // its own padding at either end. The open state uses the
                // answer's own resting opacity (the pricing FAQ rests at 0.82),
                // so it never brightens past where it settles.
                const cs = getComputedStyle(panel);
                const open = { height: panel.offsetHeight + 'px', paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, opacity: cs.opacity };
                const shut = { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 };
                panel.style.overflow = 'hidden';
                if (details.open) {
                    running = panel.animate([open, shut], { duration: 200, easing: 'ease' });
                    running.onfinish = () => {
                        details.open = false;
                        panel.style.overflow = '';
                        running = null;
                    };
                } else {
                    details.open = true;
                    const grown = getComputedStyle(panel);
                    open.height = panel.offsetHeight + 'px';
                    open.paddingTop = grown.paddingTop;
                    open.paddingBottom = grown.paddingBottom;
                    running = panel.animate([shut, open], { duration: 240, easing: 'ease' });
                    running.onfinish = () => {
                        panel.style.overflow = '';
                        running = null;
                    };
                }
            });
        });
    });

    // Reading progress on blog posts: a thin line along the navbar's bottom
    // edge that fills as the article scrolls past.
    ready(function () {
        const post = document.querySelector('main.blog-post');
        const navbar = document.querySelector('.navbar');
        if (!post || !navbar) return;
        const bar = document.createElement('div');
        bar.className = 'read-progress';
        bar.setAttribute('aria-hidden', 'true');
        navbar.appendChild(bar);
        let queued = false;
        const update = () => {
            queued = false;
            const total = post.offsetHeight - window.innerHeight;
            if (total <= 0) {
                bar.style.transform = 'scaleX(1)';
                return;
            }
            const passed = Math.min(Math.max(-post.getBoundingClientRect().top, 0), total);
            bar.style.transform = 'scaleX(' + (passed / total).toFixed(4) + ')';
        };
        window.addEventListener('scroll', () => {
            if (queued) return;
            queued = true;
            requestAnimationFrame(update);
        }, { passive: true });
        window.addEventListener('resize', update);
        update();
    });

    // Lazy images fade in. Only images still loading get the class, so cached
    // images never flash.
    ready(function () {
        if (reducedMotion) return;
        document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
            if (img.complete) return;
            img.classList.add('img-fade');
            const done = () => img.classList.add('is-loaded');
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
            if (img.complete) done();
        });
    });
})();

// Contact page: load the booking calendar only when the visitor asks for it,
// so its scripts and cookies stay off the page until then.
document.addEventListener('DOMContentLoaded', function () {
    const btn = document.getElementById('calendlyLoadBtn');
    const box = document.getElementById('calendlyLazy');
    if (!btn || !box) return;
    btn.addEventListener('click', function () {
        const widget = document.createElement('div');
        widget.className = 'calendly-inline-widget';
        widget.setAttribute('data-url', btn.getAttribute('data-url'));
        box.replaceWith(widget);
        const script = document.createElement('script');
        script.src = 'https://assets.calendly.com/assets/external/widget.js';
        script.async = true;
        document.body.appendChild(script);
    }, { once: true });
});

// Easter eggs. Nothing extra loads and nothing on the page changes until a
// visitor asks for the ghost: type "ghost" (or "ghosxt"), "phish", "password"
// or "restore" outside a form field, enter the Konami code, or tap the footer
// ghost three times. The eggs are in eggs.js, fetched from this folder with
// this file's ?v= stamp on first use. The one hint on the page is the footer
// ghost: it ducks and peeks once when it scrolls into view, and when the mouse
// reaches it.
(function () {
    const self = document.currentScript;
    if (!self || !self.src) return;
    const src = self.src.replace(/main(\.min)?\.js/, 'eggs$1.js');
    const KONAMI = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a';
    let keys = [];
    let loading = false;

    const summon = (how) => {
        if (window.ghosxtEgg) {
            window.ghosxtEgg(how);
            return;
        }
        if (loading) return;
        loading = true;
        const script = document.createElement('script');
        script.src = src;
        script.onload = script.onerror = () => {
            loading = false;
            script.remove();
            if (window.ghosxtEgg) window.ghosxtEgg(how);
        };
        document.head.appendChild(script);
    };

    // The Christmas gift in snow.js asks for the ghost this way.
    document.addEventListener('ghosxt:gift', () => summon('gift'));

    document.addEventListener('keydown', (e) => {
        if (!e.key || e.key === 'Shift' || e.repeat || e.isComposing) return;
        const field = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
        if (field || e.ctrlKey || e.metaKey || e.altKey) {
            keys = [];
            return;
        }
        keys = keys.concat(e.key.length === 1 ? e.key.toLowerCase() : e.key).slice(-10);
        if (keys.join(' ') === KONAMI) summon('konami');
        else {
            const word = keys.join('').match(/(gho(?:st|sxt)|phish|password|restore)$/);
            if (word) {
                keys = [];
                summon(word[1]);
            }
        }
    });

    // Sink out of sight, look over the edge, pop back up. The clip hides the
    // part that has sunk, and nothing is left on the image afterwards.
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const at = (sunk, offset, tilt) => ({
        transform: 'translateY(' + sunk + '%) rotate(' + (tilt || 0) + 'deg)',
        clipPath: 'inset(-20% -20% ' + sunk + '% -20%)',
        offset: offset,
        easing: 'ease-in-out',
    });
    const PEEK = [at(0, 0), at(100, 0.2), at(100, 0.3), at(20, 0.45), at(20, 0.7), at(-12, 0.84, -6), at(0, 0.93, 4), at(0, 1)];
    const HOP = [at(0, 0), at(-16, 0.4, -7), at(0, 1)];
    let moving = null;
    const move = (ghost, frames, ms) => {
        if (calm.matches || !ghost.animate || (moving && moving.playState === 'running')) return;
        moving = ghost.animate(frames, ms);
        // The holiday hat snow.js lays over the ghost rides along.
        const hat = ghost.parentNode.querySelector('.snow-hat');
        if (hat) hat.animate(frames, ms);
    };

    document.addEventListener('DOMContentLoaded', () => {
        const footerGhost = document.querySelector('.footer-brand img');
        if (footerGhost) {
            footerGhost.style.cursor = 'pointer';
            footerGhost.addEventListener('pointerenter', (e) => {
                if (e.pointerType === 'mouse') move(footerGhost, PEEK, 1900);
            });
            if ('IntersectionObserver' in window) {
                // Watch the row, not the image: the image moves.
                const seen = new IntersectionObserver((entries) => {
                    if (!entries.some((entry) => entry.isIntersecting)) return;
                    seen.disconnect();
                    setTimeout(() => move(footerGhost, PEEK, 1900), 500);
                }, { threshold: 1 });
                seen.observe(footerGhost.parentNode);
            }
        }
        document.querySelectorAll('.footer-brand img, .error-code').forEach((ghost) => {
            let taps = 0;
            let last = 0;
            // Three quick taps should not zoom the page or select text.
            ghost.style.touchAction = 'manipulation';
            ghost.style.userSelect = 'none';
            ghost.style.webkitUserSelect = 'none';
            ghost.addEventListener('click', () => {
                const now = Date.now();
                taps = now - last < 600 ? taps + 1 : 1;
                last = now;
                if (taps < 3) {
                    if (ghost === footerGhost) move(ghost, HOP, 280);
                    return;
                }
                taps = 0;
                summon('tapped');
            });
        });
    });

    console.log(
        '%cboo.%c\nIf someone told you to paste something in here, that is the scam.\nIf you are just curious, click the page and type: ghost\nIt answers to three other words, too. One is a kind of email.',
        'color:#b71c1c;font:700 24px Roboto,sans-serif',
        'font:14px Roboto,sans-serif'
    );
})();

// ------ The season calendar: what the site puts on for a holiday, and when.
//
// HOW TO ADD A HOLIDAY
// 1. Write the effect as its own file next to this one, for example
//    assets/js/fireworks.js. It gets the values from its line below through
//    document.currentScript.dataset, plus "until", the moment it is over. It
//    has to take itself down at that moment, because a tab can stay open past
//    midnight, and build everything before it adds anything to the page. A
//    Stop button saves the choice with sessionStorage.setItem('<id>', 'off').
// 2. Add one line to SEASONS below. For New Year's Eve and New Year's Day:
//      { id: 'new-year', on: '12-31 to 01-01', slot: 'sky', file: 'fireworks' },
// 3. Run python3 scripts/minify.py, then node --test audit/tests/*.mjs. The
//    test finds a missing comma, a misspelled date or a missing file.
// 4. Look at it on a preview address with ?season=new-year at the end.
//    ?season=none shows the page with nothing on. Both work on every host
//    except ghosxt.com and www.ghosxt.com. An effect that is on because of
//    this switch also gets data-preview="1".
//
// WHAT GOES IN A LINE
//   id     its name, one word, used once
//   on     when, every year, by the visitor's own clock, last day included:
//            '12-31'                    one day, month first
//            '12-23 to 12-26'           several days, may cross New Year
//            'all of October'           a whole month
//            'second Tuesday'           every month, first to fourth
//            'first Thursday of May'    once a year
//   days   how many days it stays, for a rule that names one day. 'second
//          Tuesday' with days: 4 is that Tuesday and the three days after.
//   year   only the run that starts in this year. Leave it out for every year.
//   slot   'sky' draws over the page, 'banner' is a line of text at the top.
//          One per slot at a time: if two match, the first in the list wins.
//   file   the effect's file name, without .js
//   data   fixed values for the effect
//   dates  days the effect has to know, counted from its first day as day 1.
//          They arrive as the time that day begins.
//
// Every effect gets the same manners from here: nothing on pages about
// ransomware or for visitors who are saving data, nothing that moves for
// visitors who prefer reduced motion, and what was stopped stays off until the
// tab is closed. A bad line or a missing file is skipped, and the page carries
// on without it. A bad line is one with a date that cannot be read, or with
// "days" or "dates" that are not whole numbers of 1 or more. An effect that
// throws shows as one ordinary error in the console, so tests can see it.
// Nothing else on the page changes.
//
// Other code can ask what is on right now: window.ghosxtSeason('sky') gives
// the id ('snow') or null. It answers from the moment this file has run, before
// the effect itself has loaded, and turns null when the visitor stops it, when
// it is over or when its file does not load. It says what is scheduled: it
// cannot tell whether an effect that loaded is working.
(function () {
    // audit/tests/calendar.test.mjs cuts out and runs what is between these two marks.
    // CALENDAR BEGINS
    const SEASONS = [
        // Every December. Day 4, the 26th, is the melt. Adding "year: 2027," would make it that year only.
        { id: 'snow', on: '12-23 to 12-26', slot: 'sky', file: 'snow', dates: { thaw: 4 } },
        { id: 'patch-tuesday', on: 'second Tuesday', days: 4, slot: 'banner', file: 'patch-tuesday', dates: { from: 1 } },
        { id: 'new-year', on: '12-31 to 01-01', slot: 'sky', file: 'newyear', dates: { midnight: 2 } },
    ];

    // Each slot, and whether what goes in it moves.
    const MOVES = { sky: true, banner: false };
    const NTH = ['first', 'second', 'third', 'fourth'];
    const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    const DATES = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?: to (0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]))?$/;

    // A whole number of 1 or more, also when typed with quotes.
    const isCount = (value) => Number.isInteger(Number(value)) && Number(value) >= 1;

    // Midnight so many days after a date. Counts days, not hours: two days a
    // year do not have 24.
    const plus = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + Number(days));

    // The run of an entry that starts in this month: [start, end], where the
    // end is the first moment it is over. Null when none does.
    const runIn = (entry, year, month) => {
        if (entry.year && Number(entry.year) !== year) return null;
        const rule = String(entry.on).trim().replace(/\s+/g, ' ').toLowerCase();
        const [, fromMonth, fromDay, toMonth, toDay] = rule.match(DATES) || [];
        const [, whole] = rule.match(/^all of (\w+)$/) || [];
        const [, nth, weekday, only] = rule.match(/^(\w+) (\w+?)(?: of (\w+))?$/) || [];
        const days = entry.days === undefined ? 1 : entry.days;
        let start;
        let end;
        if (fromMonth) {
            if (fromMonth - 1 !== month) return null;
            start = new Date(year, month, fromDay);
            // February 29 in a year without one is March 1. Those never start.
            if (!toMonth && start.getMonth() !== month) return null;
            const nextYear = toMonth + toDay < fromMonth + fromDay ? 1 : 0;
            end = toMonth
                ? new Date(Math.min(new Date(year + nextYear, toMonth - 1, Number(toDay) + 1), new Date(year + nextYear, toMonth, 1)))
                : plus(start, days);
        } else if (whole) {
            if (MONTHS.indexOf(whole) !== month) return null;
            start = new Date(year, month, 1);
            end = new Date(year, month + 1, 1);
        } else {
            const week = NTH.indexOf(nth);
            const wanted = WEEKDAYS.indexOf(weekday);
            if (week < 0 || wanted < 0 || (only && MONTHS.indexOf(only) !== month)) return null;
            start = new Date(year, month, 1);
            start = plus(start, (wanted - start.getDay() + 7) % 7 + 7 * week);
            end = plus(start, days);
        }
        // Nothing seasonal lasts three months. This catches an end typed before
        // its start, which would otherwise run nearly all year.
        return end > start && Math.round((end - start) / 864e5) < 90 ? [start, end] : null;
    };

    // The first run that passes the test, looking month by month.
    const findRun = (entry, year, month, step, months, test) => {
        for (let i = 0; i < months; i += 1) {
            const first = new Date(year, month + i * step, 1);
            const run = runIn(entry, first.getFullYear(), first.getMonth());
            if (run && test(run)) return run;
        }
        return null;
    };

    // What is on at this moment, on this page, for this visitor. Touches
    // nothing outside itself.
    const whatsOn = (list, visit) => {
        const now = visit.now;
        if (visit.saving || /ransomware/.test(visit.path)) return [];
        // The live site ignores ?season=. Every other host is a preview.
        let asked = /^(www\.)?ghosxt\.com\.?$/i.test(visit.host) ? null : new URLSearchParams(visit.search).get('season');
        if (asked !== 'none' && !list.some((entry) => entry && entry.id === asked)) asked = null;
        const taken = [];
        const on = [];
        list.forEach((entry) => {
            if (!entry || !entry.id || !entry.file || typeof MOVES[entry.slot] !== 'boolean') return;
            if (entry.days !== undefined && !isCount(entry.days)) return;
            if (!Object.values(entry.dates || {}).every(isCount)) return;
            if (taken.includes(entry.slot) || (asked && asked !== entry.id)) return;
            let run;
            if (asked) {
                // Any real run, moved so that today is its first day. Eight
                // years always hold a February 29, also around 2100.
                run = findRun(entry, Number(entry.year) || now.getFullYear(), 0, 1, 97, () => true);
                const today = plus(now, 0);
                if (run) run = [today, plus(today, Math.round((run[1] - run[0]) / 864e5))];
            } else {
                run = findRun(entry, now.getFullYear(), now.getMonth(), -1, 4, (one) => now >= one[0] && now < one[1]);
            }
            if (!run) return;
            // Its slot is taken even if this visitor does not get to see it:
            // who stops one effect should not be handed the next.
            taken.push(entry.slot);
            if ((visit.calm && MOVES[entry.slot]) || visit.stopped(entry.id)) return;
            const data = Object.assign({}, entry.data);
            Object.keys(entry.dates || {}).forEach((name) => {
                data[name] = plus(run[0], entry.dates[name] - 1).getTime();
            });
            if (asked) data.preview = 1;
            on.push({ id: entry.id, slot: entry.slot, file: entry.file, until: run[1].getTime(), data: data });
        });
        return on;
    };
    // CALENDAR ENDS

    const self = document.currentScript;
    let on = [];
    const stopped = (id) => {
        try {
            return sessionStorage.getItem(id) === 'off';
        } catch (_) {
            return false;
        }
    };
    window.ghosxtSeason = (slot) => {
        const entry = on.find((one) => one.slot === slot && Date.now() < one.until && !stopped(one.id));
        return entry ? entry.id : null;
    };

    if (!self || !self.src) return;
    try {
        on = whatsOn(SEASONS, {
            now: new Date(),
            path: location.pathname,
            host: location.hostname,
            search: location.search,
            calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            saving: !!(navigator.connection && navigator.connection.saveData),
            stopped: stopped,
        });
    } catch (_) {}

    // The file comes from this folder with this file's ?v= stamp, once the page
    // has loaded.
    const start = (entry) => {
        const script = document.createElement('script');
        const drop = () => {
            on = on.filter((one) => one !== entry);
        };
        script.src = self.src.replace(/main(\.min)?\.js/, entry.file + '$1.js');
        try {
            Object.assign(script.dataset, entry.data, { until: entry.until });
        } catch (_) {
            // A name in "data" that cannot be an attribute.
            drop();
            return;
        }
        script.addEventListener('error', drop);
        document.head.appendChild(script);
    };
    if (on.length) window.addEventListener('load', () => on.forEach(start));
})();
