import { describe, expect, it } from "vitest";
import { buildCatalog, lessonOne, mcq, predict, track } from "../../testing/fixtures";
import { Catalog, lessonsInOrder } from "./catalog";
import { type Exercise, parsonsItems, toExerciseView } from "./exercise";

describe("Catalog", () => {
  it("locates lessons and exercises", () => {
    const catalog = buildCatalog();
    expect(catalog.defaultTrack().id).toBe("track-1");
    expect(catalog.track("track-1")?.title).toBe("Test Track");
    expect(catalog.track("missing")).toBeNull();
    expect(catalog.locateLesson("lesson-2")?.unit.id).toBe("unit-1");
    expect(catalog.locateLesson("missing")).toBeNull();
    expect(catalog.exercise("lesson-1", "ex-predict")?.type).toBe("predict_output");
    expect(catalog.exercise("lesson-1", "missing")).toBeNull();
    expect(lessonsInOrder(track).map((l) => l.id)).toEqual(["lesson-1", "lesson-2", "lesson-3"]);
  });

  it("rejects content that breaks authoring rules", () => {
    const broken = {
      ...track,
      units: [
        {
          id: "unit-1",
          title: "U",
          description: "D",
          lessons: [
            { ...lessonOne, xp: 0, exercises: [{ ...mcq, answerIndex: 5, hints: [] }] },
            { ...lessonOne, id: "empty", exercises: [] },
          ],
        },
        { id: "unit-1", title: "dup", description: "D", lessons: [] },
      ],
    };
    const result = Catalog.create([broken]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toContain("needs positive XP");
      expect(result.error.message).toContain("answerIndex outside");
      expect(result.error.message).toContain("at least one hint");
      expect(result.error.message).toContain('Lesson "empty" has no exercises');
      expect(result.error.message).toContain('Unit "unit-1" has no lessons');
      expect(result.error.message).toContain('Duplicate id "unit-1"');
    }
    expect(Catalog.create([]).ok).toBe(false);
  });

  it("rejects wrong-answer feedback that can never be shown", () => {
    const withExercises = (exercises: Exercise[]) => ({
      ...track,
      units: [{ id: "u", title: "U", description: "D", lessons: [{ ...lessonOne, exercises }] }],
    });
    const result = Catalog.create([
      withExercises([
        { ...mcq, id: "a", optionFeedback: { 1: "on the right answer", 7: "no such option" } },
        { ...predict, id: "b", commonMistakes: [{ output: " 5 ", feedback: "but 5 is correct" }] },
      ]),
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toContain("feedback on its correct option");
      expect(result.error.message).toContain("option 7, which does not exist");
      expect(result.error.message).toContain('lists a correct output (" 5 ")');
    }
  });
});

describe("exercise views", () => {
  it("never expose answers", () => {
    for (const exercise of buildCatalog()
      .defaultTrack()
      .units.flatMap((u) => u.lessons.flatMap((l) => l.exercises))) {
      const json = JSON.stringify(toExerciseView(exercise));
      expect(json).not.toMatch(/answerIndex|expectedOutput|solution|explanation|optionFeedback|commonMistakes/);
    }
  });

  it("shuffles Parsons lines deterministically and never in the solved order", () => {
    const exercise = { ...mcq, type: "parsons" as const, lines: ["a", "b"], id: "p" };
    const first = parsonsItems(exercise);
    expect(parsonsItems(exercise)).toEqual(first);
    expect(first.map((i) => i.text)).not.toEqual(["a", "b"]);
    expect(first.map((i) => i.id)).toEqual(["p0", "p1"]);
  });
});
