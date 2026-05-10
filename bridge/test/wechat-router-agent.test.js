import assert from "node:assert/strict";
import test from "node:test";
import {
  WechatRouterAgent,
  buildKnowledgeIngestPrompt,
  isKnowledgeIngestCommand,
  stripKnowledgeCommand,
} from "../src/wechat-router-agent.js";

class FakeAgent {
  constructor(reply = "ok") {
    this.reply = reply;
    this.requests = [];
  }

  async chat(request) {
    this.requests.push(request);
    return { text: this.reply };
  }
}

test("detects explicit and natural WeChat knowledge ingest commands", () => {
  assert.equal(isKnowledgeIngestCommand("入库：今天看到一个好观点"), true);
  assert.equal(isKnowledgeIngestCommand("记录一下：今天先完成知识库部署"), true);
  assert.equal(isKnowledgeIngestCommand("存到知识库：这个提示词很好用"), true);
  assert.equal(isKnowledgeIngestCommand("这句话入库：接受不确定性"), true);
  assert.equal(isKnowledgeIngestCommand("把“关系里的边界感”这句话入库"), true);
  assert.equal(isKnowledgeIngestCommand("https://example.com/article入库"), true);
  assert.equal(isKnowledgeIngestCommand("我现在连接的是哪台电脑"), false);
});

test("strips WeChat command words before passing content to the ingest prompt", () => {
  assert.equal(stripKnowledgeCommand("入库：今天看到一个好观点"), "今天看到一个好观点");
  assert.equal(stripKnowledgeCommand("记录一下：今天先完成知识库部署"), "今天先完成知识库部署");
  assert.equal(stripKnowledgeCommand("把“关系里的边界感”这句话入库"), "关系里的边界感");
  assert.equal(stripKnowledgeCommand("https://example.com/article入库"), "https://example.com/article");
});

test("builds a prompt that explicitly asks Codex to use knowledge-ingest", () => {
  const prompt = buildKnowledgeIngestPrompt("入库：今天看到一个好观点");

  assert.match(prompt, /请使用 knowledge-ingest skill/);
  assert.match(prompt, /当前工作区的个人知识库/);
  assert.match(prompt, /完成后只回复“已入库”/);
  assert.match(prompt, /今天看到一个好观点/);
});

test("routes ingest commands to the knowledge agent and only replies after verification", async () => {
  const normalAgent = new FakeAgent("普通回复");
  const knowledgeAgent = new FakeAgent("已入库：04_我的想法/20260509观点.md");
  const router = new WechatRouterAgent({
    normalAgent,
    knowledgeAgent,
    verifyKnowledgeIngest: async () => true,
  });

  const response = await router.chat({
    conversationId: "wechat-user-1",
    text: "这句话入库：接受不确定性",
  });

  assert.equal(response.text, "已入库");
  assert.equal(normalAgent.requests.length, 0);
  assert.equal(knowledgeAgent.requests.length, 1);
  assert.equal(knowledgeAgent.requests[0].conversationId, "wechat-user-1:knowledge");
  assert.match(knowledgeAgent.requests[0].text, /knowledge-ingest skill/);
});

test("does not say ingested when the knowledge base files did not change", async () => {
  const normalAgent = new FakeAgent("普通回复");
  const knowledgeAgent = new FakeAgent("已入库");
  const router = new WechatRouterAgent({
    normalAgent,
    knowledgeAgent,
    verifyKnowledgeIngest: async () => false,
  });

  const response = await router.chat({
    conversationId: "wechat-user-1",
    text: "https://example.com/article入库",
  });

  assert.equal(response.text, "入库失败：没有检测到知识库文件更新");
  assert.equal(normalAgent.requests.length, 0);
  assert.equal(knowledgeAgent.requests.length, 1);
});

test("routes ordinary messages to the normal agent unchanged", async () => {
  const normalAgent = new FakeAgent("普通回复");
  const knowledgeAgent = new FakeAgent("已入库");
  const router = new WechatRouterAgent({ normalAgent, knowledgeAgent });

  const response = await router.chat({
    conversationId: "wechat-user-1",
    text: "我现在连接的是哪台电脑",
  });

  assert.equal(response.text, "普通回复");
  assert.equal(normalAgent.requests.length, 1);
  assert.equal(knowledgeAgent.requests.length, 0);
  assert.equal(normalAgent.requests[0].text, "我现在连接的是哪台电脑");
});
