import { EventEmitter } from "node:events";
import { createInterface } from "node:readline";

export class JsonRpcClient extends EventEmitter {
  #input;
  #output;
  #nextId = 1;
  #pending = new Map();

  constructor({ input, output }) {
    super();
    this.#input = input;
    this.#output = output;

    const lines = createInterface({ input: this.#input });
    lines.on("line", (line) => this.#handleLine(line));
  }

  request(method, params) {
    const id = this.#nextId++;
    const promise = new Promise((resolve, reject) => {
      this.#pending.set(id, { resolve, reject });
    });
    this.#output.write(`${JSON.stringify({ method, id, params })}\n`);
    return promise;
  }

  #handleLine(line) {
    if (!line.trim()) return;
    let message;
    try {
      message = JSON.parse(line);
    } catch (error) {
      this.emit("error", error);
      return;
    }

    if ("id" in message && (message.result !== undefined || message.error !== undefined)) {
      const pending = this.#pending.get(message.id);
      if (!pending) return;
      this.#pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message ?? JSON.stringify(message.error)));
      else pending.resolve(message.result);
      return;
    }

    if (message.method) this.emit("notification", message);
  }
}
