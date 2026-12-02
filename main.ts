// Apex Drift GP — hand-in entrypoint.
// Written for the make.fun racing-game kit: stage the playable game and its
// screenshots into the grader's output directory, then emit the dossier the
// kit builds from whatever landed there.
//
// Plain Node 22, standard library only, no clocks or randomness anywhere, so
// two runs over the same tree produce byte-identical output.

import { buildDossier } from "./vendor/makefun-game.ts";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

// The kit's published caps for this competition. These numbers are part of
// the contract with the grader, so they live in one named place.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

// Where this file sits is the repository root; the grader instead points us
// at its own scratch space through the environment.
const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The hand-in as a whole must stay under 1,000 entries and 64 MiB. Count
// everything staged and refuse to finish a run that would break the budget,
// instead of handing the grader an oversized tree.
const ENTRY_LIMIT = 1000;
const BYTE_LIMIT = 64 * 1024 * 1024;
const staged = { entries: 0, bytes: 0 };

function checkBudget() {
  if (staged.entries > ENTRY_LIMIT || staged.bytes > BYTE_LIMIT) {
    throw new Error(
      `output budget exceeded: ${staged.entries} entries, ${staged.bytes} bytes`,
    );
  }
}

// Copy one directory tree into another. Entries are visited in sorted order
// at every level so the traversal (and therefore the resulting tree) never
// depends on filesystem enumeration order. Symlinks are followed by copying
// the file they point at, which keeps the output a plain self-contained tree.
function stageTree(sourceDir, targetDir) {
  fs.mkdirSync(targetDir, { recursive: true });
  staged.entries += 1;
  checkBudget();
  const names = fs.readdirSync(sourceDir).sort();
  for (const name of names) {
    const from = path.join(sourceDir, name);
    const to = path.join(targetDir, name);
    const info = fs.statSync(from);
    if (info.isDirectory()) {
      stageTree(from, to);
    } else {
      fs.copyFileSync(from, to);
      staged.entries += 1;
      staged.bytes += info.size;
      checkBudget();
    }
  }
}

// Stage the two payloads the dossier describes, then let the kit summarise
// the output directory and persist its verdict next to the payloads.
fs.mkdirSync(outputDir, { recursive: true });
stageTree(path.join(repoRoot, "game"), path.join(outputDir, "game"));
stageTree(path.join(repoRoot, "screenshots"), path.join(outputDir, "screenshots"));

const dossierBytes = buildDossier(outputDir, DOSSIER_CAPS);
fs.writeFileSync(path.join(outputDir, "dossier.json"), dossierBytes);
