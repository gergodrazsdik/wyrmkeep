// SPDX-License-Identifier: GPL-3.0-or-later
// The message catalogues: every piece of UI text is a key here, in both languages (AGENTS.md).

export const languages = ["en", "hu"] as const;
export type Language = (typeof languages)[number];

const en = {
  "app.name": "Wyrmkeep",
  "app.title": "Wyrmkeep · a dragon puzzle without guessing",
  "placeholder.tagline": "One dragon in every row, column and chamber.",
  "placeholder.status": "The castle is still being built. Come back soon.",

  "level.novice": "Novice",
  "level.apprentice": "Apprentice",
  "level.adept": "Adept",
  "level.sorcerer": "Sorcerer",
  "level.archmage": "Archmage",

  "twist.fire": "Dragonfire",
  "twist.leap": "Griffin leap",
  "twist.loop": "Endless corridor",
  "twist.lanterns": "Enchanted lanterns",
  "twist.runes": "Runestones",
  "twist.portals": "Twin portals",
  "twist.haunted": "Haunted chamber",
  "twist.fog": "Creeping fog",

  "colour.ruby": "Ruby",
  "colour.amber": "Amber",
  "colour.citrine": "Citrine",
  "colour.emerald": "Emerald",
  "colour.turquoise": "Turquoise",
  "colour.sapphire": "Sapphire",
  "colour.amethyst": "Amethyst",
  "colour.rose": "Rose",
  "colour.pearl": "Pearl",
  "colour.bronze": "Bronze",

  "technique.rune": "Read the runestone",
  "technique.lantern": "Follow the light",
  "technique.twin": "Portal twin",
  "technique.sealed": "Sealed portal",
  "technique.last": "Last free square",
  "technique.cross": "Crossroads",
  "technique.hall": "Great hall",
  "technique.line": "Claimed line",
  "technique.shadow": "Fatal square",
  "technique.pair": "Two for two",
  "technique.triple": "Three for three",
  "technique.quad": "Four for four",
  "technique.runeSet": "Runestone patterns",
  "technique.chain1": "Short prophecy",
  "technique.chain2": "Long prophecy",

  // The parts of a hint. Each group has a name and an "In" form, which says where its squares are.
  // hints.ts lists the placeholders.
  "group.row": "row {n}",
  "group.rowIn": "in row {n}",
  "group.column": "column {n}",
  "group.columnIn": "in column {n}",
  "group.chamber": "the {colour} chamber",
  "group.chamberIn": "in the {colour} chamber",
  "group.rune": "the runestone on {cell}",
  "group.runeIn": "around the runestone on {cell}",
  "group.lantern": "the lantern on {cell}",
  "group.lanternIn": "in the light of the lantern on {cell}",
  "group.rows": "rows {list}",
  "group.rowsIn": "in rows {list}",
  "group.columns": "columns {list}",
  "group.columnsIn": "in columns {list}",
  "group.chambers": "the {list} chambers",
  "group.chambersOf": "the {list} chambers",
  "hint.and": "and",
  "hint.outOne": "{cells} is out.",
  "hint.outSome": "{cells} are out.",
  "hint.outMany": "That rules out {count} squares.",
  "hint.twinToo": " (and so on its portal twin {twin})",
  "flaw.empty": "{group} would have no square left for its dragon",
  "flaw.haunted": "{group} and {group2} would both be empty, and only one chamber is haunted",
  "flaw.over": "{group} would have too many dragons around it",
  "flaw.under": "{group} would have too few dragons around it",
  "flaw.portal": "portal {cell} and its twin would no longer match",
  "hint.runeZero": "{Group} says 0, so no dragon stands around it. {ruled}",
  "hint.runeFull": "{Group} already has all its dragons. {ruled}",
  "hint.lantern": "{Group} shines along {line}, so that line’s dragon stands in its light. {ruled}",
  "hint.twin": "There is a dragon on portal {first}, so its twin {at} holds one too.",
  "hint.sealed": "Portal {first} can’t hold a dragon, so its twin can’t either. {ruled}",
  "hint.last": "{Group} has one square left that can hold its dragon: {at}.",
  "hint.cross":
    "{Group} owns every free square of {row} and of {column}. It holds only one dragon, so that must stand where they cross: {at}.",
  "hint.hall": "Every free square of {group} is in {unit}, so that chamber’s dragon stands in {group}. {ruled}",
  "hint.line": "The free squares {groupIn} all lie in {unit}, so the dragon of {unit} is one of them. {ruled}",
  "hint.shadowOne": "A dragon on {first}{twinToo} is impossible: {flaw}.",
  "hint.shadowSome": "With a dragon on any one of {cells}, {flaw}. {ruled}",
  "hint.shareChambers":
    "{Chambers} fit only into {lines}. So they fill those lines between them, and no other chamber can use them. {ruled}",
  "hint.shareChambersSpare":
    "{Chambers} fit only into {lines}. At most one of them is haunted, so they fill those lines between them, and no other chamber can use them. {ruled}",
  "hint.shareLines":
    "The free squares of {lines} all belong to {chambers}. Those chambers spend their dragons there. {ruled}",
  "hint.runeSetPlace": "Try every way to fit the dragons {groupIn}: {ways}. {At} is always used.",
  "hint.runeSetOut": "Try every way to fit the dragons {groupIn}: {ways}. Some squares are never used. {ruled}",
  "hint.waysOne": "there is only one",
  "hint.waysMany": "there are {count}",
  "hint.chain": "Suppose a dragon stood on {first}{twinToo}. {links} Then {flaw}. {ruled}",
  "hint.link": "{Group} would need one on {cell}.",
  "hint.foggyOne": "{Chamber} may reach into the fog, so foggy squares count for it too.",
  "hint.foggySome": "{Chambers} may reach into the fog, so foggy squares count for them too.",
  "hint.haunted": "{Chamber} has no free square, so it is the haunted one, and every other chamber holds a dragon.",
};

