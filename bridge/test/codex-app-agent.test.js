import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { CodexAppAgent } from "../src/codex-app-agent.js";

class FakeRpc extends EventEmitter {
  constructor() {
    super();
    this.calls = [];
  }

  async request(method, params) {
    this.calls.push({ method, params });
    if (method === "initialize") {
      return { userAgent: "fake", codexHome: "/tmp/codex", platformOs: "macos" };
    }
    if (method === "thread/start") {
      return {
        thread: {
          id: `thread-${this.calls.filter((call) => call.method === "thread/start").length}`,
          cwd: params.cwd,
        },
      };
    }
    if (method === "turn/start") {
      queueMicrotask(() => {
        this.emit("notification", {
          method: "item/completed",
          params: {
            threadId: params.threadId,
            item: { type: "agentMessage", text: "微信 Codex 桌面会话已收到" },
          },
        });
        this.emit("notification", {
          method: "turn/completed",
          params: { threadId: params.threadId, turn: { id: "turn-1", status: "completed" } },
        });
      });
      return { turn: { id: "turn-1", status: "inProgress" } };
    }
    throw new Error(`unexpected method ${method}`);
  }
}

test("starts a persistent Codex Desktop thread and returns the final answer", async () => {
  const rpc = new FakeRpc();
  const agent = new CodexAppAgent({ rpc, cwd: "/tmp/workspace" });

  const response = await agent.chat({ conversationId: "wechat-user-1", text: "测试" });

  assert.equal(response.text, "微信 Codex 桌面会话已收到");
  assert.deepEqual(
    rpc.calls.map((call) => call.method),
    ["initialize", "thread/start", "turn/start"],
  );
  assert.equal(rpc.calls[1].params.ephemeral, false);
  assert.deepEqual(rpc.calls[2].params.input, [
    { type: "text", text: "测试", text_elements: [] },
  ]);
});

test("reuses one Codex thread for the same WeChat conversation", async () => {
  const rpc = new FakeRpc();
  const agent = new CodexAppAgent({ rpc, cwd: "/tmp/workspace" });

  await agent.chat({ conversationId: "same-user", text: "第一条" });
  await agent.chat({ conversationId: "same-user", text: "第二条" });

  assert.equal(rpc.calls.filter((call) => call.method === "thread/start").length, 1);
  assert.equal(rpc.calls.filter((call) => call.method === "turn/start").length, 2);
});
