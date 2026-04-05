import { describe, expect, it } from "vitest";
import type { ScriptModel, SessionScope } from "@promptly/types";
import { buildRehearsalLines, createRehearsalLineIterator } from "./sessionLine.js";

const model: ScriptModel = {
  title: "T",
  sourceType: "paste",
  languageHint: "en",
  characters: [
    { id: "alice", displayName: "Alice", sortOrder: 0 },
    { id: "bob", displayName: "Bob", sortOrder: 1 },
  ],
  elements: [
    { id: "a", type: "dialogue", characterId: "alice", text: "Line one." },
    { id: "b", type: "stage_direction", text: "(lights)" },
    { id: "c", type: "dialogue", characterId: "bob", text: "Line two." },
  ],
};

const scope: SessionScope = { elementStartIndex: 0, elementEndIndex: 2 };

describe("buildRehearsalLines", () => {
  it("preserves order and model indices", () => {
    const lines = buildRehearsalLines(model, scope);
    expect(lines.map((l) => l.modelElementIndex)).toEqual([0, 1, 2]);
    expect(lines[1].element.type).toBe("stage_direction");
  });
});

describe("createRehearsalLineIterator", () => {
  it("walks lines and detects user turn", () => {
    const it = createRehearsalLineIterator(model, scope);
    expect(it.current()?.element.text).toBe("Line one.");
    expect(it.isUserTurn("alice")).toBe(true);
    expect(it.isUserTurn("bob")).toBe(false);
    const n1 = it.next();
    expect(n1?.element.type).toBe("stage_direction");
    expect(it.isUserTurn("alice")).toBe(false);
    const n2 = it.next();
    expect(n2?.element.text).toBe("Line two.");
    expect(it.isUserTurn("bob")).toBe(true);
    expect(it.next()).toBeNull();
  });
});
