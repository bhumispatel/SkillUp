import type { HelpRequest } from "../domain/hint";

/** A learner stuck on a code exercise, shared by the Tutoring tests. */
export const codeRequest = (overrides: Partial<HelpRequest> = {}): HelpRequest => ({
  kind: "hint",
  learnerId: "learner-1",
  sessionId: "session-1",
  ageBand: "teen",
  hintLevel: 3,
  lesson: { title: "Functions", objective: "Write functions" },
  exercise: {
    id: "ex-add",
    type: "code",
    prompt: "Write add(a, b)",
    code: "def add(a, b):\n    pass",
    starter: "def add(a, b):\n    pass",
    referenceAnswer: "def add(a, b):\n    return a + b",
    authoredHints: ["Use return.", "Add the parameters.", "return a + b"],
  },
  learnerAttempt: "def add(a, b):\n    print(a + b)",
  ...overrides,
});

export const multipleChoiceRequest = (overrides: Partial<HelpRequest> = {}): HelpRequest =>
  codeRequest({
    exercise: {
      id: "ex-mcq",
      type: "multiple_choice",
      prompt: "Which prints hello?",
      referenceAnswer: 'print("hello")',
      authoredHints: ["It's a built-in function.", "Think: print."],
    },
    learnerAttempt: "echo hello",
    hintLevel: 1,
    ...overrides,
  });
