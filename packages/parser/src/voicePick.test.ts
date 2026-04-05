import { describe, expect, it } from "vitest";
import { pickVoiceForCategory, type VoiceLike } from "@promptly/types";

const mockVoices: VoiceLike[] = [
  { name: "Daniel", lang: "en-US" },
  { name: "Karen", lang: "en-US" },
  { name: "Samantha", lang: "en-US" },
  { name: "Thomas", lang: "en-GB" },
];

describe("pickVoiceForCategory", () => {
  it("is deterministic for same inputs", () => {
    const a = pickVoiceForCategory("woman", "alice", mockVoices);
    const b = pickVoiceForCategory("woman", "alice", mockVoices);
    expect(a?.name).toBe(b?.name);
  });

  it("can differ by character id", () => {
    const a = pickVoiceForCategory("man", "bob", mockVoices);
    const b = pickVoiceForCategory("man", "carl", mockVoices);
    expect(a && b).toBeTruthy();
  });

  it("uses unspecified when category undefined", () => {
    const v = pickVoiceForCategory(undefined, "x", mockVoices);
    expect(v).toBeDefined();
  });
});
