import { describe, expect, it } from "vitest";
import { canonicalize } from "../public/rastro-core/canonical.js";

describe("RFC 8785 canonical JSON", () => {
  it("matches the RFC 8785 section 3.2.3 example", () => {
    const input = {
      numbers: [333333333.33333329, 1e30, 4.5, 2e-3, 1e-27],
      string: "€$\u000f\nA'B\"\\\\\"/",
      literals: [null, true, false],
    };
    const expected =
      '{"literals":[null,true,false],"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27],"string":"€$\\u000f\\nA\'B\\"\\\\\\\\\\"/"}';
    expect(canonicalize(input)).toBe(expected);
  });

  it("sorts property names by UTF-16 code units (RFC 8785 §3.2.3)", () => {
    const input = {
      "€": "Euro Sign",
      "\r": "Carriage Return",
      "\ufb33": "Hebrew Letter Dalet With Dagesh",
      "1": "One",
      "\ud83d\ude00": "Emoji: Grinning Face",
      "\u0080": "Control",
      "ö": "Latin Small Letter O With Diaeresis",
    };
    // JSON.parse reorders integer-like keys ("1") in the resulting object, so
    // inspect the canonical text itself instead of Object.keys().
    const canonical = canonicalize(input);
    const expectedValues = [
      "Carriage Return",
      "One",
      "Control",
      "Latin Small Letter O With Diaeresis",
      "Euro Sign",
      "Emoji: Grinning Face",
      "Hebrew Letter Dalet With Dagesh",
    ];
    const positions = expectedValues.map((value) => canonical.indexOf(value));
    expect(
      positions.every(
        (position, index) => position >= 0 && (index === 0 || position > positions[index - 1]),
      ),
    ).toBe(true);
    expect(canonical.startsWith('{"\\r":"Carriage Return","1":"One"')).toBe(true);
  });

  it("matches the Appendix B number samples it can represent", () => {
    const cases = [
      [0, "0"],
      [-0, "0"],
      [Number.MIN_VALUE, "5e-324"],
      [-Number.MIN_VALUE, "-5e-324"],
      [Number.MAX_VALUE, "1.7976931348623157e+308"],
      [-Number.MAX_VALUE, "-1.7976931348623157e+308"],
      [9007199254740992, "9007199254740992"],
      [-9007199254740992, "-9007199254740992"],
      [2 ** 68, "295147905179352830000"],
      [9.999999999999997e22, "9.999999999999997e+22"],
      [1e23, "1e+23"],
      [1.0000000000000001e23, "1.0000000000000001e+23"],
      [9.999999999999997e-7, "9.999999999999997e-7"],
      [0.000001, "0.000001"],
      [333333333.3333332, "333333333.3333332"],
      [333333333.33333325, "333333333.33333325"],
      [1424953923781206.25, "1424953923781206.2"],
    ];
    for (const [value, expected] of cases) {
      expect(canonicalize(value), String(value)).toBe(expected);
    }
  });

  it("rejects non-finite numbers", () => {
    expect(() => canonicalize({ n: Number.NaN })).toThrow(/non-finite/);
    expect(() => canonicalize({ n: Number.POSITIVE_INFINITY })).toThrow(/non-finite/);
  });

  it("escapes control characters and keeps other Unicode as-is", () => {
    expect(canonicalize({ s: "\u0000\u0008\u0009\u000a\u000c\u000d\u001f" })).toBe(
      '{"s":"\\u0000\\b\\t\\n\\f\\r\\u001f"}',
    );
  });

  it("rejects lone surrogates and unsupported values", () => {
    expect(() => canonicalize({ s: "\ud800" })).toThrow(/lone surrogate/);
    expect(() => canonicalize({ s: undefined })).toThrow(/unsupported/);
    expect(() => canonicalize(() => 1)).toThrow(/unsupported/);
  });
});
