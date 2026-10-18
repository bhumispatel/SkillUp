import type { DomainEvent } from "./domain-event";

/**
 * Base class for aggregate roots: the consistency boundary that records the domain events
 * produced by its behaviour until the application layer publishes them.
 */
export abstract class AggregateRoot<TEvent extends DomainEvent = DomainEvent> {
  #events: TEvent[] = [];

  protected record(event: TEvent): void {
    this.#events.push(event);
  }

  /** Returns and clears the events recorded since the last call. */
  pullEvents(): TEvent[] {
    const events = this.#events;
    this.#events = [];
    return events;
  }
}
