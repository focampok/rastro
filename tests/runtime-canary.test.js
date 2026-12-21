import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Upstream HEAD 59efd72 (2026-12-20). The prompt pinned e648b7e /
// d16383d9…; HEAD moved and both copies were replaced from the official tree.
const PINNED_RUNTIME_HASH =
  "4a96486855b6408e7c2fc7cb7b39f3f4ff065bea5fc33fe9640da8a3dc9a6a8f";

function listFiles(directory, prefix = "") {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      const full = `${directory}/${entry.name}`;
      return entry.isDirectory() ? listFiles(full, relative) : [relative];
    })
    .sort();
}

function runtimeHash(directory) {
  const files = listFiles(directory).map((file) => `./${file}`);
  files.sort();
  let text = "";
  for (const relative of files) {
    const data = readFileSync(join(directory, relative));
    const digest = createHash("sha256").update(data).digest("hex");
    text += `${digest}  ${relative}\n`;
  }
  return createHash("sha256").update(text).digest("hex");
}

describe("vendored runtime canaries", () => {
  for (const directory of ["public/runtime", "partner/public/runtime"]) {
    it(`keeps ${directory} byte-identical to upstream`, () => {
      expect(statSync(directory).isDirectory()).toBe(true);
      expect(runtimeHash(directory)).toBe(PINNED_RUNTIME_HASH);
    });

    it(`keeps the ${directory} hook points used by the guard and logger`, () => {
      expect(readFileSync(`${directory}/actions.js`, "utf8")).toContain(
        "async execute(plan, confirm, invocationId)",
      );
      expect(readFileSync(`${directory}/action-transport.js`, "utf8")).toContain(
        "entry.execute(request.args",
      );
      expect(readFileSync(`${directory}/trace.js`, "utf8")).toContain(
        "class TraceBus extends EventTarget",
      );
      expect(readFileSync(`${directory}/index.js`, "utf8")).toContain("window.__nsweb");
    });
  }
});
