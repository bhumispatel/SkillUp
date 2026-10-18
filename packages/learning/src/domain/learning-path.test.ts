import { describe, expect, it } from "vitest";
import { track } from "../testing/fixtures";
import { LearnerProgress } from "./learner-progress";
import { buildLearningPath, isLessonUnlocked } from "./learning-path";

const at = new Date("2026-10-18T10:00:00Z");

describe("learning path", () => {
  it("unlocks only the first lesson for a new learner", () => {
    const path = buildLearningPath(track, LearnerProgress.empty("l1"));
    const states = path.units.flatMap((u) => u.lessons.map((l) => l.state));
    expect(states).toEqual(["available", "locked", "locked"]);
    expect(path.nextLessonId).toBe("lesson-1");
    expect(path).toMatchObject({ completedCount: 0, totalCount: 3 });
  });

  it("unlocks lessons in order as they are completed, across units", () => {
    const progress = LearnerProgress.empty("l1");
    progress.recordCompletion("lesson-1", at);
    progress.recordCompletion("lesson-2", at);

    const path = buildLearningPath(track, progress);
    expect(path.units[0]?.completedCount).toBe(2);
    expect(path.units[1]?.lessons[0]?.state).toBe("available");
    expect(path.nextLessonId).toBe("lesson-3");
    expect(isLessonUnlocked(track, progress, "lesson-1")).toBe(true);
    expect(isLessonUnlocked(track, progress, "missing")).toBe(false);
  });

  it("has no next lesson once the track is finished", () => {
    const progress = LearnerProgress.empty("l1");
    for (const id of ["lesson-1", "lesson-2", "lesson-3"]) progress.recordCompletion(id, at);
    expect(buildLearningPath(track, progress)).toMatchObject({ nextLessonId: null, completedCount: 3 });
  });

  it("counts repeat completions without moving the first completion date", () => {
    const progress = LearnerProgress.empty("l1");
    progress.recordCompletion("lesson-1", at);
    const again = progress.recordCompletion("lesson-1", new Date("2026-10-19T10:00:00Z"));
    expect(again).toEqual({ lessonId: "lesson-1", firstCompletedAt: at, timesCompleted: 2 });
    expect(LearnerProgress.restore("l1", progress.completions()).isCompleted("lesson-1")).toBe(true);
  });
});
