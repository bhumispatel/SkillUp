import { type Clock, domainError, type EventBus, err, ok, type Result } from "@skillup/shared-kernel";
import type { LessonReward } from "../domain/player";
import type { PlayerRepository } from "../domain/player-repository";
import type { LessonPerformance } from "../domain/xp-policy";

export interface RewardLessonCompletionInput {
  readonly learnerId: string;
  readonly sessionId: string;
  readonly lessonId: string;
  readonly performance: LessonPerformance;
  readonly completedAt: Date;
}

/**
 * Awards XP, updates streak and daily goal, and unlocks achievements for a completed lesson.
 * Idempotent per session: a retried call returns the reward that was already granted.
 */
export class RewardLessonCompletion {
  constructor(
    private readonly players: PlayerRepository,
    private readonly events: EventBus,
    private readonly clock: Clock,
  ) {}

  async execute(input: RewardLessonCompletionInput): Promise<Result<LessonReward>> {
    const existingReward = await this.players.findRewardBySession(input.learnerId, input.sessionId);
    if (existingReward) return ok(existingReward);

    const player = await this.players.findByLearnerId(input.learnerId);
    if (!player) {
      return err(domainError("player_not_found", `No player for learner ${input.learnerId}.`));
    }

    // Never award in the future, even if the caller's clock is ahead.
    const now = this.clock.now();
    const completedAt = input.completedAt > now ? now : input.completedAt;

    const reward = player.rewardLesson({ ...input, completedAt });
    await this.players.save(player);
    await this.events.publish(player.pullEvents());
    return ok(reward);
  }
}
