import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { isLoggedIn, login, start } from "weixin-agent-sdk";
import { CodexAppAgent } from "./codex-app-agent.js";
import { startCodexAppServer } from "./codex-process.js";
import { WechatRouterAgent } from "./wechat-router-agent.js";

function resolvePath(value, fallback) {
  return path.resolve(process.cwd(), value || fallback);
}

async function main() {
  const cwd = resolvePath(process.env.WECHAT_CODEX_CWD, process.cwd());
  const knowledgeRoot = resolvePath(process.env.WECHAT_CODEX_KB_CWD, path.join(process.cwd(), "..", "个人知识库"));
  const ingestTimeoutMs = Number(process.env.WECHAT_CODEX_INGEST_TIMEOUT_MS || 600_000);

  if (!fs.existsSync(knowledgeRoot)) {
    throw new Error(`knowledge root not found: ${knowledgeRoot}`);
  }

  if (!isLoggedIn()) {
    console.log("未检测到微信登录态，开始扫码登录。");
    await login();
  }

  console.log(`[bridge] workspace: ${cwd}`);
  console.log(`[bridge] knowledge workspace: ${knowledgeRoot}`);
  console.log(`[bridge] ingest timeout: ${ingestTimeoutMs}ms`);

  const codex = startCodexAppServer({});
  const normalAgent = new CodexAppAgent({ rpc: codex.rpc, cwd });
  const knowledgeAgent = new CodexAppAgent({
    rpc: codex.rpc,
    cwd: knowledgeRoot,
    turnTimeoutMs: ingestTimeoutMs,
  });
  const agent = new WechatRouterAgent({ normalAgent, knowledgeAgent, knowledgeRoot });

  const ac = new AbortController();
  const stopBridge = () => {
    console.log("\n[bridge] stopping...");
    ac.abort();
    codex.dispose();
  };
  process.once("SIGINT", stopBridge);
  process.once("SIGTERM", stopBridge);

  const bot = start(agent, {
    abortSignal: ac.signal,
    log: (message) => console.log(message),
  });

  console.log("[bridge] 微信 -> Codex bridge started.");
  console.log("[bridge] 带“入库”的微信消息会进入知识库工作区。");
  await bot.wait();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
