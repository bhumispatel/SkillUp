import { connectDatabase, type Database } from "@skillup/db";
import { GetLessonReward, GetPlayerStats, RewardLessonCompletion, SetUpPlayer } from "@skillup/gamification";
import { DrizzlePlayerRepository } from "@skillup/gamification/infrastructure";
import {
  GetLearnerProfile,
  type LearnerOnboarded,
  type LearnerPreferencesChanged,
  OnboardLearner,
  UpdatePreferences,
} from "@skillup/identity";
import { DrizzleLearnerRepository } from "@skillup/identity/infrastructure";
import {
  GetLearningPath,
  GetLessonSession,
  type LessonCompleted,
  RequestExerciseHint,
  StartLesson,
  SubmitAnswer,
} from "@skillup/learning";
import {
  DrizzleLearnerProgressRepository,
  DrizzleLessonSessionRepository,
  YamlCatalogRepository,
} from "@skillup/learning/infrastructure";
import { InMemoryEventBus, newId, systemClock } from "@skillup/shared-kernel";
import { GiveHint } from "@skillup/tutoring";
import { ClaudeHintGenerator, InMemoryHintRateLimiter } from "@skillup/tutoring/infrastructure";
import { type Auth, createAuth } from "./auth";
import { getEnv } from "./env";

/**
 * Composition root: the only place that knows every bounded context. It picks adapters,
 * builds use cases, and wires cross-context reactions to domain events.
 */
function createContainer(db: Database) {
  const env = getEnv();
  const clock = systemClock;
  const events = new InMemoryEventBus();

  // Identity
  const learners = new DrizzleLearnerRepository(db);
  const identity = {
    onboard: new OnboardLearner(learners, events, clock),
    updatePreferences: new UpdatePreferences(learners, events, clock),
    getProfile: new GetLearnerProfile(learners, clock),
  };

  // Learning
  const catalog = new YamlCatalogRepository(env.CONTENT_DIR, { cache: env.NODE_ENV === "production" });
  const sessions = new DrizzleLessonSessionRepository(db);
  const progress = new DrizzleLearnerProgressRepository(db);
  const learning = {
    getPath: new GetLearningPath(catalog, progress),
    startLesson: new StartLesson(catalog, progress, sessions, clock, newId),
    getSession: new GetLessonSession(catalog, sessions),
    submitAnswer: new SubmitAnswer(catalog, sessions, progress, events, clock),
    requestHint: new RequestExerciseHint(catalog, sessions),
  };

  // Gamification
  const players = new DrizzlePlayerRepository(db);
  const gamification = {
    setUpPlayer: new SetUpPlayer(players),
    rewardLesson: new RewardLessonCompletion(players, events, clock),
    getStats: new GetPlayerStats(players, clock),
    getLessonReward: new GetLessonReward(players),
  };

  // Tutoring
  const ai = env.ANTHROPIC_API_KEY ? new ClaudeHintGenerator(env.ANTHROPIC_API_KEY, env.TUTOR_MODEL) : null;
  const tutoring = {
    giveHint: new GiveHint(ai, new InMemoryHintRateLimiter(env.TUTOR_DAILY_HINT_LIMIT), clock),
    aiEnabled: ai !== null,
  };

  // Cross-context reactions
  const syncPlayer = async ({ payload }: LearnerOnboarded | LearnerPreferencesChanged) => {
    const result = await gamification.setUpPlayer.execute(payload);
    if (!result.ok) throw new Error(result.error.message);
  };
  events.subscribe<LearnerOnboarded>("identity.LearnerOnboarded", syncPlayer);
  events.subscribe<LearnerPreferencesChanged>("identity.LearnerPreferencesChanged", syncPlayer);
  events.subscribe<LessonCompleted>("learning.LessonCompleted", async ({ payload }) => {
    const result = await gamification.rewardLesson.execute({
      learnerId: payload.learnerId,
      sessionId: payload.sessionId,
      lessonId: payload.lessonId,
      completedAt: payload.completedAt,
      performance: {
        baseXp: payload.baseXp,
        totalExercises: payload.totalExercises,
        firstTryCorrect: payload.firstTryCorrect,
        maxCombo: payload.maxCombo,
        hintsUsed: payload.hintsUsed,
      },
    });
    if (!result.ok) throw new Error(result.error.message);
  });

  return { identity, learning, gamification, tutoring };
}

export type Container = ReturnType<typeof createContainer>;

interface Services {
  readonly container: Container;
  readonly auth: Auth;
}

// Survive hot reloads in development without opening new database pools.
const globalForServices = globalThis as unknown as { skillupServices?: Services };

function services(): Services {
  if (!globalForServices.skillupServices) {
    const env = getEnv();
    const { db } = connectDatabase(env.DATABASE_URL);
    globalForServices.skillupServices = {
      container: createContainer(db),
      auth: createAuth(db, { secret: env.BETTER_AUTH_SECRET, baseURL: env.BETTER_AUTH_URL }),
    };
  }
  return globalForServices.skillupServices;
}

/** Lazily created so `next build` never needs a database or secrets. */
export const getContainer = (): Container => services().container;
export const getAuth = (): Auth => services().auth;
