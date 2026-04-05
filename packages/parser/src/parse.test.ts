import { describe, it, expect } from "vitest";
import { MAX_SCRIPT_ELEMENT_TEXT_LENGTH } from "@promptly/types";
import { parseScriptText, isParseEmpty } from "./parse.js";
import { applyCorrections } from "./corrections.js";

describe("parseScriptText", () => {
  it("parses two-character NAME: scene (AC-01 style)", () => {
    const text = `ALICE: Hello there.
BOB: Hi, Alice.`;
    const m = parseScriptText(text, {
      title: "Test",
      sourceType: "paste",
    });
    expect(m.characters.map((c) => c.displayName).sort()).toEqual(["ALICE", "BOB"]);
    const dialogue = m.elements.filter((e) => e.type === "dialogue");
    expect(dialogue).toHaveLength(2);
    expect(dialogue[0].text).toContain("Hello");
    expect(dialogue[1].text).toContain("Hi");
  });

  it("marks orphan lines ambiguous (S-023)", () => {
    const m = parseScriptText("Just some line without speaker.", {
      title: "X",
      sourceType: "paste",
    });
    const amb = m.elements.find((e) => e.parseConfidence === "ambiguous");
    expect(amb).toBeDefined();
  });
});

describe("applyCorrections", () => {
  it("changes speaker on element (S-031)", () => {
    const m = parseScriptText("ALICE: Line one.", {
      title: "T",
      sourceType: "paste",
    });
    const el = m.elements.find((e) => e.type === "dialogue")!;
    const bobId = "bob";
    const next = applyCorrections(m, [
      {
        kind: "change_speaker",
        elementId: el.id,
        characterId: bobId,
        displayName: "Bob",
      },
    ]);
    const updated = next.elements.find((e) => e.id === el.id)!;
    expect(updated.characterId).toBe(bobId);
  });

  it("edit_text updates line and audits (SR-030)", () => {
    const m = parseScriptText("ALICE: Original.", {
      title: "T",
      sourceType: "paste",
    });
    const el = m.elements.find((e) => e.type === "dialogue")!;
    const next = applyCorrections(m, [
      { kind: "edit_text", elementId: el.id, text: "Fixed typo." },
    ]);
    expect(next.elements.find((e) => e.id === el.id)!.text).toBe("Fixed typo.");
    const audit = next.userEdits?.filter((u) => u.kind === "edit_text");
    expect(audit?.length).toBe(1);
    expect(audit![0].elementId).toBe(el.id);
  });

  it("edit_text rejects unknown elementId (SR-030)", () => {
    const m = parseScriptText("ALICE: Hi.", { title: "T", sourceType: "paste" });
    expect(() =>
      applyCorrections(m, [{ kind: "edit_text", elementId: "e999", text: "x" }]),
    ).toThrow(/ELEMENT_NOT_FOUND/);
  });

  it("edit_text rejects text over max length (RV-03)", () => {
    const m = parseScriptText("ALICE: Hi.", { title: "T", sourceType: "paste" });
    const el = m.elements.find((e) => e.type === "dialogue")!;
    const long = "a".repeat(MAX_SCRIPT_ELEMENT_TEXT_LENGTH + 1);
    expect(() =>
      applyCorrections(m, [{ kind: "edit_text", elementId: el.id, text: long }]),
    ).toThrow(/TEXT_TOO_LONG/);
  });
});
