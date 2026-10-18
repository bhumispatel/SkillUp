import type { Result } from "@skillup/shared-kernel";
import { ok } from "@skillup/shared-kernel";
import { Player, type PlayerSettings } from "../domain/player";
import type { PlayerRepository } from "../domain/player-repository";

export interface SetUpPlayerInput extends PlayerSettings {
  readonly learnerId: string;
}

/** Creates the learner's player, or updates its settings if it already exists (idempotent). */
export class SetUpPlayer {
  constructor(private readonly players: PlayerRepository) {}

  async execute(input: SetUpPlayerInput): Promise<Result<void>> {
    const settings: PlayerSettings = { timeZone: input.timeZone, dailyGoalMinutes: input.dailyGoalMinutes };
    const existing = await this.players.findByLearnerId(input.learnerId);

    if (existing) {
      const changed = existing.changeSettings(settings);
      if (!changed.ok) return changed;
      await this.players.save(existing);
      return ok(undefined);
    }

    const created = Player.create(input.learnerId, settings);
    if (!created.ok) return created;
    await this.players.save(created.value);
    return ok(undefined);
  }
}
