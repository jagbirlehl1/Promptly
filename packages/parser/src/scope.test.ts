import { describe, expect, it } from "vitest";
import type { ScriptModel, SessionScope } from "@promptly/types";
import { MAX_PAGES_SESSION } from "./estimate.js";
import {
  clampSessionScope,
  countDialogueLinesByCharacter,
  defaultScopeForModel,
  estimatePagesFromElements,
  filterElementsByScope,
  isScopeOverMaxPages,
} from "./scope.js";

function tinyModel(): ScriptModel {
  return {
    title: "T",
    sourceType: "paste",
    languageHint: "en",
    characters: [
      { id: "a", displayName: "A", sortOrder: 0 },
      { id: "b", displayName: "B", sortOrder: 1 },
    ],
    elements: [
      { id: "e0", type: "dialogue", characterId: "a", text: "Hello." },
      { id: "e1", type: "stage_direction", text: "(pause)" },
      { id: "e2", type: "dialogue", characterId: "b", text: "Hi there." },
    ],
  };
}

describe("filterElementsByScope", () => {
  it("returns inclusive slice", () => {
    const m = tinyModel();
    const scope: SessionScope = { elementStartIndex: 0, elementEndIndex: 1 };
    const s = filterElementsByScope(m, scope);
    expect(s).toHaveLength(2);
    expect(s[0].id).toBe("e0");
    expect(s[1].id).toBe("e1");
  });

  it("clamps out-of-range indices", () => {
    const m = tinyModel();
    const scope: SessionScope = { elementStartIndex: -1, elementEndIndex: 99 };
    const { start, end } = clampSessionScope(m, scope);
    expect(start).toBe(0);
    expect(end).toBe(2);
    expect(filterElementsByScope(m, scope)).toHaveLength(3);
  });
});

describe("countDialogueLinesByCharacter", () => {
  it("counts dialogue only", () => {
    const scoped = filterElementsByScope(tinyModel(), { elementStartIndex: 0, elementEndIndex: 2 });
    const m = countDialogueLinesByCharacter(scoped);
    expect(m.get("a")).toBe(1);
    expect(m.get("b")).toBe(1);
  });
});

describe("estimatePagesFromElements / length policy", () => {
  it("flags over-max scope", () => {
    const word = "word ".repeat(300).trim();
    const big: ScriptModel = {
      title: "Big",
      sourceType: "paste",
      languageHint: "en",
      characters: [{ id: "x", displayName: "X", sortOrder: 0 }],
      elements: [{ id: "1", type: "dialogue", characterId: "x", text: word.repeat(30) }],
    };
    const scope = defaultScopeForModel(big);
    const scoped = filterElementsByScope(big, scope);
    expect(estimatePagesFromElements(scoped)).toBeGreaterThan(MAX_PAGES_SESSION);
    expect(isScopeOverMaxPages(scoped)).toBe(true);
  });
});
