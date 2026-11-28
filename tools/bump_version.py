#!/usr/bin/env python3
"""
Set the app version everywhere and refresh cache-busting addresses, so iPhone Safari loads the
new code, styles and assets after an update (no need to clear the browser cache).

    python3 tools/bump_version.py 0.7.0

Updates: js/version.js (APP_VERSION, used by ver() for images, audio and data),
every relative module import in js/*.js ("./x.js?v=0.7.0" - all imports of a module must use the
same address, otherwise the browser would load it twice), and the CSS / JS / icon links in index.html.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main(v):
    if not re.fullmatch(r"\d+\.\d+\.\d+", v):
        sys.exit("usage: bump_version.py X.Y.Z")
    vf = ROOT / "js" / "version.js"
    vf.write_text(re.sub(r'APP_VERSION = "[^"]+"', f'APP_VERSION = "{v}"', vf.read_text()))
    imp = re.compile(r'''((?:from|import)\s*\(?\s*["'])(\./[\w\-/]+\.js)(?:\?v=[\w.\-]+)?(["'])''')
    for f in sorted((ROOT / "js").glob("*.js")):
        t = f.read_text()
        n = imp.sub(lambda m: f"{m.group(1)}{m.group(2)}?v={v}{m.group(3)}", t)
        if n != t:
            f.write_text(n)
    idx = ROOT / "index.html"
    t = idx.read_text()
    t = re.sub(r'((?:href|src)="(?:css|js|assets/icons)/[\w\-./]+\.(?:css|js|svg|png))(?:\?v=[\w.\-]+)?"', rf'\1?v={v}"', t)
    idx.write_text(t)
    import subprocess
    subprocess.run([sys.executable, str(ROOT / "tools" / "build_offline.py")], check=True)
    print(f"version {v}: js/version.js, module imports, index.html, offline list updated")


if __name__ == "__main__":
    main(*sys.argv[1:])
