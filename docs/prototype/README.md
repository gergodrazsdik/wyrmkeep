# The prototype

The playable prototype that the game is built from, as it stood on 2026-12-28. Open [index.html](index.html) in a browser. It is a reference: the game replaces it part by part, and changes go into `src/`, not here.

| Path | What it is |
| --- | --- |
| `index.html` | The whole game in one page: built from the files below by `just prototype` |
| `src/engine.js` | Rules, twists, techniques, solver, grader and generator. No DOM |
| `src/fx.js` | The canvas effects: fire, smoke, fog, portals, wraith, lanterns |
| `src/wyrm3d.js` | The 3D dragon in the header |
| `src/page.html` | Markup, styles, board, hints and texts |
| `src/carve/` | The Python programs that draw the oak frame, the tombstone and the wraith, and their output |

## Drawing the pictures

The programs need Python with numpy, scipy, numba and Pillow. Run them in `src/carve/`: `python3 frame.py 4.2` writes the frame, its moving parts, the ivy leaves and `frame.json`; `python3 gothic.py` writes the tombstone and the wraith.

## Worth knowing

- **Names in the code.** Twists are `charms`, lanterns are `owls`, fog is `mist`.
- **Diagonals and the knight's jump** have no solution together on any board up to 9×9, so they are never drawn together. Fog and the haunted chamber aren't either: hidden walls with an empty chamber leave too little to reason from.
- **Clues are checked.** A clue that isn't needed, or that gives a dragon away by itself, is rejected.
- **It loads fonts from Google**, and has inline styles and scripts. The game may do neither (AGENTS.md, "Code principles").

## Credits

Dragon, griffin, ghost, fog, fire and portal silhouettes by Lorc and Delapouite, [game-icons.net](https://game-icons.net), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), recoloured. The wyvern and griffin are also carved into the frame's shields (`src/carve/wyvern.png`, `griffin.png`).
