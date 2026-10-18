/** Something that happened in the domain that other parts of the system may react to. */
export interface DomainEvent<TType extends string = string, TPayload = unknown> {
  readonly type: TType;
  readonly occurredAt: Date;
  readonly payload: TPayload;
}

export const createEvent = <TType extends string, TPayload>(
  type: TType,
  payload: TPayload,
  occurredAt: Date,
): DomainEvent<TType, TPayload> => ({ type, payload, occurredAt });
