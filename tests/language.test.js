import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "runtime" || entry.name === "node_modules") return [];
      return walk(full);
    }
    return /\.(js|mjs|css|html|md)$/.test(entry.name) ? [full] : [];
  });
}

const FILES = [
  "index.html",
  "verifier.html",
  "README.md",
  ...walk("src"),
  ...walk("public/rastro-core"),
  "public/site-actions.js",
  ...walk("partner").filter((file) => !file.includes("/runtime/")),
];

const FORBIDDEN = /inmutable|immutable/i;
const PROHIBITION =
  /(nunca|never|no se dice|do not claim|prohib|sin lenguaje|without|not claim)/i;

describe("product language", () => {
  it("never claims immutability", () => {
    const violations = [];
    for (const file of FILES) {
      if (!statSync(file).isFile()) continue;
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, index) => {
        if (FORBIDDEN.test(line) && !PROHIBITION.test(line)) {
          violations.push(`${file}:${index + 1}: ${line.trim()}`);
        }
      });
    }
    expect(violations).toEqual([]);
  });

  it("does not name blockchain or web3 jargon in product copy", () => {
    const violations = [];
    for (const file of FILES) {
      if (!statSync(file).isFile()) continue;
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, index) => {
        if (/(blockchain|web3|nft|on-chain)/i.test(line) && !PROHIBITION.test(line)) {
          violations.push(`${file}:${index + 1}: ${line.trim()}`);
        }
      });
    }
    expect(violations).toEqual([]);
  });
});
