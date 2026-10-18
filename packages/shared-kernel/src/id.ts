/** Nominal typing so a LessonId can never be passed where a LearnerId is expected. */
export type Brand<T, TBrand extends string> = T & { readonly __brand: TBrand };

export const newId = (): string => crypto.randomUUID();
