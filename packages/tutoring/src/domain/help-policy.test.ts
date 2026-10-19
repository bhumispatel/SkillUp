import { describe, expect, it } from "vitest";
import { codeRequest, multipleChoiceRequest } from "../testing/fixtures";
import { decideHelpSource, helpCacheKey, normalizeCode } from "./help-policy";
import { authoredHelp, hasMoreHints, maxHintLevel, toHintLevel } from "./hint";

describe("decideHelpSource (cost policy)", () => {
  it("never uses AI for fixed-answer exercises", () => {
    expect(decideHelpSource(multipleChoiceRequest({ hintLevel: 4 }))).toEqual({
      useAi: false,
      reason: "fixed_answer_exercise",
    });
  });

  it("uses authored hints for the first two levels of a code exercise", () => {
    expect(decideHelpSource(codeRequest({ hintLevel: 1 }))).toMatchObject({ useAi: false, reason: "early_hint_level" });
    expect(decideHelpSource(codeRequest({ hintLevel: 2 }))).toMatchObject({ useAi: false });
    expect(decideHelpSource(codeRequest({ hintLevel: 3 }))).toEqual({ useAi: true });
  });

  it("skips AI when the learner hasn't written anything beyond the starter code", () => {
    expect(decideHelpSource(codeRequest({ learnerAttempt: "def add(a, b):\n    pass\n\n" }))).toMatchObject({
      reason: "nothing_to_diagnose",
    });
    expect(decideHelpSource(codeRequest({ learnerAttempt: "   " }))).toMatchObject({ reason: "nothing_to_diagnose" });
  });

  it("explains an error with AI only when there is an error to explain", () => {
    expect(decideHelpSource(codeRequest({ kind: "explain_error", hintLevel: 1, errorOutput: "NameError" }))).toEqual({
      useAi: true,
    });
    expect(decideHelpSource(codeRequest({ kind: "explain_error", hintLevel: 1 }))).toMatchObject({
      useAi: false,
      reason: "nothing_to_diagnose",
    });
  });
});

describe("helpCacheKey", () => {
  it("is shared across learners and whitespace-only differences", () => {
    const a = codeRequest({ learnerId: "a", learnerAttempt: "def add(a, b):\n    print(a + b)" });
    const b = codeRequest({ learnerId: "b", learnerAttempt: "def add(a, b):   \r\n\n    print(a + b)\n" });
    expect(helpCacheKey(a, "m")).toBe(helpCacheKey(b, "m"));
  });

  it("differs when anything that changes the answer differs", () => {
    const base = helpCacheKey(codeRequest(), "m");
    expect(helpCacheKey(codeRequest(), "other-model")).not.toBe(base);
    expect(helpCacheKey(codeRequest({ hintLevel: 4 }), "m")).not.toBe(base);
    expect(helpCacheKey(codeRequest({ ageBand: "adult" }), "m")).not.toBe(base);
    expect(helpCacheKey(codeRequest({ learnerAttempt: "x = 1" }), "m")).not.toBe(base);
    expect(helpCacheKey(codeRequest({ errorOutput: "TypeError" }), "m")).not.toBe(base);
  });

  it("normalises code by dropping trailing spaces and blank lines", () => {
    expect(normalizeCode("a  \r\n\n  b\n")).toBe("a\n  b");
  });
});

describe("authored help", () => {
  it("uses the authored hint for the level, or the last one available", () => {
    expect(authoredHelp(codeRequest({ hintLevel: 1 }))).toBe("Use return.");
    expect(authoredHelp(multipleChoiceRequest({ hintLevel: 4 }))).toBe("Think: print.");
    const noHints = codeRequest({ exercise: { ...codeRequest().exercise, authoredHints: [] } });
    expect(authoredHelp(noHints)).toMatch(/got this/);
  });

  it("includes the error when explaining an error without AI", () => {
    expect(authoredHelp(codeRequest({ kind: "explain_error", hintLevel: 1, errorOutput: "NameError: x" }))).toBe(
      "Python says: NameError: x\n\nUse return.",
    );
  });

  it("knows when the ladder has no new hints left", () => {
    expect(hasMoreHints(multipleChoiceRequest({ hintLevel: 1 }))).toBe(true);
    expect(hasMoreHints(multipleChoiceRequest({ hintLevel: 2 }))).toBe(false);
    expect(hasMoreHints(codeRequest({ hintLevel: 3 }))).toBe(true);
    expect(hasMoreHints(codeRequest({ hintLevel: 4 }))).toBe(false);
  });

  it("reports how many distinct hints an exercise has", () => {
    expect(maxHintLevel(multipleChoiceRequest())).toBe(2);
    expect(maxHintLevel(codeRequest())).toBe(4);
    const noHints = multipleChoiceRequest({ exercise: { ...multipleChoiceRequest().exercise, authoredHints: [] } });
    expect(maxHintLevel(noHints)).toBe(1);
  });

  it("clamps hint levels to the ladder", () => {
    expect([0, 1, 3.7, 9].map(toHintLevel)).toEqual([1, 1, 3, 4]);
  });
});
