import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.join(repoRoot, "skills");
const defaultCodexHome = process.env.CODEX_HOME
  ? process.env.CODEX_HOME.replace(/^~(?=\/|$)/, os.homedir())
  : path.join(os.homedir(), ".codex");
const targetRoot = path.resolve(process.argv[2] || path.join(defaultCodexHome, "skills"));

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const source = path.join(src, entry.name);
    const target = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(source, target);
      continue;
    }
    fs.copyFileSync(source, target);
  }
}

for (const skillName of ["knowledge-ingest", "wechat-codex-login"]) {
  copyDir(path.join(sourceRoot, skillName), path.join(targetRoot, skillName));
  console.log(`[install-skills] installed: ${path.join(targetRoot, skillName)}`);
}
