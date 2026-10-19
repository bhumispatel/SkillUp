import { FixedClock, InMemoryEventBus, unwrap } from "@skillup/shared-kernel";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  InMemoryCatalogRepository,
  InMemoryLearnerProgressRepository,
  InMemoryLessonSessionRepository,
} from "../infrastructure/in-memory-repositories";
import { buildCatalog } from "../testing/fixtures";
import { GetLearningPath, GetLessonSession, RequestExerciseHint, StartLesson, SubmitAnswer } from "./use-cases";

describe("Learning use cases", () => {
  const clock = new FixedClock(new Date("2026-10-18T10:00:00Z"));
  let ids = 0;
  let catalog: InMemoryCatalogRepository;
  let sessions: InMemoryLessonSessionRepository;
  let progress: InMemoryLearnerProgressRepository;
  let bus: InMemoryEventBus;
  let startLesson: StartLesson;
  let submit: SubmitAnswer;

  beforeEach(() => {
    catalog = new InMemoryCatalogRepository(buildCatalog());
    sessions = new InMemoryLessonSessionRepository();
    progress = new InMemoryLearnerProgressRepository();
    bus = new InMemoryEventBus();
    startLesson = new StartLesson(catalog, progress, sessions, clock, () => `session-${++ids}`);
    submit = new SubmitAnswer(catalog, sessions, progress, bus, clock);
  });

  const playLessonOne = async (learnerId = "l1") => {
    const session = unwrap(await startLesson.execute({ learnerId, lessonId: "lesson-1" }));
    await submit.execute({
      learnerId,
      sessionId: session.sessionId,
      exerciseId: "ex-mcq",
      answer: { type: "multiple_choice", choiceIndex: 1 },
    });
    const last = unwrap(
      await submit.execute({
        learnerId,
        sessionId: session.sessionId,
        exerciseId: "ex-predict",
        answer: { type: "predict_output", output: "5" },
      }),
    );
    return { session, last };
  };

  it("starts an unlocked lesson and shows the first exercise without its answer", async () => {
    const view = unwrap(await startLesson.execute({ learnerId: "l1", lessonId: "lesson-1" }));
    expect(view).toMatchObject({
      lesson: { id: "lesson-1", title: "Hello", unitTitle: "Unit 1" },
      status: "in_progress",
      progress: { completed: 0, total: 2 },
      exercise: { id: "ex-mcq", type: "multiple_choice" },
    });
    expect(JSON.stringify(view)).not.toContain("answerIndex");
  });

  it("resumes an unfinished session instead of starting a new one", async () => {
    const first = unwrap(await startLesson.execute({ learnerId: "l1", lessonId: "lesson-1" }));
    const second = unwrap(await startLesson.execute({ learnerId: "l1", lessonId: "lesson-1" }));
    expect(second.sessionId).toBe(first.sessionId);
  });

  it("refuses locked or unknown lessons", async () => {
    expect(await startLesson.execute({ learnerId: "l1", lessonId: "lesson-2" })).toMatchObject({
      ok: false,
      error: { code: "lesson_locked" },
    });
    expect(await startLesson.execute({ learnerId: "l1", lessonId: "nope" })).toMatchObject({
      ok: false,
      error: { code: "lesson_not_found" },
    });
  });

  it("completes a lesson: records progress, unlocks the next one and publishes LessonCompleted", async () => {
    const handler = vi.fn(async () => {});
    bus.subscribe("learning.LessonCompleted", handler);

    const { last } = await playLessonOne();

    expect(last).toMatchObject({ correct: true, lessonCompleted: true, progress: { completed: 2, total: 2 } });
    expect(last.nextExercise).toBeNull();
    expect(handler).toHaveBeenCalledOnce();
    const path = await new GetLearningPath(catalog, progress).execute({ learnerId: "l1" });
    expect(path.nextLessonId).toBe("lesson-2");
  });

  it("shows the correct answer and requeues on a wrong answer", async () => {
    const session = unwrap(await startLesson.execute({ learnerId: "l1", lessonId: "lesson-1" }));
    const result = unwrap(
      await submit.execute({
        learnerId: "l1",
        sessionId: session.sessionId,
        exerciseId: "ex-mcq",
        answer: { type: "multiple_choice", choiceIndex: 0 },
      }),
    );
    expect(result).toMatchObject({
      correct: false,
      requeued: true,
      correctAnswer: 'print("hello")',
      feedback: "`echo` is a shell command.",
    });
    expect(result.nextExercise?.id).toBe("ex-predict");
  });

  it("hides other learners' sessions", async () => {
    const session = unwrap(await startLesson.execute({ learnerId: "l1", lessonId: "lesson-1" }));
    const get = new GetLessonSession(catalog, sessions);

    expect((await get.execute({ learnerId: "l1", sessionId: session.sessionId })).ok).toBe(true);
    expect(await get.execute({ learnerId: "intruder", sessionId: session.sessionId })).toMatchObject({
      ok: false,
      error: { code: "session_not_found" },
    });
    expect(
      await submit.execute({
        learnerId: "intruder",
        sessionId: session.sessionId,
        exerciseId: "ex-mcq",
        answer: { type: "multiple_choice", choiceIndex: 1 },
      }),
    ).toMatchObject({ ok: false });
  });

  it("rejects unknown exercises and invalid answers", async () => {
    const session = unwrap(await startLesson.execute({ learnerId: "l1", lessonId: "lesson-1" }));
    const base = { learnerId: "l1", sessionId: session.sessionId };
    expect(
      await submit.execute({ ...base, exerciseId: "nope", answer: { type: "multiple_choice", choiceIndex: 1 } }),
    ).toMatchObject({ ok: false, error: { code: "exercise_not_found" } });
    expect(
      await submit.execute({ ...base, exerciseId: "ex-mcq", answer: { type: "predict_output", output: "x" } }),
    ).toMatchObject({ ok: false, error: { code: "answer_type_mismatch" } });
  });

  it("returns escalating hint context for the current exercise", async () => {
    const session = unwrap(await startLesson.execute({ learnerId: "l1", lessonId: "lesson-1" }));
    const hint = new RequestExerciseHint(catalog, sessions);
    const input = { learnerId: "l1", sessionId: session.sessionId, exerciseId: "ex-mcq" };

    expect(unwrap(await hint.execute(input))).toMatchObject({
      hintLevel: 1,
      lessonTitle: "Hello",
      exercise: { id: "ex-mcq" },
    });
    expect(unwrap(await hint.execute(input)).hintLevel).toBe(2);
    expect(await hint.execute({ ...input, exerciseId: "ex-predict" })).toMatchObject({ ok: false });
    expect(await hint.execute({ ...input, exerciseId: "nope" })).toMatchObject({ ok: false });
    expect(await hint.execute({ ...input, learnerId: "intruder" })).toMatchObject({ ok: false });
  });

  it("explains an error without climbing the hint ladder", async () => {
    const session = unwrap(await startLesson.execute({ learnerId: "l1", lessonId: "lesson-1" }));
    const hint = new RequestExerciseHint(catalog, sessions);
    const input = { learnerId: "l1", sessionId: session.sessionId, exerciseId: "ex-mcq" };

    expect(unwrap(await hint.execute({ ...input, kind: "explain_error" })).hintLevel).toBe(1);
    expect(unwrap(await hint.execute({ ...input, kind: "explain_error" })).hintLevel).toBe(1);
    expect(unwrap(await hint.execute(input)).hintLevel).toBe(1);
    expect(unwrap(await hint.execute({ ...input, kind: "explain_error" })).hintLevel).toBe(1);
    expect(unwrap(await hint.execute(input)).hintLevel).toBe(2);
    expect(await hint.execute({ ...input, exerciseId: "ex-predict", kind: "explain_error" })).toMatchObject({
      ok: false,
    });
  });
});
