import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const templateRoot = path.join(repoRoot, "templates", "个人知识库");
const requestedTarget = process.argv[2] || path.join(process.cwd(), "个人知识库");
const targetRoot = path.resolve(requestedTarget.replace(/^~(?=\/|$)/, os.homedir()));

function copyMissing(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyMissing(path.join(src, entry), path.join(dest, entry));
    }
    return;
  }

  if (fs.existsSync(dest)) return;
  fs.copyFileSync(src, dest);
}

copyMissing(templateRoot, targetRoot);
console.log(`[init-knowledge-base] initialized: ${targetRoot}`);
