https://matt3756-tech.github.io/pink-7-slot/


PINK SEVENS SLOTS
Run:   python3 -m http.server   (in this folder) -> open http://localhost:8000
       or just double-click index.html (file://) — works too; use "Export settings.js" in the editor for file:// settings.
PixiJS v7 loads from ./pixi.min.js if present, else jsDelivr/cdnjs. Drop a local pixi.min.js here for fully offline play.
Editor: EDITOR button. Export settings.json (or settings.js) and place it beside index.html.
Keys: Space/Enter = spin.

Editor on/off: index.html -> GAME_OPTIONS.editor = true | false
Sounds: drop your own files into sfx/ (see sfx/README.txt). Empty files = built-in synth sounds.
Background: pink_bg.mp4 (1280x720). Replace it or change the path in Editor > BG. Particle glitter texture is embedded in particle.js.

Shipping your tuned settings: Editor > Export > "Export both for game folder", then put settings.json + settings.js next to index.html (replace old ones).
