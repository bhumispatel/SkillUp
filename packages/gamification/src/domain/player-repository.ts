import type { LessonReward, Player } from "./player";

/** Port: persistence for the Player aggregate and its append-only reward ledger. */
export interface PlayerRepository {
  findByLearnerId(learnerId: string): Promise<Player | null>;
  /** Saves the player state and appends its pending rewards atomically. */
  save(player: Player): Promise<void>;
  findRewardBySession(learnerId: string, sessionId: string): Promise<LessonReward | null>;
}
