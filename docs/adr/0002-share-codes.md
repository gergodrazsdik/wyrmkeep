# 0002: A puzzle's address holds one short code

- Status: accepted (the brief: "as in Sixes")
- Date: 2026-12-28
- Tracker: T-0016

## Context

A share link names one puzzle: its level, its seed and the generator's version. [Sixes' ADR 0002](https://github.com/gergodrazsdik/sixes/blob/main/docs/adr/0002-share-codes.md) weighed the ways to write that and settled on one code.

## Decision

The address is `/play?p=<code>`, as in Sixes, for example `/play?p=17bdb`.

- **The alphabet** is Crockford's base 32: the digits and the lowercase letters without `i`, `l`, `o` and `u`. Reading also takes capitals, and `i`, `l` and `o` as the digits they look like.
- **The first character is the generator's version**, 1 to 31.
- **The rest is one number:** seed × 5 + the level's place (Novice 0, Apprentice 1, Adept 2, Sorcerer 3, Archmage 4). A code has 2 to 8 characters.
- The twists aren't in it: they follow from the level and the seed.
- **A code from another version** can't be made here, and the page says so, unless it is the saved game's: that one goes on.
- **A code that isn't one** asks for nothing, as an address without a code does.
- `/play?level=adept` asks for any new puzzle of that level.

A version of 32 or more would need a new format, starting with `0`, which no code does today.

## Consequences

`src/game/link.ts` writes and reads the codes. Its tests hold three of them, because links that were shared must go on working.
