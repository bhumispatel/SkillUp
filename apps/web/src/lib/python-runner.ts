"use client";

export interface PythonRunResult {
  readonly ok: boolean;
  /** Everything the program printed. */
  readonly output: string;
  /** A short, learner-friendly error (last lines of the traceback). */
  readonly error?: string;
}

type WorkerMessage = { type: "ready" } | { type: "result"; id: number; ok: boolean; output: string; error?: string };

const RUN_TIMEOUT_MS = 8_000;

/**
 * Talks to the Pyodide worker. Loading Python takes a few seconds the first time; after that
 * runs are fast. A run that exceeds the timeout (e.g. an infinite loop) kills and restarts the worker.
 */
class PythonRunner {
  #worker: Worker | null = null;
  #ready: Promise<void> | null = null;
  #nextId = 0;
  #pending = new Map<number, (result: PythonRunResult) => void>();

  /** Starts loading Python in the background. */
  warmUp(): Promise<void> {
    if (this.#ready) return this.#ready;
    const worker = new Worker("/workers/python-runner.js", { type: "module" });
    this.#worker = worker;
    this.#ready = new Promise<void>((resolve, reject) => {
      worker.onerror = () => reject(new Error("Python failed to load. Check your internet connection."));
      worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        const message = event.data;
        if (message.type === "ready") resolve();
        if (message.type === "result") {
          const { ok, output, error } = message;
          this.#pending.get(message.id)?.({ ok, output, ...(error ? { error: friendlyError(error) } : {}) });
          this.#pending.delete(message.id);
        }
      };
    });
    this.#ready.catch(() => this.#reset());
    return this.#ready;
  }

  async run(code: string): Promise<PythonRunResult> {
    await this.warmUp();
    const worker = this.#worker;
    if (!worker) throw new Error("Python is not available");
    const id = this.#nextId++;
    return new Promise<PythonRunResult>((resolve) => {
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        this.#reset();
        resolve({ ok: false, output: "", error: "Your code took too long to run. Is there an infinite loop?" });
      }, RUN_TIMEOUT_MS);
      this.#pending.set(id, (result) => {
        clearTimeout(timer);
        resolve(result);
      });
      worker.postMessage({ id, code });
    });
  }

  #reset(): void {
    this.#worker?.terminate();
    this.#worker = null;
    this.#ready = null;
  }
}

/**
 * Keeps the useful tail of a Python traceback, e.g. "AssertionError: total should be 15".
 * (Line numbers are dropped: hidden setup code and tests are run around the learner's code.)
 */
function friendlyError(error: string): string {
  const lines = error.trim().split("\n");
  return lines.at(-1) ?? error;
}

let runner: PythonRunner | null = null;
export const getPythonRunner = (): PythonRunner => {
  runner ??= new PythonRunner();
  return runner;
};
