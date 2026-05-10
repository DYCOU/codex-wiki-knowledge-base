export class CodexAppAgent {
  #rpc;
  #cwd;
  #threads = new Map();
  #initialized = false;
  #turnTimeoutMs;

  constructor({ rpc, cwd, turnTimeoutMs = 120_000 }) {
    this.#rpc = rpc;
    this.#cwd = cwd;
    this.#turnTimeoutMs = turnTimeoutMs;
  }

  async chat(request) {
    await this.#ensureInitialized();
    const threadId = await this.#getThreadId(request.conversationId);
    const responseText = await this.#startTurn(threadId, request.text ?? "");
    return { text: responseText };
  }

  clearSession(conversationId) {
    this.#threads.delete(conversationId);
  }

  async #ensureInitialized() {
    if (this.#initialized) return;
    await this.#rpc.request("initialize", {
      clientInfo: { name: "wechat-codex-knowledge-bridge", version: "0.1.0" },
      capabilities: null,
    });
    this.#initialized = true;
  }

  async #getThreadId(conversationId) {
    const existing = this.#threads.get(conversationId);
    if (existing) return existing;

    const response = await this.#rpc.request("thread/start", {
      cwd: this.#cwd,
      ephemeral: false,
      serviceName: "微信 Codex",
      sessionStartSource: "startup",
    });
    const threadId = response.thread.id;
    this.#threads.set(conversationId, threadId);
    return threadId;
  }

  async #startTurn(threadId, text) {
    let finalText = "";
    let settled = false;

    return await new Promise(async (resolve, reject) => {
      const timeout = setTimeout(() => {
        cleanup();
        reject(new Error("Codex turn timed out"));
      }, this.#turnTimeoutMs);

      const cleanup = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this.#rpc.off("notification", onNotification);
      };

      const onNotification = (message) => {
        const params = message.params ?? {};
        if (params.threadId !== threadId) return;

        if (message.method === "item/completed" && params.item?.type === "agentMessage") {
          finalText = params.item.text ?? finalText;
        }

        if (message.method === "turn/completed") {
          cleanup();
          resolve(finalText);
        }
      };

      this.#rpc.on("notification", onNotification);

      try {
        await this.#rpc.request("turn/start", {
          threadId,
          input: [{ type: "text", text, text_elements: [] }],
        });
      } catch (error) {
        cleanup();
        reject(error);
      }
    });
  }
}
