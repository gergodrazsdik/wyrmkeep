# The design

How Wyrmkeep looks and why. The [prototype](prototype/README.md) is the reference for anything this file doesn't say.

## The idea

A castle at night. The board is a stained-glass window in a hand-carved oak frame, with a moonlit keep and a dragon above it. What you read sits beside it on parchment. The world is one of old magic, with original names and art: nothing is taken from existing books or films.

It should look made, not drawn: stone, wood, smoke and light with depth, and never cartoonish.

## Rules the look follows

- **The frame** is weathered, carved oak: castle towers, coiled dragons, shields, a stone base, ivy and moss. Some parts move a little. Row and column letters are cut into the wood.
- **The night** is behind every page and stays while the page scrolls: stars, the moon, hills, a keep, pines, and fog that drifts between them.
- **Round buttons are wax seals** in a gold rim, like the seals of the levels and the twists. They go down when pressed.
- **The glass** has bright, clearly different colours with light and dark variation inside each tile. Chambers are told apart by their dark lead walls too, never by colour alone. Ready-made shapes have a gold edge.
- **Marks look carved** into the stone, the crosses and the dots alike, and they stay after the solve.
- **The dragon** has a soft, diffused glow and a blurred shadow.
- **The header** has a real 3D dragon, a detailed castle whose windows rarely go dark, and a soft-edged moon.
- **Twists** are things in the scene: iron lanterns with a cone of light, a gothic tombstone for a runestone, a dark crowned smoke wraith, creeping fog, and portals as a purple and blue swirl with a deep centre.
- **A game's twists introduce themselves:** their emblems, on big wax seals, pop up over the board in smoke, stay a moment, then spin away in more smoke. The first move sends them off.
- **Particles** carry fire, smoke, embers and fog. They respect reduced motion and the setting that turns effects off.

## Screens

- **Home, the game and a pause share the keep.** The window holds the board, or a parchment with a menu in its place. A pause hides the board.
- **New game and Settings are pages of the book:** a title on the night with the way back, and parchment under it. They lie over the screen they were opened from.
- **While the first puzzle is made,** a light wanders behind the dark glass, and the dragon glows in front of it. A new board fades in.
- **Every screen has the sound button.** It opens a small parchment with mute, the master volume and the volume of each kind of sound.
- **A press on a level starts it.** Nothing else needs choosing.

## Tokens

Defined as CSS custom properties in `src/styles/tokens.css`. There is one theme.

| Token | Value | Use |
| --- | --- | --- |
| `--night`, `--deep` | `#2b1640`, `#1b0d2b` | behind the night, and dark areas |
| `--stone`, `--stone-lit` | `#6d5f80`, `#9789aa` | castle stone |
| `--lead` | `#1a0f24` | walls between chambers |
| `--page`, `--page-2` | `#f0dfb6`, `#e3cd99` | parchment |
| `--ink`, `--ink-2` | `#2c1a2e`, `#664c4d` | text on parchment, secondary text |
| `--line` | `#b99f6c` | rules and borders on parchment |
| `--wine` | `#8c1f3f` | the main button, focus on parchment |
| `--glow` | `#ffe9a8` | light: windows, lanterns, titles on the night |
| `--bad` | `#c4142d` | a clash or a mistake |

**Type.** Grenze Gotisch for titles, big buttons and the letters in the frame; Alegreya Sans for everything else. Both are self-hosted, under the SIL Open Font License. Numbers that change use `font-variant-numeric: tabular-nums`.

**Touch targets** are at least 44 px.

## Viewports

Check every screen at 390×844, 844×390 and 1280×800, and tablets at 820×1180 and 960×600. On a phone the board comes first and the parchment follows; from 940 px they stand side by side.
