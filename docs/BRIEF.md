# Wyrmkeep: brief

What is being built and in which order. Agreed with the maintainer on 2026-12-28. A later decision that changes it is an ADR in [adr/](adr/README.md), and the ADR is then current.

## Summary

Wyrmkeep is a generated, no-guess puzzle in the family of the eight queens problem, with dragons for queens, coloured chambers and twists that change the rules. It runs entirely in the browser, as static files on the Azure Static Web Apps Free plan, with no backend and no account. The working prototype, which the tag `v1.0.0` still has in `docs/prototype/`, supplies the engine, the rules and the look; [Sixes](https://github.com/gergodrazsdik/sixes) supplies the structure around them.

## The game

- One dragon in every row, every column and every chamber, and no two dragons touching, not even at a corner.
- Every puzzle has exactly one solution and can be solved by logic alone. It is graded by the hardest technique it needs.
- The player picks only the level. Twists come at random, at most two in a puzzle, and the generator makes sure that they and the chambers work together. The two easiest levels draw only the twists that are easy to see. They are there for variety, not to make a puzzle harder.
- Chambers run from a single square to most of the board. Some are ready-made shapes, such as a crown or a key.

| Level | Board | Hardest reasoning |
| --- | --- | --- |
| Novice | 7×7 | last free square, claimed lines |
| Apprentice | 8×8 | a square that would leave a row, column or chamber empty |
| Adept | 8×8 | two, three or four chambers sharing as many lines |
| Sorcerer | 9×9 | one short "what if" |
| Archmage | 9×9 | a longer "what if", or several short ones |

| Twist | Rule |
| --- | --- |
| Dragonfire | A dragon also guards its diagonals |
| Griffin leap | No dragon stands a chess knight's jump from another |
| Endless corridor | The edges are joined, top to bottom and left to right |
| Enchanted lanterns | At least one dragon stands in a lantern's light |
| Runestones | A stone counts the dragons on the eight squares around it |
| Twin portals | Two portals with the same number both hold a dragon, or neither does |
| Haunted chamber | There is one chamber too many, and one stays empty |
| Creeping fog | Fog hides which chamber a square belongs to |

Novice draws from the lanterns and the runestones; Apprentice adds Dragonfire, the portals and the Griffin leap; the other levels draw from all of them.

A board can be a row larger than its level's when a twist needs the room.

## Architecture

| Module | Holds | Depends on |
| --- | --- | --- |
| `src/engine/` | Rules, twists, techniques, solver, grader, generator, room shapes. Pure functions | nothing |
| `src/worker/` | The engine off the main thread, in short slices, with the next puzzle made ahead | `engine/` |
| `src/game/` | Position, undo, clock, scoring, share codes, saving | `engine/`, `storage/` |
| `src/storage/` | Versioned localStorage documents: game, scores, settings | nothing |
| `src/effects/` | Canvas layers: fire, smoke, fog, portals, wraith, lanterns, 3D dragon | nothing |
| `src/sw/` | The service worker: stores the game on the device ([ADR 0003](adr/0003-updates-between-games.md)) | nothing |
| `src/audio/` | Ambient sound, the lute's music and sound effects, their volumes | nothing |
| `src/ui/` | Svelte screens and the board | all of the above |
| `src/i18n/` | English and Hungarian texts, hint sentences | nothing |
| `art/` | The programs that make the pictures (and sounds), run by hand, their output committed | nothing |

- **Effects and sound sit behind small interfaces.** The board says what happened (a dragon placed, a clash, solved); `effects/` draws it and `audio/` plays it. Either can be turned off.
- **Pictures and sounds are files** with hashed names, so the Content Security Policy allows the site's own origin only. Fonts are self-hosted.
- **Hints are data.** The engine returns steps, and the catalogues turn them into sentences in either language.

## Decisions

- The name is Wyrmkeep.
- English and Hungarian from version 1.0.
- Our own silhouettes replace the ones from game-icons.net. The maintainer approves the new dragon before it replaces the current one.
- Ambient sound and sound effects are part of version 1.0. The maintainer hears samples before they go in.
- Code is copied from Sixes, not shared through a package.
- The score is the solving time plus 30 seconds per hint, with best times per level and a day streak.
- The address is `wyrmkeep.gergodrazsdik.com`.

Not in version 1.0: accounts, a shared leaderboard, a daily puzzle, app stores, analytics, and choosing twists by hand.

## Milestones

1. **Pipeline.** Tooling, workflows, infrastructure, docs, a placeholder page. Done when a pull request gets a preview address and `main` deploys the placeholder.
2. **Engine.** The prototype's engine in strict TypeScript, in a worker, with a recorded seed list. Done when it gives the prototype's puzzles for the same seeds and every level passes its tests.
3. **Play screen.** Board, frame, header, effects, hints, undo and check, then sound. Done when nothing the prototype does is missing and the board has its sounds.
4. **Game shell.** Home, new game, paused, solved, best times, settings, how to play, share links, saving. Done when a solved puzzle shows in best times after a reload.
5. **Polish and 1.0.** Hungarian, keyboard and screen reader pass, offline play, icons, link preview, measurements on a real phone, the custom domain.

## Quality

- **Tests:** a fixed position per technique, seeded batches per level, per twist and per allowed pair of twists, each with exactly one solution by brute force, hint-only playthroughs, storage migrations, browser tests, accessibility scans of every screen.
- **Download:** at most 150 KB for code and fonts and 350 KB for pictures. Sound is at most 500 KB, loaded after the board is playable.
- **Effects:** a steady 60 frames a second on the reference phone, with a lighter setting chosen automatically when a device can't keep up.
- **Accessibility:** WCAG 2.2 AA.

The targets are to be confirmed on a real phone in milestone 3. The prototype's generation times on a cloud machine, with five levels running at once:

| Level | Median | 95th percentile | Slowest seen |
| --- | --- | --- | --- |
| Novice | 6 ms | 90 ms | 151 ms |
| Apprentice | 44 ms | 281 ms | 398 ms |
| Adept | 115 ms | 767 ms | 1.5 s |
| Sorcerer | 276 ms | 1.9 s | 2.5 s |
| Archmage | 271 ms | 1.6 s | 2.0 s |
