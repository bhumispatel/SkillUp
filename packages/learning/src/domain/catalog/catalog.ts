import { domainError, err, ok, type Result } from "@skillup/shared-kernel";
import { normalizeOutput } from "../grading";
import type { Exercise } from "./exercise";

export interface Lesson {
  readonly id: string;
  readonly title: string;
  readonly objective: string;
  /** Base XP for completing the lesson. */
  readonly xp: number;
  readonly exercises: readonly Exercise[];
}

export interface Unit {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly lessons: readonly Lesson[];
}

export interface Track {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly units: readonly Unit[];
}

export interface LessonLocation {
  readonly track: Track;
  readonly unit: Unit;
  readonly lesson: Lesson;
}

/** The curriculum: all tracks with their units, lessons and exercises. Immutable once built. */
export class Catalog {
  readonly #lessons = new Map<string, LessonLocation>();

  private constructor(readonly tracks: readonly Track[]) {
    for (const track of tracks) {
      for (const unit of track.units) {
        for (const lesson of unit.lessons) this.#lessons.set(lesson.id, { track, unit, lesson });
      }
    }
  }

  /** Builds a catalog after checking the rules authored content must follow. */
  static create(tracks: readonly Track[]): Result<Catalog> {
    const problems = tracks.flatMap(trackProblems);
    const ids = tracks.flatMap((t) => [t.id, ...t.units.flatMap((u) => [u.id, ...u.lessons.map((l) => l.id)])]);
    const exerciseIds = tracks.flatMap((t) =>
      t.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises.map((e) => e.id))),
    );
    for (const id of duplicates([...ids, ...exerciseIds])) problems.push(`Duplicate id "${id}".`);
    if (tracks.length === 0) problems.push("The catalog has no tracks.");

    return problems.length > 0 ? err(domainError("invalid_catalog", problems.join("\n"))) : ok(new Catalog(tracks));
  }

  defaultTrack(): Track {
    const track = this.tracks[0];
    if (!track) throw new Error("Catalog has no tracks");
    return track;
  }

  track(id: string): Track | null {
    return this.tracks.find((t) => t.id === id) ?? null;
  }

  locateLesson(lessonId: string): LessonLocation | null {
    return this.#lessons.get(lessonId) ?? null;
  }

  exercise(lessonId: string, exerciseId: string): Exercise | null {
    return this.#lessons.get(lessonId)?.lesson.exercises.find((e) => e.id === exerciseId) ?? null;
  }
}

/** Lessons of a track in learning order. */
export const lessonsInOrder = (track: Track): Lesson[] => track.units.flatMap((u) => [...u.lessons]);

function trackProblems(track: Track): string[] {
  const problems: string[] = [];
  if (track.units.length === 0) problems.push(`Track "${track.id}" has no units.`);
  for (const unit of track.units) {
    if (unit.lessons.length === 0) problems.push(`Unit "${unit.id}" has no lessons.`);
    for (const lesson of unit.lessons) {
      if (lesson.exercises.length === 0) problems.push(`Lesson "${lesson.id}" has no exercises.`);
      if (!Number.isInteger(lesson.xp) || lesson.xp <= 0) problems.push(`Lesson "${lesson.id}" needs positive XP.`);
      for (const exercise of lesson.exercises) problems.push(...exerciseProblems(exercise));
    }
  }
  return problems;
}

function exerciseProblems(exercise: Exercise): string[] {
  const where = `Exercise "${exercise.id}"`;
  const problems: string[] = [];
  if (exercise.hints.length === 0) problems.push(`${where} needs at least one hint.`);
  switch (exercise.type) {
    case "multiple_choice":
      if (exercise.options.length < 2) problems.push(`${where} needs at least two options.`);
      if (exercise.answerIndex < 0 || exercise.answerIndex >= exercise.options.length) {
        problems.push(`${where} has an answerIndex outside its options.`);
      }
      for (const key of Object.keys(exercise.optionFeedback ?? {}).map(Number)) {
        if (!Number.isInteger(key) || key < 0 || key >= exercise.options.length) {
          problems.push(`${where} has feedback for option ${key}, which does not exist.`);
        } else if (key === exercise.answerIndex) {
          problems.push(`${where} has wrong-answer feedback on its correct option.`);
        }
      }
      break;
    case "predict_output": {
      const accepted = [exercise.expectedOutput, ...(exercise.acceptedOutputs ?? [])].map(normalizeOutput);
      for (const mistake of exercise.commonMistakes ?? []) {
        if (accepted.includes(normalizeOutput(mistake.output))) {
          problems.push(`${where} lists a correct output ("${mistake.output}") as a common mistake.`);
        }
      }
      break;
    }
    case "parsons":
      if (exercise.lines.length < 2) problems.push(`${where} needs at least two lines.`);
      break;
    case "code":
      break;
  }
  return problems;
}

function duplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return [...repeated];
}
