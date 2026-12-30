"""Fabrique ../index.html (tout compris) et ../net.js (Firebase).
Usage, dans ce dossier : npm install && npm run build. Le fichier ../config.js n'est jamais touché."""
import subprocess, sys
from pathlib import Path

S = Path(__file__).resolve().parent
JS = ["icones", "roles", "evenements-textes", "moteur", "noyau", "decor", "enligne", "ecrans", "partie", "evenements", "joueur", "discussion", "jouer", "meneur", "gens", "morts", "recit", "minijeux", "medias", "sons", "tavlo", "demarrage"]
lire = lambda f: (S / f).read_text(encoding="utf-8")
css, js = lire("style-v4.css") + lire("style.css"), "\n".join(lire(f + ".js") for f in JS)
assert "</script" not in js.lower() and "</style" not in css.lower()
(S.parent / "index.html").write_text(lire("index.html").replace("__CSS__", css).replace("__JS__", js), encoding="utf-8")
if "--sans-net" not in sys.argv:
    subprocess.run(["npx", "esbuild", "net.js", "--bundle", "--minify", "--format=iife", "--global-name=Net", "--target=es2020", "--legal-comments=none", f"--outfile={S.parent / 'net.js'}", "--log-level=warning"], check=True, cwd=S)
