/* /blog/all: a category button lists only the posts of that category.
   Without this script the buttons still jump to the category's newest post. */
(function () {
    'use strict';

    const filters = document.querySelector('.explorer-filters');
    const table = document.querySelector('.explorer-table-wrap');
    const count = document.querySelector('.explorer-count strong');
    if (!filters || !table || !count) return;

    const rows = Array.from(table.querySelectorAll('tbody tr'));
    const buttons = Array.from(filters.querySelectorAll('.explorer-folder'));
    const categoryOf = (button) => button.textContent.replace(/\d+\s*$/, '').trim();

    // Added here and not in the page, because it only works with this script.
    const showAll = document.createElement('a');
    showAll.className = 'explorer-folder';
    showAll.href = location.pathname;
    showAll.textContent = 'Show all ' + rows.length;
    filters.append(showAll);
    count.parentElement.setAttribute('role', 'status');

    // The address decides what is listed, so links and the Back button work.
    function apply() {
        const active = buttons.find((button) => button.hash === location.hash);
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
        count.textContent = shown;
    }

    filters.addEventListener('click', (e) => {
        const button = e.target.closest('.explorer-folder');
        if (!button || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        history.pushState(null, '', button === showAll ? location.pathname : button.hash);
        apply();
        // On a phone the buttons fill the screen and the list starts below it.
        const top = table.getBoundingClientRect().top;
        if (top > window.innerHeight * 0.6) window.scrollBy({ top: top - window.innerHeight / 3 });
    });
    window.addEventListener('popstate', apply);
    apply();
})();
