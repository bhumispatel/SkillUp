import { describe, expect, it, vi } from "vitest";
import { createEvent } from "./domain-event";
import { InMemoryEventBus } from "./event-bus";

describe("InMemoryEventBus", () => {
  const at = new Date("2026-10-18T10:00:00Z");

  it("delivers events to every subscriber of that type, in order", async () => {
    const bus = new InMemoryEventBus();
    const calls: string[] = [];
    bus.subscribe("A", async () => {
      calls.push("a1");
    });
    bus.subscribe("A", async () => {
      calls.push("a2");
    });
    bus.subscribe("B", async () => {
      calls.push("b");
    });

    await bus.publish([createEvent("A", {}, at)]);

    expect(calls).toEqual(["a1", "a2"]);
  });

  it("keeps going when a handler fails, and logs the failure", async () => {
    const logger = { error: vi.fn() };
    const bus = new InMemoryEventBus(logger);
    const after = vi.fn(async () => {});
    bus.subscribe("A", async () => {
      throw new Error("boom");
    });
    bus.subscribe("A", after);

    await bus.publish([createEvent("A", {}, at)]);

    expect(after).toHaveBeenCalledOnce();
    expect(logger.error).toHaveBeenCalledOnce();
  });
});
