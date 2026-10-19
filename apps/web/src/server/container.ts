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
import { GiveHelp, RateHint } from "@skillup/tutoring";
import { ClaudeHelpGenerator, DrizzleHintCache, DrizzleHintLog } from "@skillup/tutoring/infrastructure";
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

  // Tutoring: lesson hints first, cached AI answers second, fresh AI calls last and within budget.
  const generator = env.ANTHROPIC_API_KEY
    ? new ClaudeHelpGenerator({
        apiKey: env.ANTHROPIC_API_KEY,
        ...(env.TUTOR_MODEL ? { model: env.TUTOR_MODEL } : {}),
      })
    : null;
  const hintLog = new DrizzleHintLog(db);
  const tutoring = {
    giveHelp: new GiveHelp({
      generator,
      cache: new DrizzleHintCache(db),
      log: hintLog,
      budget: { perLearnerPerDay: env.TUTOR_DAILY_HINT_LIMIT, globalPerDay: env.TUTOR_GLOBAL_DAILY_AI_LIMIT },
      clock,
      newId,
    }),
    rateHint: new RateHint(hintLog),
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

// Only the database pool survives hot reloads (so dev doesn't leak connections). Use cases are
// rebuilt whenever this module is re-evaluated, so code changes take effect without a restart.
const globalForDb = globalThis as unknown as { skillupDb?: Database };
let cached: Services | null = null;

function services(): Services {
  if (!cached) {
    const env = getEnv();
    globalForDb.skillupDb ??= connectDatabase(env.DATABASE_URL).db;
    const db = globalForDb.skillupDb;
    cached = {
      container: createContainer(db),
      auth: createAuth(db, { secret: env.BETTER_AUTH_SECRET, baseURL: env.BETTER_AUTH_URL }),
    };
  }
  return cached;
}

/** Lazily created so `next build` never needs a database or secrets. */
export const getContainer = (): Container => services().container;
export const getAuth = (): Auth => services().auth;
