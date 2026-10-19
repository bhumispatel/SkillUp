import type { LearnerProfile } from "@skillup/identity";
import type { Exercise, HintContext } from "@skillup/learning";
import { type HelpKind, type HelpRequest, toHintLevel } from "@skillup/tutoring";

/**
 * Anti-corruption layer between Learning/Identity and Tutoring: translates their models into
 * the tutor's own HelpRequest so Tutoring never depends on another context's types.
 */
export function toHelpRequest(
  context: HintContext,
  profile: LearnerProfile,
  input: {
    readonly kind: HelpKind;
    readonly sessionId: string;
    readonly attempt?: string | undefined;
    readonly errorOutput?: string | undefined;
  },
): HelpRequest {
  const { exercise } = context;
  return {
    kind: input.kind,
    learnerId: profile.id,
    sessionId: input.sessionId,
    ageBand: profile.ageBand,
    hintLevel: toHintLevel(context.hintLevel),
    lesson: { title: context.lessonTitle, objective: context.lessonObjective },
    exercise: {
      id: exercise.id,
      type: exercise.type,
      prompt: exercise.prompt,
      ...shownCode(exercise),
      ...(exercise.type === "code" ? { starter: exercise.starter } : {}),
      referenceAnswer: referenceAnswer(exercise),
      authoredHints: exercise.hints,
    },
    // Cap untrusted input so a huge paste can't inflate token costs.
    ...(input.attempt ? { learnerAttempt: input.attempt.slice(0, 4000) } : {}),
    ...(input.errorOutput ? { errorOutput: input.errorOutput.slice(0, 1000) } : {}),
  };
}

function shownCode(exercise: Exercise): { code?: string } {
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
