import { spawn } from "node:child_process";
import { JsonRpcClient } from "./json-rpc-client.js";

const DEFAULT_CODEX_BIN = "/Applications/Codex.app/Contents/Resources/codex";

export function startCodexAppServer({ codexPath = process.env.CODEX_BIN || DEFAULT_CODEX_BIN } = {}) {
  const child = spawn(codexPath, ["app-server", "--listen", "stdio://"], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  child.stderr.on("data", (chunk) => {
    const text = chunk.toString("utf8").trim();
    if (text) console.error(`[codex] ${text}`);
  });

  child.on("exit", (code, signal) => {
    console.error(`[codex] app-server exited code=${code} signal=${signal}`);
  });

  return {
    child,
    rpc: new JsonRpcClient({ input: child.stdout, output: child.stdin }),
    dispose() {
      child.kill();
    },
  };
}