export type Catalogue = Record<keyof typeof en, string>;

const hu: Catalogue = {
  "app.name": "Wyrmkeep",
  "app.title": "Wyrmkeep · sárkányos fejtörő találgatás nélkül",
  "placeholder.tagline": "Minden sorban, oszlopban és teremben egyetlen sárkány.",
  "placeholder.status": "A vár még épül. Nézz vissza később!",

  "level.novice": "Újonc",
  "level.apprentice": "Inas",
  "level.adept": "Beavatott",
  "level.sorcerer": "Varázsló",
  "level.archmage": "Főmágus",

  "twist.fire": "Sárkánytűz",
  "twist.leap": "Griffugrás",
  "twist.loop": "Végtelen folyosó",
  "twist.lanterns": "Bűvös lámpások",
  "twist.runes": "Rúnakövek",
  "twist.portals": "Ikerportálok",
  "twist.haunted": "Kísértetjárta terem",
  "twist.fog": "Kúszó köd",

  "colour.ruby": "rubin",
  "colour.amber": "borostyán",
  "colour.citrine": "citrin",
  "colour.emerald": "smaragd",
  "colour.turquoise": "türkiz",
  "colour.sapphire": "zafír",
  "colour.amethyst": "ametiszt",
  "colour.rose": "rózsaszín",
  "colour.pearl": "gyöngy",
  "colour.bronze": "bronz",

  "technique.rune": "A rúnakő olvasása",
  "technique.lantern": "A fény nyomában",
  "technique.twin": "Ikerportál",
  "technique.sealed": "Lezárt portál",
  "technique.last": "Utolsó szabad mező",
  "technique.cross": "Kereszteződés",
  "technique.hall": "Nagyterem",
  "technique.line": "Lefoglalt vonal",
  "technique.shadow": "Végzetes mező",
  "technique.pair": "Kettő a kettőre",
  "technique.triple": "Három a háromra",
  "technique.quad": "Négy a négyre",
  "technique.runeSet": "Rúnakőminták",
  "technique.chain1": "Rövid jóslat",
  "technique.chain2": "Hosszú jóslat",

  "group.row": "{theN}. sor",
  "group.rowIn": "{theN}. sorban",
  "group.column": "{theN} oszlop",
  "group.columnIn": "{theN} oszlopban",
  "group.chamber": "{theColour} terem",
  "group.chamberIn": "{theColour} teremben",
  "group.rune": "{theCell} mezőn álló rúnakő",
  "group.runeIn": "{theCell} mezőn álló rúnakő körül",
  "group.lantern": "{theCell} mezőn álló lámpás",
  "group.lanternIn": "{theCell} mezőn álló lámpás fényében",
  "group.rows": "{theList} sor",
  "group.rowsIn": "{theList} sorban",
  "group.columns": "{theList} oszlop",
  "group.columnsIn": "{theList} oszlopban",
  "group.chambers": "{theList} terem",
  "group.chambersOf": "{theList} teremnek",
  "hint.and": "és",
  "hint.outOne": "{cells} kiesik.",
  "hint.outSome": "{cells} kiesik.",
  "hint.outMany": "Így {count} mező kiesik.",
  "hint.twinToo": " (és így a párján, {theTwin} portálon is)",
  "flaw.empty": "{groupIn} nem maradna hely a sárkánynak",
  "flaw.haunted": "{group} és {group2} is üres maradna, pedig csak egy terem kísértetjárta",
  "flaw.over": "{groupIn} túl sok sárkány állna",
  "flaw.under": "{groupIn} túl kevés sárkány állna",
  "flaw.portal": "{theCell} portál és a párja már nem egyezne",
  "hint.runeZero": "{Group} nullát mutat, ezért körülötte nem áll sárkány. {ruled}",
  "hint.runeFull": "{Group} körül már minden sárkány megvan. {ruled}",
  "hint.lantern": "{Group} végig {lineIn} világít, ezért annak a sárkánya a fényben áll. {ruled}",
  "hint.twin": "{TheFirst} portálon sárkány áll, ezért a párján, {theAt} portálon is.",
  "hint.sealed": "{TheFirst} portálon nem állhat sárkány, ezért a párján sem. {ruled}",
  "hint.last": "{GroupIn} egyetlen mező maradt, ahol sárkány állhat: {at}.",
  "hint.cross":
    "{RowIn} és {columnIn} minden szabad mező {group} része. Abban csak egy sárkány van, tehát a kettő metszéspontján áll: {at}.",
  "hint.hall": "{GroupIn} minden szabad mező {unit} része, ezért annak a sárkánya {groupIn} áll. {ruled}",
  "hint.line": "{GroupIn} minden szabad mező {unitIn} van, ezért {unitIn} a sárkány ezek egyikén áll. {ruled}",
  "hint.shadowOne": "{TheFirst} mezőn{twinToo} nem állhat sárkány, mert akkor {flaw}.",
  "hint.shadowSome": "Ha {cells} bármelyikén sárkány állna, {flaw}. {ruled}",
  "hint.shareChambers":
    "{Chambers} sárkánya csak {linesIn} állhat. Így együtt kitöltik ezeket, és más terem sárkánya nem fér oda. {ruled}",
  "hint.shareChambersSpare":
    "{Chambers} sárkánya csak {linesIn} állhat. Legfeljebb az egyikük kísértetjárta, így együtt kitöltik ezeket, és más terem sárkánya nem fér oda. {ruled}",
  "hint.shareLines":
    "{LinesIn} csak {chambersOf} van szabad mezője, ezért ezeknek a termeknek a sárkánya ott áll. {ruled}",
  "hint.runeSetPlace": "Nézd végig, hogyan állhatnak a sárkányok {groupIn}: {ways}. {TheAt} mezőn mindig áll sárkány.",
  "hint.runeSetOut": "Nézd végig, hogyan állhatnak a sárkányok {groupIn}: {ways}. Van, ahol sosem áll sárkány. {ruled}",
  "hint.waysOne": "csak egy lehetőség van",
  "hint.waysMany": "{count} lehetőség van",
  "hint.chain": "Tegyük fel, hogy {theFirst} mezőn{twinToo} sárkány áll. {links} Akkor viszont {flaw}. {ruled}",
  "hint.link": "{GroupIn} ekkor csak {theCell} mezőn állhatna sárkány.",
  "hint.foggyOne": "{Chamber} belenyúlhat a ködbe, ezért a ködös mezők is számítanak nála.",
  "hint.foggySome": "{Chambers} belenyúlhat a ködbe, ezért a ködös mezők is számítanak náluk.",
  "hint.haunted": "{ChamberIn} nincs szabad mező, ezért ez a kísértetjárta, és minden más teremben áll sárkány.",
};

export const catalogues: Record<Language, Catalogue> = { en, hu };

/** The first of the browser's languages that the game speaks, else English. */
export function pickLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split("-")[0];
    const match = languages.find((language) => language === base);
    if (match) return match;
  }
  return "en";
}

/** The template with its {placeholders} filled. An unknown one stays as it is. */
export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));
}
