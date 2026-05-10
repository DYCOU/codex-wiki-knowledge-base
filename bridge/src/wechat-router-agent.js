import fs from "node:fs";
import path from "node:path";

const KNOWLEDGE_PREFIXES = [
  /^入库[：:]/,
  /^这句话入库[：:]/,
  /^记录一下[：:]/,
  /^存到知识库[：:]/,
];

const KNOWLEDGE_NATURAL_PATTERNS = [
  /这句话入库/,
  /把[“"].+[”"]这句话入库/,
  /记录一下/,
  /存到知识库/,
  /入库\s*$/,
];

export function isKnowledgeIngestCommand(text = "") {
  const trimmed = text.trim();
  return (
    KNOWLEDGE_PREFIXES.some((pattern) => pattern.test(trimmed)) ||
    KNOWLEDGE_NATURAL_PATTERNS.some((pattern) => pattern.test(trimmed))
  );
}

export function stripKnowledgeCommand(text = "") {
  return text
    .trim()
    .replace(/^把[“"](.+)[”"]这句话入库[。！!？?，,]*\s*$/, "$1")
    .replace(/^入库[：:]\s*/, "")
    .replace(/^这句话入库[：:]\s*/, "")
    .replace(/^记录一下[：:]\s*/, "")
    .replace(/^存到知识库[：:]\s*/, "")
    .replace(/[。！!？?，,；;]?\s*完成回复已入库.*$/, "")
    .replace(/\s*这句话入库.*$/, "")
    .replace(/\s*入库\s*$/, "")
    .trim();
}

export function buildKnowledgeIngestPrompt(text = "") {
  const content = stripKnowledgeCommand(text);
  return `请使用 knowledge-ingest skill，将下面内容入库到当前工作区的个人知识库。

规则：
- 如果是短句、想法、日记片段或个人观察，放入 04_我的想法。
- 更新 01_每日记录 中今天的入库索引。
- 如果是链接但无法获得正文，不要编造内容，只保存可确认来源信息并标记“正文待补充”。
- 完成后只回复“已入库”，不要附加分类、文件路径或解释。

入库内容：

${content}`;
}

export function latestKnowledgeFileMtime(root) {
  if (!root || !fs.existsSync(root)) return 0;
  let latest = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
      latest = Math.max(latest, fs.statSync(full).mtimeMs);
    }
  };
  walk(root);
  return latest;
}

export function createKnowledgeIngestVerifier({ knowledgeRoot }) {
  return async ({ beforeMtime }) => latestKnowledgeFileMtime(knowledgeRoot) > beforeMtime;
}

export class WechatRouterAgent {
  constructor({ normalAgent, knowledgeAgent, knowledgeRoot = "", verifyKnowledgeIngest = null }) {
    this.normalAgent = normalAgent;
    this.knowledgeAgent = knowledgeAgent;
    this.knowledgeRoot = knowledgeRoot;
    this.verifyKnowledgeIngest =
      verifyKnowledgeIngest ?? createKnowledgeIngestVerifier({ knowledgeRoot });
  }

  async chat(request) {
    if (!isKnowledgeIngestCommand(request.text ?? "")) {
      return await this.normalAgent.chat(request);
    }

    const content = stripKnowledgeCommand(request.text ?? "");
    console.log(`[knowledge-ingest] routed request: ${content.slice(0, 160)}`);
    const beforeMtime = latestKnowledgeFileMtime(this.knowledgeRoot);
    await this.knowledgeAgent.chat({
      ...request,
      conversationId: `${request.conversationId}:knowledge`,
      text: buildKnowledgeIngestPrompt(request.text),
    });
    const verified = await this.verifyKnowledgeIngest({
      beforeMtime,
      originalText: request.text ?? "",
      content,
    });
    console.log(`[knowledge-ingest] verified=${verified}`);
    return { text: verified ? "已入库" : "入库失败：没有检测到知识库文件更新" };
  }
}
