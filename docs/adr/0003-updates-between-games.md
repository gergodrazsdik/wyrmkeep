# 0003: A new version takes over between games

- Status: accepted (the brief: "as in Sixes")
- Date: 2026-12-28
- Tracker: T-0021

## Context

The service worker stores the whole game on the device, so it plays without a connection. A new version downloads in the background. The page must not change under a player in the middle of a puzzle, but an installed game on a phone can stay open for days, so waiting for the next launch is too long. [Sixes' ADR 0003](https://github.com/gergodrazsdik/sixes/blob/main/docs/adr/0003-updates-between-games.md) settled this after living with it.

## Decision

- **Look when the game comes back.** Each time the page becomes visible, it asks the browser to check for a new version. Offline, nothing happens.
- **Take over between games.** A waiting version takes over, and the page reloads into it, on the way to Home, Settings, How to play or Best times, and when the game goes to the background or comes back on one of them. It never does on the play screen or in New game.
- **Update now.** While a version waits, Settings says so and offers a button.
- **How:** the page posts `take-over` to the waiting worker, which calls `skipWaiting()`, and reloads once the new worker controls it. A game open in another tab stays as it is until its own next move to one of those screens.

## Consequences

- Updates arrive within one visit.
- A move to Home reloads the page once when an update waits. From the cache this takes a fraction of a second.
- Everything is stored after the first visit, the sounds too, about 1.5 MB. It waits until the first screen has loaded.
