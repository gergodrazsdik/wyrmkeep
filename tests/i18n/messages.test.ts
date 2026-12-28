// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { catalogues, pickLanguage } from "../../src/i18n/messages.ts";

describe("the catalogues", () => {
  it("have the same keys, with a text for each", () => {
    expect(Object.keys(catalogues.hu).sort()).toEqual(Object.keys(catalogues.en).sort());
    for (const text of [...Object.values(catalogues.en), ...Object.values(catalogues.hu)]) {
      expect(text.trim()).not.toBe("");
    }
  });
});

describe("pickLanguage", () => {
  it("takes the browser's first language that the game speaks", () => {
    expect(pickLanguage(["de-DE", "hu-HU", "en"])).toBe("hu");
    expect(pickLanguage(["en-GB", "hu"])).toBe("en");
  });

  it("falls back to English", () => {
    expect(pickLanguage(["de", "fr"])).toBe("en");
    expect(pickLanguage([])).toBe("en");
  });
});
