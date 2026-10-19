import { unwrap } from "@skillup/shared-kernel";
import { Catalog, type Lesson, type Track } from "../domain/catalog/catalog";
import type {
  CodeExercise,
  MultipleChoiceExercise,
  ParsonsExercise,
  PredictOutputExercise,
} from "../domain/catalog/exercise";

/** Small, hand-built curriculum shared by the Learning tests. */

export const mcq: MultipleChoiceExercise = {
  id: "ex-mcq",
  type: "multiple_choice",
  prompt: "Which prints hello?",
  options: ["echo hello", 'print("hello")'],
  answerIndex: 1,
  optionFeedback: { 0: "`echo` is a shell command." },
  explanation: "print() writes to the console.",
  hints: ["Python uses a built-in function."],
};

export const predict: PredictOutputExercise = {
  id: "ex-predict",
  type: "predict_output",
  prompt: "What does this print?",
  code: "print(2 + 3)",
  expectedOutput: "5",
  acceptedOutputs: ["5.0"],
  commonMistakes: [{ output: "23", feedback: "The + adds numbers; it doesn't join them." }],
  explanation: "2 + 3 is 5.",
  hints: ["Add the numbers."],
};

export const parsons: ParsonsExercise = {
  id: "ex-parsons",
  type: "parsons",
  prompt: "Order the lines.",
  lines: ["for i in range(3):", "    print(i)", 'print("done")'],
  explanation: "The loop body is indented.",
  hints: ["Start with the loop."],
};

export const code: CodeExercise = {
  id: "ex-code",
  type: "code",
  prompt: "Write add(a, b).",
  starter: "def add(a, b):\n    pass\n",
  solution: "def add(a, b):\n    return a + b\n",
  tests: "assert add(1, 2) == 3",
  explanation: "Return the sum.",
  hints: ["Use return.", "return a + b"],
};

export const lessonOne: Lesson = {
  id: "lesson-1",
  title: "Hello",
  objective: "Print things.",
  xp: 10,
  exercises: [mcq, predict],
};

export const lessonTwo: Lesson = {
  id: "lesson-2",
  title: "Loops",
  objective: "Repeat things.",
  xp: 12,
  exercises: [parsons, code],
};

export const lessonThree: Lesson = {
  id: "lesson-3",
  title: "Next unit",
  objective: "More.",
  xp: 10,
  exercises: [{ ...mcq, id: "ex-mcq-3" }],
};

export const track: Track = {
  id: "track-1",
  title: "Test Track",
  description: "For tests.",
  units: [
    { id: "unit-1", title: "Unit 1", description: "Basics", lessons: [lessonOne, lessonTwo] },
    { id: "unit-2", title: "Unit 2", description: "More", lessons: [lessonThree] },
  ],
};

export const buildCatalog = (): Catalog => unwrap(Catalog.create([track]));
