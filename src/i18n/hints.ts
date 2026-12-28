// SPDX-License-Identifier: GPL-3.0-or-later
// Hint sentences: a solving step from the engine, told in a language. The words are the catalogues'
// templates; this fills them from the step's data, so the engine stays language-free.
//
// A template can use, besides {ruled}, {flaw} and the like:
// - a group's name: {group} (Hungarian: with its article), and {groupIn}, which says where its
//   squares are ("in row 3", "around the runestone on B4");
// - a square: {at}, and {theAt} with the article that Hungarian puts before it;
// - any of these with a capital, for the start of a sentence: {Group}, {GroupIn}, {TheAt}.

import type { Chamber, Flaw, Group, Line, Step } from "../engine";
import type { Colour } from "../game/colours";
import { catalogues, fill, type Language } from "./messages";

/** What a hint is about: a step, and what it takes to name its squares and chambers. */
export interface Told {
  step: Step;
  /** Squares along a side. */
  size: number;
  /** Each chamber's colour. */
  colours: readonly Colour[];
  /** The haunted chamber, if the board already gives it away. */
  haunted?: number | undefined;
}

/** What it takes to name a group. */
type Named =
  { kind: "chamber"; id: number } | { kind: Line["kind"]; id: number } | { kind: "rune" | "lantern"; from: number };

/** More squares than this are counted, not listed. */
const LISTED = 6;

/** The article before a word, a letter or a number, by how it is said. */
const ARTICLE: Record<Language, (word: string) => string> = {
  en: () => "",
  // az before a vowel sound: A, E, I and F (eff) as letters; 1 (első) and 5 (ötödik) as numbers.
  hu: (word) => (/^(?:[aáeéiíoóöőuúüű]|[f15](?![a-z]))/i.test(word) ? "az " : "a "),
};

const letter = (column: number): string => String.fromCharCode(65 + column);

/** A square's name: its column's letter and its row's number. */
export const squareName = (cell: number, size: number): string =>
  `${letter(cell % size)}${Math.floor(cell / size) + 1}`;

