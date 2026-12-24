import { describe, expect, it } from "vitest";
import { replaceOrigins, validateOrigins } from "../scripts/origins.mjs";

const base = { RASTRO_ORIGIN: "https://rastro.example", PARTNER_ORIGIN: "https://partner.example" };

describe("build origin configuration", () => {
  it("supplies local defaults and allows valid HTTPS production origins", () => {
    expect(validateOrigins({}, "serve")).toEqual({ RASTRO_ORIGIN: "http://localhost:5173", PARTNER_ORIGIN: "http://localhost:5174" });
    expect(validateOrigins(base, "build")).toEqual(base);
  });
  it("rejects a missing scheme, trailing slash, path, equal origins, and production HTTP", () => {
    for (const env of [
      { ...base, RASTRO_ORIGIN: "rastro.example" },
      { ...base, RASTRO_ORIGIN: "https://rastro.example/" },
      { ...base, RASTRO_ORIGIN: "https://rastro.example/site" },
      { ...base, PARTNER_ORIGIN: base.RASTRO_ORIGIN },
      { ...base, PARTNER_ORIGIN: "http://partner.example" },
    ]) expect(() => validateOrigins(env, "build")).toThrow(/origin|https|different/);
  });
  it("replaces both markers in static artefacts", () => {
    expect(replaceOrigins("__RASTRO_ORIGIN__ __PARTNER_ORIGIN__", base)).toBe("https://rastro.example https://partner.example");
  });
});
