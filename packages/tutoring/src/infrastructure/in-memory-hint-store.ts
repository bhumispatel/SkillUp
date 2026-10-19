import type { HintCache, HintLog } from "../application/ports";
import type { HintEvent } from "../domain/hint-event";

/** In-memory adapters for tests and prototyping. */

export class InMemoryHintCache implements HintCache {
  readonly entries = new Map<string, { text: string; model: string; hits: number }>();

  async get(key: string): Promise<string | null> {
    const entry = this.entries.get(key);
    if (!entry) return null;
    entry.hits += 1;
    return entry.text;
  }

  async put(key: string, text: string, model: string): Promise<void> {
    if (!this.entries.has(key)) this.entries.set(key, { text, model, hits: 0 });
  }
}

export class InMemoryHintLog implements HintLog {
  readonly events: Array<HintEvent & { helpful: boolean | null }> = [];

  async record(event: HintEvent): Promise<void> {
    this.events.push({ ...event, helpful: null });
  }

  async countAiCalls(query: { since: Date; learnerId?: string }): Promise<number> {
    return this.events.filter(
      (e) => e.source === "ai" && e.createdAt >= query.since && (!query.learnerId || e.learnerId === query.learnerId),
    ).length;
  }

  async rate(input: { hintId: string; learnerId: string; helpful: boolean }): Promise<boolean> {
    const event = this.events.find((e) => e.id === input.hintId && e.learnerId === input.learnerId);
    if (!event) return false;
    event.helpful = input.helpful;
    return true;
  }
}
