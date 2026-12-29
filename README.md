# Wyrmkeep

Wyrmkeep is a no-guess logic puzzle that runs entirely in the browser. Place one dragon in every row, column and coloured chamber, with no two dragons touching. Each puzzle has exactly one solution and can be solved by logic alone, at five levels from Novice to Archmage. The castle adds twists, such as lanterns, portals and creeping fog.

It lives at <https://wyrmkeep.gergodrazsdik.com>. **Status: version 1.0.** Five levels, eight twists, Check, hints that explain the next step, best times and a day streak, music and night sounds, in English and Hungarian. It works on phones, tablets and desktops, from the keyboard and with a screen reader, plays offline after the first visit, and installs as an app that updates itself between games. Share links open the same puzzle on another device.

The prototype it grew from is in [docs/prototype/](docs/prototype/README.md): open its `index.html` in a browser.

To work on it: Node 26 (`.nvmrc`) and pnpm (`packageManager` in `package.json`), then `pnpm install` and `just dev`. `just --list` shows the other recipes.

- [docs/BRIEF.md](docs/BRIEF.md): what is being built, and the milestones
- [docs/design.md](docs/design.md): the look
- [docs/TRACKER.md](docs/TRACKER.md): what's open and next
- [AGENTS.md](AGENTS.md): instructions for coding agents

Wyrmkeep is built the way its older sibling [Sixes](https://github.com/gergodrazsdik/sixes) is, and takes its tooling and structure from there.

## Contributing

This is a personal project. Issues are welcome; pull requests from outside are not taken, and the repository limits them to collaborators.

## Licence

Copyright © 2026 Gergő Drazsdik.

Wyrmkeep is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It is distributed in the hope that it will be useful, but without any warranty. See [LICENSE](LICENSE).

The prototype uses silhouettes by Lorc and Delapouite from [game-icons.net](https://game-icons.net), under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), recoloured and carved into the frame. The game itself uses its own drawings.

The Grenze Gotisch (Copyright 2020 The Grenze Gotisch Project Authors) and Alegreya Sans (Copyright 2013 The Alegreya Sans Project Authors) typefaces are under the SIL Open Font License 1.1 and come from [Fontsource](https://fontsource.org).
