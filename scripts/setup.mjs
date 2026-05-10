import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const requestedKnowledgeRoot = process.argv[2] || path.join(repoRoot, "个人知识库");
const knowledgeRoot = path.resolve(requestedKnowledgeRoot.replace(/^~(?=\/|$)/, os.homedir()));

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    stdio: "inherit",
    ...options,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("node", ["scripts/init-knowledge-base.mjs", knowledgeRoot]);
run("node", ["scripts/install-skills.mjs"]);
run("npm", ["install"], { cwd: path.join(repoRoot, "bridge") });
run("npm", ["test"], { cwd: path.join(repoRoot, "bridge") });

console.log("");
console.log("[setup] complete");
console.log(`[setup] knowledge root: ${knowledgeRoot}`);
console.log("[setup] start WeChat login with:");
console.log(`python3 skills/wechat-codex-login/scripts/reconnect_wechat_codex.py --bridge-root ${path.join(repoRoot, "bridge")} --knowledge-root ${knowledgeRoot} --workspace-root ${repoRoot}`);
