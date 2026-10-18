import { unwrap } from "@skillup/shared-kernel";
import { describe, expect, it } from "vitest";
import { lessonOne, mcq, predict } from "../testing/fixtures";
import { LessonSession, MAX_HINT_LEVEL } from "./lesson-session";

const now = new Date("2026-10-18T10:00:00Z");
const rightMcq = { type: "multiple_choice", choiceIndex: 1 } as const;
const wrongMcq = { type: "multiple_choice", choiceIndex: 0 } as const;
const rightPredict = { type: "predict_output", output: "5" } as const;

const start = () => LessonSession.start("s1", "learner-1", lessonOne, now);

describe("LessonSession", () => {
  it("starts with the lesson's exercises queued", () => {
    const session = start();
    expect(session.currentExerciseId()).toBe("ex-mcq");
    expect(session.completedCount()).toBe(0);
    expect(session.totalExercises()).toBe(2);
    expect(session.isOwnedBy("learner-1")).toBe(true);
    expect(session.isOwnedBy("someone-else")).toBe(false);
  });

  it("refuses to start a lesson without exercises", () => {
    expect(() => LessonSession.start("s", "l", { ...lessonOne, exercises: [] }, now)).toThrow();
  });

  it("completes after every exercise is answered correctly, building a combo", () => {
    const session = start();
    const first = unwrap(session.submitAnswer(mcq, rightMcq, now));
    expect(first).toMatchObject({ combo: 1, lessonCompleted: false, nextExerciseId: "ex-predict" });

    const second = unwrap(session.submitAnswer(predict, rightPredict, now));
    expect(second).toMatchObject({ combo: 2, lessonCompleted: true, nextExerciseId: null });
    expect(session.status).toBe("completed");

    const [event] = session.pullEvents();
    expect(event?.type).toBe("learning.LessonCompleted");
    expect(event?.payload).toMatchObject({
      sessionId: "s1",
      lessonId: "lesson-1",
      baseXp: 10,
      totalExercises: 2,
      firstTryCorrect: 2,
      maxCombo: 2,
      hintsUsed: 0,
    });
  });

  it("sends wrong answers to the back of the queue and resets the combo", () => {
    const session = start();
    const wrong = unwrap(session.submitAnswer(mcq, wrongMcq, now));
    expect(wrong).toMatchObject({ requeued: true, combo: 0, nextExerciseId: "ex-predict" });

    unwrap(session.submitAnswer(predict, rightPredict, now));
    expect(session.currentExerciseId()).toBe("ex-mcq");
    unwrap(session.submitAnswer(mcq, rightMcq, now));

    expect(session.status).toBe("completed");
    expect(session.pullEvents()[0]?.payload).toMatchObject({ firstTryCorrect: 1, maxCombo: 2 });
  });

  it("only accepts answers for the current exercise of an active session", () => {
    const session = start();
    expect(session.submitAnswer(predict, rightPredict, now)).toMatchObject({
      ok: false,
      error: { code: "not_current_exercise" },
    });
    expect(session.submitAnswer(mcq, rightPredict, now)).toMatchObject({ ok: false });

    unwrap(session.submitAnswer(mcq, rightMcq, now));
    unwrap(session.submitAnswer(predict, rightPredict, now));
    expect(session.submitAnswer(predict, rightPredict, now)).toMatchObject({
      ok: false,
      error: { code: "session_completed" },
    });
  });

  it("escalates hint levels per exercise up to the maximum and counts them", () => {
    const session = start();
    const levels = Array.from({ length: MAX_HINT_LEVEL + 1 }, () => unwrap(session.requestHint("ex-mcq")));
    expect(levels).toEqual([1, 2, 3, 4, 4]);
    expect(session.requestHint("ex-predict").ok).toBe(false);

    unwrap(session.submitAnswer(mcq, rightMcq, now));
    unwrap(session.submitAnswer(predict, rightPredict, now));
    expect(session.pullEvents()[0]?.payload).toMatchObject({ hintsUsed: 5 });
  });

  it("round-trips through a snapshot", () => {
    const session = start();
    unwrap(session.submitAnswer(mcq, wrongMcq, now));
    expect(LessonSession.restore(session.snapshot()).snapshot()).toEqual(session.snapshot());
  });
});
