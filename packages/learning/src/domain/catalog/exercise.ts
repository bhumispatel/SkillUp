/**
 * Exercises are the atoms of a lesson. Each type has a full definition (server-side, includes the
 * answer), a public view (sent to the browser, never includes the answer) and an answer shape.
 */

interface ExerciseBase {
  readonly id: string;
  readonly prompt: string;
  /** Shown after answering, right or wrong. */
  readonly explanation: string;
  /** Authored hint ladder, from gentle nudge to near-solution. */
  readonly hints: readonly string[];
}

export interface MultipleChoiceExercise extends ExerciseBase {
  readonly type: "multiple_choice";
  readonly code?: string;
  readonly options: readonly string[];
  readonly answerIndex: number;
  /** Targeted feedback for specific wrong options, keyed by option index. */
  readonly optionFeedback?: Readonly<Record<number, string>>;
}

/** A predictable wrong answer and what it reveals about the learner's thinking. */
export interface CommonMistake {
  readonly output: string;
  readonly feedback: string;
}

export interface PredictOutputExercise extends ExerciseBase {
  readonly type: "predict_output";
  readonly code: string;
  readonly expectedOutput: string;
  /** Other outputs that should also count as correct. */
  readonly acceptedOutputs?: readonly string[];
  readonly commonMistakes?: readonly CommonMistake[];
}

/** Put shuffled lines of code in the right order. */
export interface ParsonsExercise extends ExerciseBase {
  readonly type: "parsons";
  /** Lines in the correct order (indentation is part of the line). */
  readonly lines: readonly string[];
}

/** Write code that passes tests. Tests run in the browser (Pyodide). */
export interface CodeExercise extends ExerciseBase {
  readonly type: "code";
  readonly starter: string;
  readonly solution: string;
  /** Python assert statements appended to the learner's code. */
  readonly tests: string;
  /** Optional hidden Python helpers run before the learner's code (e.g. a fake LLM). */
  readonly setup?: string;
}

export type Exercise = MultipleChoiceExercise | PredictOutputExercise | ParsonsExercise | CodeExercise;
export type ExerciseType = Exercise["type"];

export type ExerciseAnswer =
  | { readonly type: "multiple_choice"; readonly choiceIndex: number }
  | { readonly type: "predict_output"; readonly output: string }
  | { readonly type: "parsons"; readonly order: readonly string[] }
  | { readonly type: "code"; readonly code: string; readonly testsPassed: boolean };

/** What the browser is allowed to see. */
export type ExerciseView =
  | {
      readonly type: "multiple_choice";
      readonly id: string;
      readonly prompt: string;
      readonly code?: string;
      readonly options: readonly string[];
    }
  | { readonly type: "predict_output"; readonly id: string; readonly prompt: string; readonly code: string }
  | {
      readonly type: "parsons";
      readonly id: string;
      readonly prompt: string;
      readonly items: ReadonlyArray<{ readonly id: string; readonly text: string }>;
    }
  | {
      readonly type: "code";
      readonly id: string;
      readonly prompt: string;
      readonly starter: string;
      readonly tests: string;
      readonly setup?: string;
    };

export function toExerciseView(exercise: Exercise): ExerciseView {
  switch (exercise.type) {
    case "multiple_choice":
      return {
        type: exercise.type,
        id: exercise.id,
        prompt: exercise.prompt,
        ...(exercise.code ? { code: exercise.code } : {}),
        options: exercise.options,
      };
    case "predict_output":
      return { type: exercise.type, id: exercise.id, prompt: exercise.prompt, code: exercise.code };
    case "parsons":
      return { type: exercise.type, id: exercise.id, prompt: exercise.prompt, items: parsonsItems(exercise) };
    case "code":
      return {
        type: exercise.type,
        id: exercise.id,
        prompt: exercise.prompt,
        starter: exercise.starter,
        tests: exercise.tests,
        ...(exercise.setup ? { setup: exercise.setup } : {}),
      };
  }
}

/**
 * Shuffled Parsons items with opaque ids. The shuffle is seeded by the exercise id so it is
 * stable across requests, and ids are display positions so they do not reveal the answer.
 */
export function parsonsItems(exercise: ParsonsExercise): Array<{ id: string; text: string }> {
  const order = seededShuffle(exercise.lines.length, exercise.id);
  return order.map((lineIndex, position) => ({ id: `p${position}`, text: exercise.lines[lineIndex] ?? "" }));
}

function seededShuffle(length: number, seed: string): number[] {
  const indices = Array.from({ length }, (_, i) => i);
  let state = fnv1a(seed);
  const random = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [indices[i], indices[j]] = [indices[j] as number, indices[i] as number];
  }
  // Never show the lines already in the correct order.
  if (length > 1 && indices.every((value, i) => value === i)) indices.push(indices.shift() as number);
  return indices;
}

function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
