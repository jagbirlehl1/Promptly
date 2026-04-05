import { describe, it, expect } from "vitest";
import { estimatePages, MAX_PAGES_SESSION, WORDS_PER_PAGE } from "./estimate.js";

describe("estimatePages", () => {
  it("returns 1 for short text", () => {
    expect(estimatePages("hello")).toBe(1);
  });
  it("scales with word count", () => {
    const words = Array(WORDS_PER_PAGE * 3).fill("word").join(" ");
    expect(estimatePages(words)).toBe(3);
  });
});

describe("policy", () => {
  it("MAX_PAGES_SESSION is 10 per F-SPEC", () => {
    expect(MAX_PAGES_SESSION).toBe(10);
  });
});
