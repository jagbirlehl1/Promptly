import { describe, it, expect } from "vitest";
import { normalizeExtractedText } from "./normalize.js";

describe("normalizeExtractedText", () => {
  it("unifies CRLF and trims", () => {
    expect(normalizeExtractedText("  a\r\nb\nc  ")).toBe("a\nb\nc");
  });
});
