# Wyrmkeep work tracker

What's open and next. Agents keep it current; humans skim it. Rules are in [AGENTS.md](../AGENTS.md#work-tracker), the milestones in [BRIEF.md](BRIEF.md#milestones).

Legend: [ ] todo · [~] in progress · [x] done · [-] dropped · [!] blocked/needs a decision

Next free IDs: T-0032, F-0011, Q-0002, MT-0002.

## Now

<!-- the next 3–5 items, in order; agents pick work from here -->

Nothing planned. Version 1.0 is released.

## Maintainer steps

Things only the maintainer does, in this order. Agents prepare them and say when one is due.

- [x] Merge the pull requests of T-0001, T-0002 and T-0003. Done 2026-12-28
- [x] Apply the repository settings and the ruleset: `just github-settings`, then `just github-settings-check`. Done 2026-12-28
- [x] Run the bootstrap ([infra/bootstrap/README.md](../infra/bootstrap/README.md#running-it)): `just bootstrap-first-run`, `just bootstrap-apply`, `just bootstrap-migrate`. Done 2026-12-28
- [x] Run `infra-apply` by hand and approve it in `infra-prod`. Then run `app` by hand on `main`, which deploys the placeholder page. Done 2026-12-28
- [x] Custom domain: ask the `@dns` session for the `wyrmkeep` record. Once it is live, set the repository variable `CUSTOM_DOMAIN` to `true` and run `infra-apply` again ([infra/app/README.md](../infra/app/README.md#the-custom-domain)). Done 2026-12-28

## Tasks

### Milestone 1: pipeline

Done when a pull request gets a preview address and `main` deploys a placeholder page.

- [x] T-0001 Repository tooling, project docs, and the prototype as reference. Done 2026-12-28, [#1](https://github.com/gergodrazsdik/wyrmkeep/pull/1)
- [x] T-0002 App scaffold: Svelte, TypeScript, tests, a placeholder page, the `app` workflow with the production deploy. Done 2026-12-28, [#2](https://github.com/gergodrazsdik/wyrmkeep/pull/2)
- [x] T-0003 Infrastructure: the two OpenTofu roots, their workflows, pull request previews. Done 2026-12-28, [#3](https://github.com/gergodrazsdik/wyrmkeep/pull/3)
- [x] T-0004 Check the first deploy and the first preview, and the site's headers on Azure. Done 2026-12-28: the site and its headers are right on both addresses, and previews come up with a pull request and go when it closes
- [x] F-0001 `infra-plan` could skip a needed plan: a failing `git diff` read as "nothing changed", and a file moved out of `infra/app/` went unnoticed. Fixed 2026-12-28, [#7](https://github.com/gergodrazsdik/wyrmkeep/pull/7)

### Milestone 2: engine

Done when the port gives the prototype's puzzles for the same seeds and every level passes its tests.

- [x] T-0005 Port the rules, twists, techniques, solver and grader to TypeScript modules in `src/engine/`, with a parity test against the prototype. Done 2026-12-28, [#6](https://github.com/gergodrazsdik/wyrmkeep/pull/6)
- [x] T-0006 Port the generator and the room shapes; the generator version; the recorded seed list. Done 2026-12-28, [#8](https://github.com/gergodrazsdik/wyrmkeep/pull/8)
- [x] T-0007 Engine tests: a position per technique, batches per level, twist and pair of twists, hint-only playthroughs. Done 2026-12-28, [#9](https://github.com/gergodrazsdik/wyrmkeep/pull/9)
- [x] T-0008 `src/worker/`: the protocol, slices, making the next puzzle ahead. Done 2026-12-28, [#10](https://github.com/gergodrazsdik/wyrmkeep/pull/10)

### Milestone 3: play screen

Done when nothing the prototype does is missing and the board has its sounds.

- [x] T-0009 The art as files, with its programs in `art/`, and the frame's shields carved with the new silhouettes. Done 2026-12-28, [#12](https://github.com/gergodrazsdik/wyrmkeep/pull/12)
- [x] T-0010 Our own silhouettes: draw the dragon first and get it approved. Done 2026-12-28, [#11](https://github.com/gergodrazsdik/wyrmkeep/pull/11)
- [x] T-0011 The board, the frame and a still header on screen, played by touch, mouse and keyboard. Done 2026-12-28, [#14](https://github.com/gergodrazsdik/wyrmkeep/pull/14)
- [x] T-0014 `src/game/` and the hint sentences: moves, strokes, undo, check and hints, without a screen. Split from T-0011. Done 2026-12-28, [#13](https://github.com/gergodrazsdik/wyrmkeep/pull/13)
- [x] F-0002 The browser tests counted 49 squares on a random first puzzle, but one with the knight's jump has 64. It failed the build of #14 on `main`. Fixed 2026-12-28 with a fixed seed, [#15](https://github.com/gergodrazsdik/wyrmkeep/pull/15)
- [x] T-0012 `src/effects/`: the living board: fire, smoke, fog, portals, light, the wraith and moving dragons. [#16](https://github.com/gergodrazsdik/wyrmkeep/pull/16). Done 2026-12-29: smooth on the maintainer's phone
- [x] T-0015 `src/effects/`: above the board: the painted sky, castle and 3D dragon, the ivy and the moving carvings. [#17](https://github.com/gergodrazsdik/wyrmkeep/pull/17). Done 2026-12-29: smooth on the maintainer's phone
- [x] T-0013 `src/audio/`: ambient sound and sound effects, each with a volume. Done 2026-12-28, [#18](https://github.com/gergodrazsdik/wyrmkeep/pull/18). The maintainer's notes on the samples are T-0020
- [x] T-0020 The second round of sounds, after the maintainer's notes: new effects, clashes and roars of several lengths, a hum that changes its harmony, the fire apart from the wind, and old tunes on a lute. [#23](https://github.com/gergodrazsdik/wyrmkeep/pull/23), then new crackles and landing in [#26](https://github.com/gergodrazsdik/wyrmkeep/pull/26). Done 2026-12-29: all approved but the landing, whose roar gets longer in T-0028. The fire became a recording in T-0025

### Milestone 4: game shell

Done when a solved puzzle shows in best times after a reload.

- [x] T-0016 `src/storage/`, saving, scoring and share codes ([ADR 0002](adr/0002-share-codes.md)), without a screen. Done 2026-12-28, [#19](https://github.com/gergodrazsdik/wyrmkeep/pull/19)
- [x] T-0017 The addresses, Home, new game, settings and pause, with the game saved and resumed. Done 2026-12-29, merged with [#23](https://github.com/gergodrazsdik/wyrmkeep/pull/23)
- [x] T-0018 Solved and best times. Done 2026-12-29, merged with [#23](https://github.com/gergodrazsdik/wyrmkeep/pull/23)
- [x] T-0019 How to play, and sharing a puzzle or the game. Done 2026-12-29, merged with [#23](https://github.com/gergodrazsdik/wyrmkeep/pull/23)

### Milestone 5: polish and 1.0

- [x] T-0021 Offline play, installing as an app, and updates between games ([ADR 0003](adr/0003-updates-between-games.md)). Done 2026-12-29, merged with [#26](https://github.com/gergodrazsdik/wyrmkeep/pull/26)
- [x] T-0022 App icons and the link preview. Done 2026-12-29, merged with [#26](https://github.com/gergodrazsdik/wyrmkeep/pull/26)
- [x] T-0023 A keyboard and screen reader pass over every screen, and the Hungarian texts read through once more. [#25](https://github.com/gergodrazsdik/wyrmkeep/pull/25). Done 2026-12-29, after the maintainer tried the game with a screen reader
- [x] T-0025 The fire as a real recording in the public domain, a master volume, and the lute stepping back when a puzzle is solved. Done 2026-12-29, [#27](https://github.com/gergodrazsdik/wyrmkeep/pull/27)
- [x] T-0026 A night behind every page, raised round buttons, mute and volumes on every screen, and the author's link. Done 2026-12-29, [#27](https://github.com/gergodrazsdik/wyrmkeep/pull/27), with T-0025, because both change the volumes
- [x] T-0027 The wait for the first board: a window that lights up in place of the black area, and a puzzle made ahead already on Home. Done 2026-12-29, [#28](https://github.com/gergodrazsdik/wyrmkeep/pull/28)
- [x] F-0003 The sound button made the game's parchments wider than a narrow phone. Fixed 2026-12-29, with a test at 320 px, [#28](https://github.com/gergodrazsdik/wyrmkeep/pull/28)
- [x] T-0028 Findings from playtesting: a smaller cross, a longer roar when a dragon is placed, 30 seconds for a hint, and arrow keys that work from the start. Done 2026-12-29, [#29](https://github.com/gergodrazsdik/wyrmkeep/pull/29)
- [x] F-0004 On a phone, the picture in How to play squeezed the text beside it into a narrow column. Fixed 2026-12-29: it goes under the text, [#30](https://github.com/gergodrazsdik/wyrmkeep/pull/30)
- [x] T-0029 A game's twists show their emblems when it starts: they pop up in smoke, stay a moment, then spin away in more smoke. Done 2026-12-29, [#31](https://github.com/gergodrazsdik/wyrmkeep/pull/31)
- [x] F-0005 The wind drowned the hum, which a phone's speaker hardly plays, and its gusts came too often. Fixed 2026-12-29: quieter wind with fewer gusts, and a hum that also sings in higher octaves, [#32](https://github.com/gergodrazsdik/wyrmkeep/pull/32)
- [x] F-0006 The owl and the far dragons couldn't be heard over the fire. Fixed 2026-12-29: they are louder, come more often and from different directions, the hum steps back for them, and the fire is 10% quieter, [#33](https://github.com/gergodrazsdik/wyrmkeep/pull/33)
- [x] T-0030 Easier twists on the easier levels, with generator version 2. Links from version 1 no longer open; a game that was begun goes on. Done 2026-12-29, [#34](https://github.com/gergodrazsdik/wyrmkeep/pull/34)
- [x] F-0007 The owl came too seldom, and the fire and the music were too loud beside the night. Fixed 2026-12-29: the owl is every other far call, the fire is 20% quieter and the music 25%, [#35](https://github.com/gergodrazsdik/wyrmkeep/pull/35)
- [x] F-0008 Music, night sounds and fire weren't in balance with their sliders at the same place. Fixed 2026-12-29: the fire is 30% quieter and the music 20%, and the three sliders start at the same place, [#36](https://github.com/gergodrazsdik/wyrmkeep/pull/36)
- [x] T-0024 Release 1.0: `package.json`'s version to 1.0.0, search engines allowed in, with robots.txt, sitemap.xml, llms.txt and structured data; README.md and AGENTS.md say so. The maintainer's playtesting is in T-0028 to T-0030 and F-0003 to F-0008. Done 2026-12-29, [#37](https://github.com/gergodrazsdik/wyrmkeep/pull/37)

### After 1.0

- [x] T-0031 The prototype is gone from the repository, with the test that compared the engine with it. The tag `v1.0.0` keeps it. Done 2026-12-29, [#38](https://github.com/gergodrazsdik/wyrmkeep/pull/38)
- [x] F-0009 After a reload the lute began only 15 seconds after the first press. Fixed 2026-12-29: it begins within about 2 seconds, [#39](https://github.com/gergodrazsdik/wyrmkeep/pull/39)
- [x] F-0010 The new game sound played only when a puzzle replaced another one, not for a game begun from Home. Fixed 2026-12-29: every new puzzle has it, also as the first sound after a reload, [#39](https://github.com/gergodrazsdik/wyrmkeep/pull/39)

## Questions

- [x] Q-0001 Where do the sounds come from? Answered 2026-12-29: made by our own programs, like the art, with public domain recordings where those sound better. The fire is one: CC0, from Freesound. The tunes are traditional and in the public domain, played by our own code

## Maintenance

- [ ] MT-0001 TypeScript 7 has no compiler API yet, which svelte-check and typescript-eslint need. Move once they support it; until then Dependabot skips its major version. Checked 2026-12-29: svelte-check 4.8.2 takes TypeScript 7.1, typescript-eslint 8.79 still stops before 6.1
