/* /blog/all: a category button lists only the posts of that category.
   Without this script the buttons still jump to the category's newest post. */
(function () {
    'use strict';

    const filters = document.querySelector('.explorer-filters');
    const table = document.querySelector('.explorer-table-wrap');
    const status = document.querySelector('.explorer-count');
    if (!filters || !table || !status) return;

    const rows = Array.from(table.querySelectorAll('tbody tr'));
    const buttons = Array.from(filters.querySelectorAll('.explorer-folder'));
    const categoryOf = (button) => button.textContent.replace(/\d+\s*$/, '').trim();

    // Added here and not in the page, because it only works with this script.
    const showAll = document.createElement('a');
    showAll.className = 'explorer-folder';
    showAll.href = location.pathname;
    showAll.textContent = 'Show all ' + rows.length;
    showAll.hidden = true;
    filters.append(showAll);
    status.setAttribute('role', 'status');

    // The address decides what is listed, so links and the Back button work.
    // Any other hash, such as the skip link's, leaves the list as it is.
    function apply() {
        const active = buttons.find((button) => button.hash === location.hash);
        if (!active && location.hash) return;
        const category = active ? categoryOf(active) : '';
        let shown = 0;
        rows.forEach((row) => {
            row.hidden = Boolean(active) && row.querySelector('.col-kind').textContent.trim() !== category;
            if (!row.hidden) shown += 1;
        });
        buttons.forEach((button) => {
            if (button === active) button.setAttribute('aria-current', 'true');
            else button.removeAttribute('aria-current');
        });
        showAll.hidden = !active;
        status.innerHTML = '<strong>' + shown + '</strong> ' + (shown === 1 ? 'item' : 'items');
    }

    // Puts the start of the list a third down the screen, under "Show all".
    function showList(behavior) {
        window.scrollBy({ top: table.getBoundingClientRect().top - window.innerHeight / 3, behavior });
    }

    filters.addEventListener('click', (e) => {
        const button = e.target.closest('.explorer-folder');
        if (!button || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        // The same button twice is one step for the Back button.
        if (button.hash !== location.hash) {
            history.pushState(null, '', button === showAll ? location.pathname : button.hash);
        }
        apply();
        // On a phone the buttons fill the screen and the list starts below it.
        if (table.getBoundingClientRect().top > window.innerHeight * 0.6) showList();
    });
    window.addEventListener('popstate', apply);
    apply();

    // The browser opens a link to a category at its first post, with every sign
    // of the filter above the screen. Back and reload keep the visitor's place.
    const visit = performance.getEntriesByType('navigation')[0];
    if (!showAll.hidden && visit && visit.type === 'navigate') {
        window.addEventListener('load', () => showList('instant'), { once: true });
    }
})();
