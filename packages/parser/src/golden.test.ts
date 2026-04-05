import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseScriptText } from "./parse.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, "..", "fixtures");

describe("golden fixtures", () => {
  it("two-character.txt matches snapshot structure (T-014)", () => {
    const text = readFileSync(join(fixturesDir, "two-character.txt"), "utf-8");
    const m = parseScriptText(text, {
      title: "Golden",
      sourceType: "upload_txt",
    });
    expect(m.characters.map((c) => c.displayName).sort()).toEqual(["ALICE", "BOB"]);
    expect(m.elements.filter((e) => e.type === "dialogue")).toHaveLength(3);
    expect(m.languageHint).toMatch(/en|unknown/);
  });
});
