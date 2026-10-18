import { domainError, err, ok, type Result } from "@skillup/shared-kernel";
import { type Exercise, type ExerciseAnswer, parsonsItems } from "./catalog/exercise";

export interface Grade {
  readonly correct: boolean;
  /** Human-readable correct answer, shown when the learner gets it wrong. */
  readonly correctAnswer: string;
  readonly explanation: string;
}

/** Grades an answer against the full exercise definition. Runs only on the server. */
export function gradeAnswer(exercise: Exercise, answer: ExerciseAnswer): Result<Grade> {
  if (exercise.type !== answer.type) {
    return err(domainError("answer_type_mismatch", `Expected a ${exercise.type} answer.`));
  }
  const grade = (correct: boolean, correctAnswer: string): Result<Grade> =>
    ok({ correct, correctAnswer, explanation: exercise.explanation });

  switch (exercise.type) {
    case "multiple_choice": {
      const { choiceIndex } = answer as Extract<ExerciseAnswer, { type: "multiple_choice" }>;
      return grade(choiceIndex === exercise.answerIndex, exercise.options[exercise.answerIndex] ?? "");
    }
    case "predict_output": {
      const { output } = answer as Extract<ExerciseAnswer, { type: "predict_output" }>;
      const accepted = [exercise.expectedOutput, ...(exercise.acceptedOutputs ?? [])].map(normalizeOutput);
      return grade(accepted.includes(normalizeOutput(output)), exercise.expectedOutput);
    }
    case "parsons": {
      const { order } = answer as Extract<ExerciseAnswer, { type: "parsons" }>;
      const textById = new Map(parsonsItems(exercise).map((item) => [item.id, item.text]));
      const submitted = order.map((id) => textById.get(id));
      // Compare text, not ids, so identical lines are interchangeable.
      const correct =
        submitted.length === exercise.lines.length && submitted.every((line, i) => line === exercise.lines[i]);
      return grade(correct, exercise.lines.join("\n"));
    }
    case "code": {
      // Tests run in the learner's browser (Pyodide); the server trusts the reported result.
      // A server-side sandbox will verify submissions for graded projects (iteration 2).
      const { code, testsPassed } = answer as Extract<ExerciseAnswer, { type: "code" }>;
      return grade(testsPassed && code.trim().length > 0, exercise.solution);
    }
  }
}

/** Ignores surrounding whitespace, trailing spaces on each line and line-ending style. */
export function normalizeOutput(output: string): string {
  return output
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}
