import { spawnSync } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const env = { ...process.env, RASTRO_ORIGIN: "https://rastro.example", PARTNER_ORIGIN: "https://partner.example" };
function run(script, extra) {
  const result = spawnSync("npm", ["run", script], { stdio: "inherit", env: { ...env, ...extra } });
  if (result.status !== 0) process.exit(result.status || 1);
}
run("build", { RASTRO_OUT_DIR: "dist-example" });
run("build:partner", { PARTNER_OUT_DIR: "../dist-partner-example" });

async function files(directory) {
  const result = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, item.name);
    if (item.isDirectory()) result.push(...await files(path)); else result.push(path);
  }
  return result;
}
for (const directory of ["dist-example", "dist-partner-example"]) {
  const paths = await files(directory);
  for (const path of paths) {
    if (path.includes("/runtime/")) continue;
    const body = await readFile(path, "utf8");
    for (const forbidden of ["localhost:5173", "localhost:5174", "__RASTRO_ORIGIN__", "__PARTNER_ORIGIN__"]) {
      if (body.includes(forbidden)) throw new Error(`${forbidden} remains in ${path}`);
    }
  }
}
const mainManifest = await readFile("dist-example/agent-manifest.json", "utf8");
const mainPolicy = await readFile("dist-example/rastro-policy.json", "utf8");
const mainNetwork = await readFile("dist-example/rastro.network.json", "utf8");
const mainBridge = await readFile("dist-example/bridge/bridge-actions.js", "utf8");
const partnerManifest = await readFile("dist-partner-example/agent-manifest.json", "utf8");
const partnerPolicy = await readFile("dist-partner-example/rastro-policy.json", "utf8");
const partnerBridge = await readFile("dist-partner-example/bridge/bridge-actions.js", "utf8");
for (const [label, body, needles] of [
  ["main manifest", mainManifest, ["https://partner.example"]],
  ["main policy", mainPolicy, ["https://partner.example"]],
  ["main bridge", mainBridge, ["https://partner.example"]],
  ["main network", mainNetwork, ["https://partner.example/partner_archive"]],
  ["partner manifest", partnerManifest, ["https://rastro.example"]],
  ["partner policy", partnerPolicy, ["https://rastro.example"]],
  ["partner bridge", partnerBridge, ["https://rastro.example"]],
]) for (const needle of needles) if (!body.includes(needle)) throw new Error(`${label} is missing ${needle}`);
console.log("PASS: parameterized HTTPS builds contain configured origins and no local origins or markers");
