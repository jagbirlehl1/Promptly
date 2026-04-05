import { describe, expect, it } from "vitest";
import {
  VOICE_CASTING_CATEGORIES,
  VOICE_CASTING_LABELS,
  type VoiceCastingCategory,
} from "@promptly/types";

describe("voice casting labels", () => {
  it("every category has a non-empty label", () => {
    for (const key of VOICE_CASTING_CATEGORIES) {
      const label = VOICE_CASTING_LABELS[key as VoiceCastingCategory];
      expect(label?.trim().length).toBeGreaterThan(0);
    }
  });
});
