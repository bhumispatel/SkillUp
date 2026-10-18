import { ConcurrencyError } from "@skillup/shared-kernel";
import { type LessonReward, Player, type PlayerSnapshot } from "../domain/player";
import type { PlayerRepository } from "../domain/player-repository";

/** In-memory adapter for tests and prototyping. Stores snapshots so aggregates are never shared. */
export class InMemoryPlayerRepository implements PlayerRepository {
  readonly #players = new Map<string, PlayerSnapshot>();
  readonly #rewards = new Map<string, LessonReward>();

  async findByLearnerId(learnerId: string): Promise<Player | null> {
    const snapshot = this.#players.get(learnerId);
    return snapshot ? Player.restore(structuredClone(snapshot)) : null;
  }

  async save(player: Player): Promise<void> {
    const snapshot = player.snapshot();
    const stored = this.#players.get(player.learnerId);
    if ((stored?.version ?? 0) !== snapshot.version) {
      throw new ConcurrencyError("Player", player.learnerId);
    }
    for (const reward of player.pullPendingRewards()) {
      const key = `${reward.learnerId}:${reward.sessionId}`;
      if (this.#rewards.has(key)) throw new Error(`Duplicate reward for session ${reward.sessionId}`);
      this.#rewards.set(key, reward);
    }
    this.#players.set(player.learnerId, structuredClone({ ...snapshot, version: snapshot.version + 1 }));
  }

  async findRewardBySession(learnerId: string, sessionId: string): Promise<LessonReward | null> {
    return this.#rewards.get(`${learnerId}:${sessionId}`) ?? null;
  }
}
