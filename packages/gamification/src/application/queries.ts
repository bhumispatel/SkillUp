import type { Clock } from "@skillup/shared-kernel";
import type { LessonReward, PlayerStats } from "../domain/player";
import type { PlayerRepository } from "../domain/player-repository";

/** Read side: the learner's XP, level, streak, daily goal and achievements as of now. */
export class GetPlayerStats {
  constructor(
    private readonly players: PlayerRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: { readonly learnerId: string }): Promise<PlayerStats | null> {
    const player = await this.players.findByLearnerId(input.learnerId);
    return player?.stats(this.clock.now()) ?? null;
  }
}

/** Read side: the reward granted for a specific lesson session (for the lesson-complete screen). */
export class GetLessonReward {
  constructor(private readonly players: PlayerRepository) {}

  execute(input: { readonly learnerId: string; readonly sessionId: string }): Promise<LessonReward | null> {
    return this.players.findRewardBySession(input.learnerId, input.sessionId);
  }
}
