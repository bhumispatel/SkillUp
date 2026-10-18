import { domainError, err, ok, type Result } from "./result";

const DAY_MS = 86_400_000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A calendar day in the learner's own time zone ("2026-10-18"). Streaks and daily goals are
 * measured in local days, so a learner in Tokyo and one in Toronto both get a fair "today".
 */
export class LocalDay {
  private constructor(readonly value: string) {}

  static of(instant: Date, timeZone: string): LocalDay {
    // en-CA formats as YYYY-MM-DD.
    const formatted = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(instant);
    return new LocalDay(formatted);
  }

  static parse(value: string): LocalDay {
    const time = Date.parse(`${value}T00:00:00Z`);
    if (!ISO_DAY.test(value) || Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== value) {
      throw new Error(`Invalid local day: ${value}`);
    }
    return new LocalDay(value);
  }

  /** Whole days from this day to `other` (positive when `other` is later). */
  daysUntil(other: LocalDay): number {
    return Math.round((Date.parse(`${other.value}T00:00:00Z`) - Date.parse(`${this.value}T00:00:00Z`)) / DAY_MS);
  }

  equals(other: LocalDay): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}

/** Validates an IANA time zone name such as "America/Toronto". */
export function validateTimeZone(timeZone: string): Result<string> {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(0);
    return ok(timeZone);
  } catch {
    return err(domainError("invalid_time_zone", `Unknown time zone "${timeZone}".`));
  }
}
