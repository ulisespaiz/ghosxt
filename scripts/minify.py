#!/usr/bin/env python3
"""Minify the site's CSS and JS, and (optionally) point every page at the
minified copies.

The source files under assets/css/ and assets/js/ stay the editable source of
truth. This produces a `*.min.css` / `*.min.js` next to each, using the
safe, conservative rcssmin / rjsmin minifiers (whitespace/comment removal only,
no risky JS transforms). Run it before deploying whenever CSS/JS changes,
the same way the other scripts/ generators are run.

    pip install rcssmin rjsmin        # one-time, and node must be on PATH
    python3 scripts/minify.py         # build assets/**/*.min.{css,js}
    python3 scripts/minify.py --refs  # also rewrite <link>/<script> refs in *.html + blog/*.html
    python3 scripts/minify.py --check # report what --refs would change, write nothing

Cloudflare already serves these brotli-compressed, so the win is the ~30-40%
smaller *uncompressed* payload (parse time + a smaller compressed transfer).
"""

import os
import re
import shutil
import subprocess
import sys
import glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


# rjsmin only strips whitespace, so it would pass a typo straight into the file
# the pages load. Node reads each source first. It comes in through stdin as
# commonjs because the pages load classic scripts: given the path, node would
# also accept a module, and an `export` breaks a classic script.
def syntax_error(node, path, src):
    run = subprocess.run([node, "--check", "--input-type=commonjs", "-"], input=src,
                         capture_output=True, encoding="utf-8")
    if run.returncode == 0:
        return None
    return run.stderr.replace("[stdin]", os.path.relpath(path, ROOT)).strip()


def minify_assets():
    import rcssmin
    import rjsmin
    total_src = total_min = 0
    refused = 0
    node = shutil.which("node")
    if not node:
        refused += 1
        print("NOT minified, all of assets/js: node is not on PATH to check it for syntax errors")
    for path in glob.glob(os.path.join(ROOT, "assets/css/*.css")):
        if path.endswith(".min.css"):
            continue
        src = open(path, encoding="utf-8").read()
        out = rcssmin.cssmin(src)
        open(path[:-4] + ".min.css", "w", encoding="utf-8").write(out)
        total_src += len(src); total_min += len(out)
    for path in glob.glob(os.path.join(ROOT, "assets/js/*.js")):
        if path.endswith(".min.js") or not node:
            continue
        src = open(path, encoding="utf-8").read()
        error = syntax_error(node, path, src)
        if error:
            refused += 1
            print(f"NOT minified, syntax error in {os.path.relpath(path, ROOT)}:\n{error}")
            continue
        out = rjsmin.jsmin(src)
        open(path[:-3] + ".min.js", "w", encoding="utf-8").write(out)
        total_src += len(src); total_min += len(out)
    if total_src:
        print(f"minified assets: {total_src} -> {total_min} bytes "
              f"({100 - round(total_min / total_src * 100)}% smaller uncompressed)")
    return refused


# Rewrite `assets/css/foo.css` -> `assets/css/foo.min.css` (same for .js), but
# only for the site's own assets, preserving any `?v=` cache-busting suffix and
# never touching already-minified refs or third-party URLs.
# Paths may be relative (`assets/`, `../assets/`) or start at the root
# (`/assets/`): 404.html uses root paths because it is served at any depth.
REF_RE = re.compile(r'((?:href|src)="(?:\.\./|/)?assets/(?:css|js)/[a-zA-Z0-9_-]+)\.(css|js)((?:\?[^"]*)?")')


def rewrite_refs(check_only=False):
    changed = 0
    for path in (glob.glob(os.path.join(ROOT, "*.html")) + glob.glob(os.path.join(ROOT, "blog/*.html"))
                 + glob.glob(os.path.join(ROOT, "case-studies/*.html"))):
        s = open(path, encoding="utf-8").read()
        new = REF_RE.sub(lambda m: f"{m.group(1)}.min.{m.group(2)}{m.group(3)}", s)
        if new != s:
            changed += 1
            if not check_only:
                open(path, "w", encoding="utf-8").write(new)
    verb = "would rewrite" if check_only else "rewrote refs in"
    print(f"{verb} {changed} HTML files")


# Bump the `?v=` cache-busting tag on every site-own CSS/JS reference so
# browsers and the edge stop serving a stale copy against new HTML.
STAMP_RE = re.compile(r'((?:href|src)="(?:\.\./|/)?assets/(?:css|js)/[a-zA-Z0-9_-]+\.(?:min\.)?(?:css|js))\?v=[^"]*"')


def stamp_refs(version):
    import datetime
    if not version:
        version = datetime.date.today().strftime("%Y-%m-%d") + "a"
    targets = (glob.glob(os.path.join(ROOT, "*.html"))
               + glob.glob(os.path.join(ROOT, "blog/*.html"))
               + glob.glob(os.path.join(ROOT, "case-studies/*.html"))
               + [os.path.join(ROOT, "scripts/_chrome_source.html")])
    changed = 0
    for path in targets:
        s = open(path, encoding="utf-8").read()
        new = STAMP_RE.sub(lambda m: f'{m.group(1)}?v={version}"', s)
        if new != s:
            changed += 1
            open(path, "w", encoding="utf-8").write(new)
    print(f"stamped ?v={version} on site asset refs in {changed} files")


if __name__ == "__main__":
    # Never point pages at, or stamp, a copy that is older than its source.
    if minify_assets():
        sys.exit(1)
    if "--refs" in sys.argv:
        rewrite_refs(check_only=False)
    elif "--check" in sys.argv:
        rewrite_refs(check_only=True)
    for arg in sys.argv[1:]:
        if arg == "--stamp" or arg.startswith("--stamp="):
            stamp_refs(arg.partition("=")[2])