/** The step in one or more sentences. */
export function describeStep({ step, size, colours, haunted }: Told, language: Language): string {
  const m = catalogues[language];
  const the = (word: string): string => ARTICLE[language](word) + word;
  const capital = (text: string): string => text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
  const list = (items: readonly string[]): string =>
    items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${m["hint.and"]} ${items.at(-1) ?? ""}`;
  const square = (cell: number): string => squareName(cell, size);
  const squares = (cells: readonly number[]): string => list(cells.map(square));
  const colourOf = (chamber: { id: number }): string => m[`colour.${colours[chamber.id] ?? "pearl"}`];

  type Values = Record<string, string>;
  /** Each value also with a capital, as {Name}. */
  const say = (template: string, values: Values): string =>
    fill(template, {
      ...values,
      ...Object.fromEntries(Object.entries(values).map(([name, text]) => [capital(name), capital(text)])),
    });
  const squareValues = (name: string, cell: number): Values => ({
    [name]: square(cell),
    [`the${capital(name)}`]: the(square(cell)),
  });

  const groupValues = (name: string, group: Named): Values => {
    const values: Values = {};
    if (group.kind === "chamber") {
      values.colour = colourOf(group);
      values.theColour = the(values.colour);
    } else if ("from" in group) {
      Object.assign(values, squareValues("cell", group.from));
    } else {
      values.n = group.kind === "row" ? String(group.id + 1) : letter(group.id);
      values.theN = the(values.n);
    }
    return {
      [name]: fill(m[`group.${group.kind}`], values),
      [`${name}In`]: fill(m[`group.${group.kind}In`], values),
    };
  };
  /** `stop` follows each word in theList: Hungarian writes 2nd as "2.". */
  const listValues = (words: readonly string[], stop = ""): Values => ({
    list: list(words),
    theList: list(words.map((word) => the(word) + stop)),
  });
  const chambersValues = (chambers: readonly Chamber[]): Values => {
    const values = listValues(chambers.map(colourOf));
    return { chambers: fill(m["group.chambers"], values), chambersOf: fill(m["group.chambersOf"], values) };
  };
  const linesValues = (lines: readonly Line[]): Values => {
    const rows = lines[0]?.kind === "row";
    const values = listValues(
      lines.map(({ id }) => (rows ? String(id + 1) : letter(id))),
      rows ? "." : "",
    );
    return {
      lines: fill(m[rows ? "group.rows" : "group.columns"], values),
      linesIn: fill(m[rows ? "group.rowsIn" : "group.columnsIn"], values),
    };
  };

  const flawed = (flaw: Flaw): string => {
    switch (flaw.why) {
      case "empty":
      case "over":
      case "under":
        return say(m[`flaw.${flaw.why}`], groupValues("group", flaw.group));
      case "haunted":
        return say(m["flaw.haunted"], {
          ...groupValues("group", flaw.groups[0]),
          ...groupValues("group2", flaw.groups[1]),
        });
      case "portal":
        return say(m["flaw.portal"], squareValues("cell", flaw.cell));
    }
  };
  const twinToo = (twin: number | undefined): string =>
    twin === undefined ? "" : say(m["hint.twinToo"], squareValues("twin", twin));

  const { out } = step;
  const ruled =
    out.length > LISTED
      ? fill(m["hint.outMany"], { count: out.length })
      : fill(m[out.length === 1 ? "hint.outOne" : "hint.outSome"], { cells: squares(out) });
  const target = step.place[0] ?? out[0] ?? 0;
  const common: Values = { ruled, cells: squares(out), ...squareValues("at", target) };

  const main = (): string => {
    switch (step.technique) {
      case "rune":
        return say(m[step.rune.count === 0 ? "hint.runeZero" : "hint.runeFull"], {
          ...common,
          ...groupValues("group", step.rune),
        });
      case "lantern":
        return say(m["hint.lantern"], {
          ...common,
          ...groupValues("group", step.lantern),
          ...groupValues("line", step.line),
        });
      case "twin":
      case "sealed":
        return say(m[`hint.${step.technique}`], { ...common, ...squareValues("first", step.cells[0] ?? 0) });
      case "last":
        return say(m["hint.last"], { ...common, ...groupValues("group", step.group) });
      case "cross":
        return say(m["hint.cross"], {
          ...common,
          ...groupValues("group", step.chamber),
          ...groupValues("row", step.row),
          ...groupValues("column", step.column),
        });
      case "hall":
      case "line":
        return say(m[`hint.${step.technique}`], {
          ...common,
          ...groupValues("group", step.group),
          ...groupValues("unit", step.unit),
        });
      case "shadow":
        return say(m[out.length === 1 ? "hint.shadowOne" : "hint.shadowSome"], {
          ...common,
          ...squareValues("first", target),
          twinToo: twinToo(step.twin),
          flaw: flawed(step.flaw),
        });
      case "pair":
      case "triple":
      case "quad": {
        const key = step.owners === "lines" ? "shareLines" : step.spare ? "shareChambersSpare" : "shareChambers";
        return say(m[`hint.${key}`], { ...common, ...chambersValues(step.chambers), ...linesValues(step.lines) });
      }
      case "runeSet":
        return say(m[step.place.length ? "hint.runeSetPlace" : "hint.runeSetOut"], {
          ...common,
          ...groupValues("group", step.rune),
          ways: fill(m[step.ways === 1 ? "hint.waysOne" : "hint.waysMany"], { count: step.ways }),
        });
      case "chain1":
      case "chain2":
        return say(m["hint.chain"], {
          ...common,
          ...squareValues("first", target),
          twinToo: twinToo(step.twin),
          links: step.links
            .map((link) =>
              say(m["hint.link"], { ...groupValues("group", link.group), ...squareValues("cell", link.cell) }),
            )
            .join(" "),
          flaw: flawed(step.flaw),
        });
    }
  };

  const sentences = [main()];
  if (haunted !== undefined) {
    sentences.unshift(say(m["hint.haunted"], groupValues("chamber", { kind: "chamber", id: haunted })));
  }
  const foggy = foggyChambers(step);
  const [only] = foggy;
  if (only) {
    sentences.push(
      foggy.length === 1
        ? say(m["hint.foggyOne"], groupValues("chamber", only))
        : say(m["hint.foggySome"], chambersValues(foggy)),
    );
  }
  return sentences.join(" ");
}

/** The chambers a step reasons with that may reach into the fog, each once. */
function foggyChambers(step: Step): Chamber[] {
  const groups: Group[] = [];
  if ("group" in step) groups.push(step.group);
  if ("chamber" in step) groups.push(step.chamber);
  if ("chambers" in step) groups.push(...step.chambers);
  if ("flaw" in step) {
    if ("group" in step.flaw) groups.push(step.flaw.group);
    if ("groups" in step.flaw) groups.push(...step.flaw.groups);
  }
  if ("links" in step) groups.push(...step.links.map(({ group }) => group));
  const foggy = groups.filter((group): group is Chamber => group.kind === "chamber" && group.foggy);
  return [...new Map(foggy.map((chamber) => [chamber.id, chamber])).values()];
}
