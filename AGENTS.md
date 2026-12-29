# Agent instructions: Wyrmkeep

These instructions are for coding agents (Claude Code and others) working in this repository.

## What Wyrmkeep is

A generated, no-guess dragon placement puzzle that runs entirely in the browser: Svelte 5 and TypeScript, built with Vite, served as static files by an Azure Static Web App on the Free plan at `wyrmkeep.gergodrazsdik.com`. No backend and no accounts; the game in progress, the scores and the settings live in localStorage. The repository is public, GPL-3.0-or-later, has one maintainer and takes no outside contributions.

It is built the way [Sixes](https://github.com/gergodrazsdik/sixes) is, and much of the tooling and structure is copied from there. When something here isn't built yet, look at how Sixes does it first.

Where the truth lives:

- [docs/BRIEF.md](docs/BRIEF.md): scope, rules, architecture, decisions, milestones, quality bars. Read the relevant sections before any non-trivial work.
- [docs/adr/](docs/adr/README.md): decisions made after the brief. Where an ADR and the brief differ, the ADR is current.
- [docs/design.md](docs/design.md): the look: rules and tokens.
- [docs/prototype/](docs/prototype/README.md): the playable prototype, the reference for rules, effects and look.
- [docs/TRACKER.md](docs/TRACKER.md): what's open and next.

**Milestones 1 to 4 are built: the pipeline, the engine, the play screen and the game shell. Milestone 5, polish and 1.0, is in progress, and the effects wait for measurements on a phone.** The brief and this file describe the finished game; the tracker says what exists.

## Layout

```text
AGENTS.md CLAUDE.md README.md LICENSE
src/               the app: main.ts, engine/ (the pure puzzle engine), worker/ (the engine's Web Worker and its client), game/, storage/, sw/ (the service worker), effects/ (canvas), audio/, ui/ (Svelte), styles/ (tokens, fonts, base), i18n/ (catalogues)
tests/             e2e/ (Playwright), and a folder per module (Vitest)
public/            copied into the build as is: staticwebapp.config.json, icons, robots.txt
art/               the programs that make the pictures and sounds; their output is committed (art/README.md)
infra/bootstrap/   OpenTofu root the maintainer runs locally: state, identities, GitHub environments
infra/app/         OpenTofu root CI plans and applies: the Static Web App and its custom domain
index.html         Vite's entry page
justfile           the recipes (see Commands)
lefthook.yml       git hooks: the lint checks on staged files, the commit message
.claude/           settings.json: the Claude Code sandbox and deny rules
.github/           workflows/, actions/setup-infra-tools, rulesets/main.json, dependabot.yml
scripts/           helpers the recipes, hooks and workflows call
docs/              the brief, the design, the ADRs, the tracker, the prototype
```

The lint and tool configs sit at the root. The linters skip the prototype's code. Keep this tree current when you add top-level folders.

## Working agreement

- Work on branches (`feat/…`, `fix/…`, `docs/…`, `ci/…`, `infra/…`). **Never commit to `main`.**
- Push your branch and open a pull request. Pull requests are squash-merged, so **the pull request's title becomes the commit**: write it as a Conventional Commit (`feat: …`, `fix: …`, `docs: …`, `ci: …`, `build: …`, `test: …`, `chore: …`). The description says what changed, the tracker IDs, how it was tested, and has screenshots for UI changes.
- **Never merge.** The maintainer squash-merges on GitHub once the checks pass.
- Commits on a branch are signed (the machine's default) and small. Never disable signing and never pass `--no-verify`.
- One tracker task per pull request. Propose before starting anything larger.
- Ask before any GitHub write other than pushing your branch, creating or editing your own pull requests, and re-running failed jobs of their checks (comments, reviews, closing, labels, settings, force pushes outside your own branch).
- **Maintainer only, never agents:** `tofu apply`, the bootstrap's apply and migrate, `az login`, any Azure write, repository settings, rulesets and secrets. `tofu plan` only when the maintainer asks.

## The repository is public

- No secrets in it: no tokens, deployment tokens, client secrets, state files or plan files.
- Deployment values (subscription, tenant and object IDs, state storage names) are GitHub secrets and variables, never committed. The public address may appear in docs and config.
- Never post a full plan in a pull request, issue or comment: resource addresses and change counts only.
- No personal data beyond the maintainer's name in the licence notices.

## DNS

The `gergodrazsdik.com` zone belongs to another repository, dg-dns. Nothing here creates or changes DNS records, with OpenTofu, `az` or the portal. When the custom domain needs its record, ask the `@dns` peer session (the Claude Code session named `dns`, started with `just claude` in `~/projects/dg-dns`) to add it, and say exactly what it needs. If no `dns` session answers, give the maintainer the same request to pass on.

## Code principles

- **The engine is pure.** `src/engine/` imports nothing from outside itself: no Svelte, no DOM, no `Math.random`, no clock. Randomness comes from the seeded generator passed in, so the same level and seed always give the same puzzle. Share links depend on it. ESLint enforces it.
- **The engine runs in a Web Worker**, in short slices, with coarse calls: once per puzzle or hint, never per square.
- **The port matches the prototype.** `tests/engine/parity.test.ts` compares the engine's steps with the prototype's. Change how the engine reasons only on purpose, after the port is complete.
- **The generator has a version.** A change that makes a level and seed produce a different puzzle raises it, on purpose, together with the recorded seed list.
- **Every puzzle is fair:** exactly one solution, found by logic alone, with no clue that isn't needed.
- **Effects and sound are told what happened** and decide themselves what to draw or play. The board works, and is tested, without them.
- **TypeScript is strict.** No `any`, no non-null assertions to quiet the compiler.
- **Few dependencies.** Svelte is the only runtime dependency planned. A new one needs a line in the pull request saying why the platform doesn't do it.
- **Every piece of UI text is a message key**, in both catalogues (`en`, `hu`). Hint sentences are templates filled from step data, so the engine stays language-free.
- **Nothing leaves the device and nothing third-party loads.** No analytics, no remote fonts, no CDN scripts. The Content Security Policy allows the site's own origin only: no inline scripts or styles, no `data:` URLs. A static `style="…"` attribute in Svelte markup is refused under it; a dynamic one and the `style:` directive work, because Svelte sets those through the DOM. The smoke test fails on any CSP violation.
- **Storage can fail.** Every localStorage read and write is wrapped and versioned, and a bad value falls back to defaults.
- **Accessibility is a requirement:** WCAG 2.2 AA. The whole game is playable from the keyboard with a visible focus ring; every square has a spoken label; text contrast is at least 4.5:1; colour is never the only signal; touch targets are at least 44 px; effects respect reduced motion and the setting that turns them off; no information is in sound alone.
- **Original names and art.** The mood is old magic, but nothing is taken from existing books, films or games. Art and sound from others needs a licence that allows it, a credit, and the maintainer's yes.

## Infrastructure

Two OpenTofu roots, as in Sixes. [ADR 0001](docs/adr/0001-hosting-and-deploys.md) has why.

- `infra/bootstrap`: run locally by the maintainer. Encrypted remote state, the resource group, the plan, apply and deploy identities (GitHub OIDC, no client secrets), and the GitHub environments, secrets and variables.
- `infra/app`: the Static Web App (through azapi) and its custom domain. CI plans it on pull requests with a read-only identity and applies it on `main` after the maintainer's approval; `drift` plans it weekly.
- Static checks on every pull request: `tofu fmt` and `validate`, TFLint, Checkov. A Checkov exception is an inline `#checkov:skip=<check>:<reason>` in the resource.
- Tool versions are pinned, with a 7-day wait before taking a new release: actions to full SHAs (`pinact`), tools in the `setup-infra-tools` action, providers in `.terraform.lock.hcl`.

## Testing

- Vitest for everything that runs without a browser, Playwright for the smoke tests on the production build with the site's real headers.
- Add or update tests with every behaviour change.
- After any UI change, take screenshots at the design's viewports ([docs/design.md](docs/design.md#viewports)) and look at them before calling the change done.

## Commands

Use `just`; `just --list` describes every recipe.

| Recipe | What it does |
| --- | --- |
| `just doctor` | Checks that the tools are installed and prints install hints |
| `just hooks` | Installs the git hooks (`lefthook.yml`) |
| `just lint` | Every check CI runs: `lint-repo` (docs, workflows, scripts, secrets), `lint-app` (ESLint, Prettier, svelte-check) and `lint-infra` (OpenTofu, TFLint, Checkov) |
| `just dev`, `just build` | The dev server; the site into `dist/` |
| `just test`, `just e2e` | Unit tests; browser smoke tests against the production build |
| `just record-seeds` | Records the seed list again, only together with a raised generator version |
| `just screens` | Screenshots at the design's viewports into `artifacts/screens/` |
| `just format` | Formats the app's code and config (Prettier) |
| `just silhouettes` | Draws the silhouettes again (`src/assets/silhouettes.ts`), after a change to `art/silhouettes.py`; needs [uv](https://docs.astral.sh/uv/) |
| `just carving` | Carves the frame, the tombstone and the wraith again (`src/assets/carving/`), after a change in `art/carving/` |
| `just marks` | Carves the cross and the dot, and makes the parchment again (`src/assets/marks/`), after a change to `art/marks.py` |
| `just icons` | Draws the app icons and the link preview again (`public/`), after a change to `art/icons.ts` or to how the game looks |
| `just sounds` | Makes the sounds again (`src/assets/sounds/`), after a change to `art/sounds.py`; needs ffmpeg |
| `just fire` | Cuts the crackling fire out of its recording again, after a change to `art/fire.py`; needs ffmpeg |
| `just night` | Paints the night behind the pages again (`src/assets/night/`), after a change to `art/night.ts` or `art/night/` |
| `just prototype` | Rebuilds the prototype's page from its sources |
| `just claude` | Starts Claude Code as the session `wyrmkeep` |

The maintainer's recipes, never run by agents: `bootstrap-first-run`, `bootstrap-plan`, `bootstrap-apply`, `bootstrap-migrate` and `github-settings`. `just github-settings-check` only reads, and agents may run it.

A missing linter is skipped locally with a message (`scripts/with-tool.sh`); CI sets `WYRMKEEP_REQUIRE_TOOLS=1`, which makes it a failure. Linter versions in CI are in `.github/workflows/lint.yml`.

Run `just lint` before every commit.

## Work tracker

[docs/TRACKER.md](docs/TRACKER.md) is the single tracker. Rules:

- IDs are never reused: `T-NNNN` tasks, `F-NNNN` findings, `Q-NNNN` questions, `MT-NNNN` maintenance. Take the next one from "Next free IDs" at the top, and update it.
- Update the tracker in the same pull request as the work it tracks: tick the item with the date and the link.
- Keep items short. The details belong in the pull request description.
- Finished items stay in place, ticked. Dropped items (`[-]`) keep a one-line reason.
- Plan from **Now**, in order. Ask the maintainer about `[!]` items and open questions before building on a guess.
- New findings and questions go into the tracker right away, not only into chat.

## Local overrides

`local.just`, `lefthook-local.yml`, `CLAUDE.local.md`, `.claude/settings.local.json`, `.env.local` and `*.auto.tfvars` are personal and gitignored. Never commit them, and never put machine-specific paths or secret-manager commands into committed files.

## Writing style

Precise, concise, plain English. No marketing language. Docs say what something does and when to use it.
