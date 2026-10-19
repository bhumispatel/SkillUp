import { domainError, err, ok, type Result } from "@skillup/shared-kernel";
import type { HintLog } from "./ports";

/** Records whether a hint helped (👍/👎), to compare authored and AI help with real data. */
export class RateHint {
  constructor(private readonly log: HintLog) {}

  async execute(input: {
    readonly learnerId: string;
    readonly hintId: string;
    readonly helpful: boolean;
  }): Promise<Result<void>> {
    const rated = await this.log.rate(input);
    return rated ? ok(undefined) : err(domainError("hint_not_found", "That hint doesn't exist."));
  }
}
