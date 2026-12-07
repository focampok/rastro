import { describe, expect, it } from "vitest";
import { canonicalize } from "../src/rastro/canonical.js";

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

  it("sorts object keys recursively by UTF-16 code units", () => {
    expect(canonicalize({ b: 1, a: { d: 2, c: 3 } })).toBe('{"a":{"c":3,"d":2},"b":1}');
    expect(canonicalize({ "€": 1, a: 2, A: 3 })).toBe('{"A":3,"a":2,"€":1}');
  });

  it("serializes -0 as 0 and rejects non-finite numbers", () => {
    expect(canonicalize({ n: -0 })).toBe('{"n":0}');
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
