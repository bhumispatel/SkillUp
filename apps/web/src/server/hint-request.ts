import type { LearnerProfile } from "@skillup/identity";
import type { Exercise, HintContext } from "@skillup/learning";
import { type HintRequest, toHintLevel } from "@skillup/tutoring";

/**
 * Anti-corruption layer between Learning/Identity and Tutoring: translates their models into
 * the tutor's own HintRequest so Tutoring never depends on another context's types.
 */
export function toHintRequest(
  context: HintContext,
  profile: LearnerProfile,
  learnerInput: { readonly attempt?: string; readonly errorOutput?: string },
): HintRequest {
  return {
    learnerId: profile.id,
    ageBand: profile.ageBand,
    hintLevel: toHintLevel(context.hintLevel),
    lesson: { title: context.lessonTitle, objective: context.lessonObjective },
    exercise: {
      type: context.exercise.type,
      prompt: context.exercise.prompt,
      ...withCode(context.exercise),
      referenceAnswer: referenceAnswer(context.exercise),
      authoredHints: context.exercise.hints,
    },
    ...(learnerInput.attempt ? { learnerAttempt: learnerInput.attempt.slice(0, 4000) } : {}),
    ...(learnerInput.errorOutput ? { errorOutput: learnerInput.errorOutput.slice(0, 2000) } : {}),
  };
}

function withCode(exercise: Exercise): { code?: string } {
  switch (exercise.type) {
    case "multiple_choice":
      return exercise.code ? { code: exercise.code } : {};
    case "predict_output":
      return { code: exercise.code };
    case "code":
      return { code: [exercise.setup, exercise.starter].filter(Boolean).join("\n\n") };
    case "parsons":
      return {};
  }
}

function referenceAnswer(exercise: Exercise): string {
  switch (exercise.type) {
    case "multiple_choice":
      return exercise.options[exercise.answerIndex] ?? "";
    case "predict_output":
      return exercise.expectedOutput;
    case "parsons":
      return exercise.lines.join("\n");
    case "code":
      return exercise.solution;
  }
}
