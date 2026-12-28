// SPDX-License-Identifier: GPL-3.0-or-later
// The addresses: / is Home, /play the game and /scores the best times. The Static Web App rewrites unknown paths to
// index.html, so every address loads the app. New game, Settings and How to play have no address of their own: they
// are sheets over the current one, kept in the history entry's state, so the back button leaves them.

export type View = "home" | "play" | "scores";
export type Sheet = "new" | "settings" | "help";

interface NavState {
  sheet?: Sheet;
  /** How many entries this visit to the site pushed before this one. */
  depth?: number;
}

export interface Route {
  readonly view: View;
  readonly params: URLSearchParams;
  readonly sheet: Sheet | undefined;
  /** Counts the navigations, to tell one visit to a view from the next. */
  readonly visit: number;
}

const VIEWS: Readonly<Record<string, View>> = { "/": "home", "/play": "play", "/scores": "scores" };

function stateNow(): NavState {
  const state: unknown = history.state;
  return typeof state === "object" && state !== null ? state : {};
}

const routeNow = (visit: number): Route => ({
  view: VIEWS[location.pathname] ?? "home",
  params: new URLSearchParams(location.search),
  sheet: stateNow().sheet,
  visit,
});

class Router {
  route = $state.raw<Route>(routeNow(0));

  constructor() {
    addEventListener("popstate", () => {
      this.#arrive();
    });
  }

  /** Goes to an address of this site, as a new history entry or in place of the current one. */
  go(href: string, { replace = false, sheet }: { replace?: boolean; sheet?: Sheet } = {}): void {
    const depth = stateNow().depth ?? 0;
    const state: NavState = { depth: replace ? depth : depth + 1, ...(sheet && { sheet }) };
    if (replace) history.replaceState(state, "", href);
    else history.pushState(state, "", href);
    this.#arrive();
    scrollTo(0, 0);
  }

  /** Opens a sheet over the current address. */
  open(sheet: Sheet): void {
    this.go(location.pathname + location.search, { sheet });
  }

  /** Changes the address and nothing else: the game does this once it knows the puzzle. */
  amend(href: string): void {
    history.replaceState(history.state, "", href);
  }

  /** The previous entry if the site pushed it, else Home: back never leaves the site. */
  back(): void {
    if ((stateNow().depth ?? 0) > 0) history.back();
    else this.go("/", { replace: true });
  }

  #arrive(): void {
    this.route = routeNow(this.route.visit + 1);
  }
}

export const router = new Router();

/** A click on a link to one of the site's addresses goes there without loading the page again. */
export function followLink(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest("a") : null;
  if (!link || link.target || link.origin !== location.origin || !Object.hasOwn(VIEWS, link.pathname)) return;
  event.preventDefault();
  router.go(link.pathname + link.search);
}
