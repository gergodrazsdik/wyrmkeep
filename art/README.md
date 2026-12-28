# The art

The programs that draw the game's pictures. Their output is committed, so building the site doesn't need them. Each program lists its libraries at its top, with exact versions, and [uv](https://docs.astral.sh/uv/) fetches them.

| Program | Recipe | Output |
| --- | --- | --- |
| `silhouettes.py` | `just silhouettes` | `src/assets/silhouettes.ts`: the dragon and the twists' signs, as SVG paths |
| `carving/frame.py` | `just carving` | `src/assets/carving/`: the oak frame, its moving heads and wings, the ivy leaves, and `frame.json`, which says where they go |
| `carving/gothic.py` | `just carving` | `src/assets/carving/`: the tombstone (`stone.webp`) and the wraith |
| `marks.py` | `just marks` | `src/assets/marks/`: the carved cross and dot, and the parchment |
| `icons.ts` | `just icons` | `public/icons/`: the app icons. `public/og-image.jpg`: the link preview, a picture of the running game |
| `sounds.py` | `just sounds` | `src/assets/sounds/`: the effects, the wind, the hum's four harmonies and the far calls. Needs ffmpeg. The music has no files: `src/audio/lute.ts` plays the notes in `src/audio/tunes.ts` |
| `fire.py` | `just fire` | `src/assets/sounds/fire.mp3`: the crackling fire. Needs ffmpeg. The one sound that is recorded: "Fire in the stove 2" by mcmikai, [Freesound 533428](https://freesound.org/s/533428/), in the public domain (CC0) |
| `night.ts` | `just night` | `src/assets/night/`: the stars, the moon, the hills, the keep, the pines and the fog behind every page |

`carving/relief.py` is the shared carving tool: a height map with tubes, plates, leaves and towers, lit from the upper left. `carving/emblems.py` puts the silhouettes on the frame's shields.

The programs always give the same files, so a change in the output means that a program changed. They came from the prototype (`docs/prototype/src/carve/`).
