import type { DomainEvent } from "./domain-event";

export type EventHandler<TEvent extends DomainEvent = DomainEvent> = (event: TEvent) => Promise<void>;

/** Port for publishing domain events to other bounded contexts. */
export interface EventBus {
  publish(events: readonly DomainEvent[]): Promise<void>;
}

export interface Logger {
  error(message: string, meta?: Record<string, unknown>): void;
}

/**
 * Synchronous in-process event bus. Handlers run sequentially and are awaited, so a request
 * sees the effects of its own events. A failing handler is logged and does not break the
 * publisher or other handlers; handlers must therefore be idempotent.
 * Replace with a transactional outbox when contexts move to separate processes.
 */
export class InMemoryEventBus implements EventBus {
  readonly #handlers = new Map<string, EventHandler[]>();

  constructor(private readonly logger: Logger = console) {}

  subscribe<TEvent extends DomainEvent>(type: TEvent["type"], handler: EventHandler<TEvent>): void {
    const handlers = this.#handlers.get(type) ?? [];
    handlers.push(handler as EventHandler);
    this.#handlers.set(type, handlers);
  }

  async publish(events: readonly DomainEvent[]): Promise<void> {
    for (const event of events) {
      for (const handler of this.#handlers.get(event.type) ?? []) {
        try {
          await handler(event);
        } catch (error) {
          this.logger.error(`Event handler failed for ${event.type}`, { error });
        }
      }
    }
  }
}
