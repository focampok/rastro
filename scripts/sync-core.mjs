// Copy the single tracked core into the partner origin's public folder.
//
// The core lives once, in public/rastro-core/. The partner origin needs the same
// files at /rastro-core/ for its own registrar and bridge. This generated copy is
// untracked (see .gitignore) so there are never two tracked copies to drift.

import { cpSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../public/rastro-core/", import.meta.url));
const destination = fileURLToPath(new URL("../partner/public/rastro-core/", import.meta.url));

rmSync(destination, { recursive: true, force: true });
cpSync(source, destination, { recursive: true });
console.log(`rastro-core synced: ${source} -> ${destination}`);
