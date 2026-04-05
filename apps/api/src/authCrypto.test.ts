import { describe, expect, it } from "vitest";
import {
  generateSixDigitCode,
  hashLoginCode,
  hashSessionToken,
  verifyLoginCode,
} from "./authCrypto.js";

describe("authCrypto", () => {
  it("generates 6-digit string", () => {
    const c = generateSixDigitCode();
    expect(c).toMatch(/^\d{6}$/);
  });

  it("verifies login code once", async () => {
    const plain = "042913";
    const h = await hashLoginCode(plain);
    expect(await verifyLoginCode(plain, h)).toBe(true);
    expect(await verifyLoginCode("000000", h)).toBe(false);
  });

  it("hashes session token deterministically", () => {
    const t = "test-token";
    expect(hashSessionToken(t)).toBe(hashSessionToken(t));
    expect(hashSessionToken(t)).not.toBe(hashSessionToken("other"));
  });
});
