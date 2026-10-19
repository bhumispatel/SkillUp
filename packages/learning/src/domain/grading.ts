import { domainError, err, ok, type Result } from "@skillup/shared-kernel";
import { type Exercise, type ExerciseAnswer, parsonsItems } from "./catalog/exercise";

export interface Grade {
  readonly correct: boolean;
  /** Human-readable correct answer, shown when the learner gets it wrong. */
  readonly correctAnswer: string;
  readonly explanation: string;
  /**
   * Feedback about this specific wrong answer ("You picked `echo` — that's a shell command"),
   * when the content anticipates it. Cheaper and more precise than an AI explanation.
   */
  readonly feedback?: string;
}

/** Grades an answer against the full exercise definition. Runs only on the server. */
export function gradeAnswer(exercise: Exercise, answer: ExerciseAnswer): Result<Grade> {
  if (exercise.type !== answer.type) {
    return err(domainError("answer_type_mismatch", `Expected a ${exercise.type} answer.`));
  }
  const grade = (correct: boolean, correctAnswer: string, feedback?: string): Result<Grade> =>
    ok({
      correct,
      correctAnswer,
      explanation: exercise.explanation,
      ...(!correct && feedback ? { feedback } : {}),
    });

  switch (exercise.type) {
    case "multiple_choice": {
      const { choiceIndex } = answer as Extract<ExerciseAnswer, { type: "multiple_choice" }>;
      return grade(
        choiceIndex === exercise.answerIndex,
        exercise.options[exercise.answerIndex] ?? "",
        exercise.optionFeedback?.[choiceIndex],
      );
    }
    case "predict_output": {
      const { output } = answer as Extract<ExerciseAnswer, { type: "predict_output" }>;
      const given = normalizeOutput(output);
      const accepted = [exercise.expectedOutput, ...(exercise.acceptedOutputs ?? [])].map(normalizeOutput);
      const mistake = exercise.commonMistakes?.find((m) => normalizeOutput(m.output) === given);
      return grade(accepted.includes(given), exercise.expectedOutput, mistake?.feedback);
    }
    case "parsons": {
      const { order } = answer as Extract<ExerciseAnswer, { type: "parsons" }>;
      const textById = new Map(parsonsItems(exercise).map((item) => [item.id, item.text]));
      const submitted = order.map((id) => textById.get(id));
      // Compare text, not ids, so identical lines are interchangeable.
      const firstWrong = exercise.lines.findIndex((line, i) => submitted[i] !== line);
      const correct = submitted.length === exercise.lines.length && firstWrong === -1;
      const placed = firstWrong === 1 ? "Line 1 is" : `Lines 1–${firstWrong} are`;
      const feedback =
        firstWrong > 0 ? `${placed} in the right place, but line ${firstWrong + 1} isn't yet.` : undefined;
      return grade(correct, exercise.lines.join("\n"), feedback);
    }
    case "code": {
      // Tests run in the learner's browser (Pyodide); the server trusts the reported result.
      // A server-side sandbox will verify submissions for graded projects (iteration 2).
      const { code, testsPassed } = answer as Extract<ExerciseAnswer, { type: "code" }>;
      return grade(
        testsPassed && code.trim().length > 0,
        exercise.solution,
        "Your code didn't pass the tests yet. Run them to see which check fails, or ask Byte to explain the error.",
      );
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
