import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { ScriptModel } from "@promptly/types";
import {
  MERGE_DIALOGUE_SEPARATOR,
  mergeConsecutiveSameSpeakerDialogue,
} from "./mergeDialogue.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadFixture(name: string): ScriptModel {
  const raw = readFileSync(join(__dirname, "../fixtures", name), "utf8");
  return JSON.parse(raw) as ScriptModel;
}

describe("mergeConsecutiveSameSpeakerDialogue", () => {
  it("merges three consecutive same-speaker dialogue lines (SR-012)", () => {
    const before = loadFixture("merge-three-before.json");
    const after = mergeConsecutiveSameSpeakerDialogue(before);
    const expected = loadFixture("merge-three-after.json");
    expect(after.elements).toEqual(expected.elements);
    expect(after.characters).toEqual(expected.characters);
  });

  it("does not merge across stage direction — same speaker, two blocks (SR-012)", () => {
    const before = loadFixture("merge-stage-between-before.json");
    const after = mergeConsecutiveSameSpeakerDialogue(before);
    expect(after.elements).toHaveLength(before.elements.length);
    const dialogue = after.elements.filter((e) => e.type === "dialogue");
    expect(dialogue).toHaveLength(2);
  });

  it("leaves a single dialogue line unchanged", () => {
    const m: ScriptModel = {
      title: "T",
      sourceType: "paste",
      languageHint: "en",
      characters: [{ id: "alice", displayName: "ALICE", sortOrder: 0 }],
      elements: [
        {
          id: "e1",
          type: "dialogue",
          characterId: "alice",
          text: "Only line.",
          parseConfidence: "high",
        },
      ],
    };
    const once = mergeConsecutiveSameSpeakerDialogue(m);
    expect(once.elements).toHaveLength(1);
    expect(once.elements[0].text).toBe("Only line.");
  });

  it("joins with MERGE_DIALOGUE_SEPARATOR and trims segments (PR-03)", () => {
    const m: ScriptModel = {
      title: "T",
      sourceType: "paste",
      languageHint: "en",
      characters: [{ id: "a", displayName: "A", sortOrder: 0 }],
      elements: [
        {
          id: "e1",
          type: "dialogue",
          characterId: "a",
          text: "  first  ",
          parseConfidence: "high",
        },
        {
          id: "e2",
          type: "dialogue",
          characterId: "a",
          text: "  second  ",
          parseConfidence: "medium",
        },
      ],
    };
    const out = mergeConsecutiveSameSpeakerDialogue(m);
    expect(out.elements).toHaveLength(1);
    expect(out.elements[0].text).toBe(`first${MERGE_DIALOGUE_SEPARATOR}second`);
  });

  it("idempotent: f(f(m)) equals f(m) (PR-06)", () => {
    const before = loadFixture("merge-three-before.json");
    const once = mergeConsecutiveSameSpeakerDialogue(before);
    const twice = mergeConsecutiveSameSpeakerDialogue(once);
    expect(twice.elements).toEqual(once.elements);
  });

  it("uses worst parse confidence among merged parts (PR-07)", () => {
    const m: ScriptModel = {
      title: "T",
      sourceType: "paste",
      languageHint: "en",
      characters: [{ id: "a", displayName: "A", sortOrder: 0 }],
      elements: [
        {
          id: "e1",
          type: "dialogue",
          characterId: "a",
          text: "a",
          parseConfidence: "high",
        },
        {
          id: "e2",
          type: "dialogue",
          characterId: "a",
          text: "b",
          parseConfidence: "ambiguous",
        },
      ],
    };
    const out = mergeConsecutiveSameSpeakerDialogue(m);
    expect(out.elements[0].parseConfidence).toBe("ambiguous");
  });
});
