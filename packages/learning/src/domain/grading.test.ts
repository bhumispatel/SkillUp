import { unwrap } from "@skillup/shared-kernel";
import { describe, expect, it } from "vitest";
import { code, mcq, parsons, predict } from "../testing/fixtures";
import { parsonsItems } from "./catalog/exercise";
import { gradeAnswer, normalizeOutput } from "./grading";

describe("gradeAnswer", () => {
  it("grades multiple choice, with targeted feedback for anticipated wrong options", () => {
    const right = unwrap(gradeAnswer(mcq, { type: "multiple_choice", choiceIndex: 1 }));
    expect(right.correct).toBe(true);
    expect(right).not.toHaveProperty("feedback");

    const wrong = unwrap(gradeAnswer(mcq, { type: "multiple_choice", choiceIndex: 0 }));
    expect(wrong).toEqual({
      correct: false,
      correctAnswer: 'print("hello")',
      explanation: mcq.explanation,
      feedback: "`echo` is a shell command.",
    });
  });

  it("grades predicted output, tolerating whitespace and accepted alternatives", () => {
    expect(unwrap(gradeAnswer(predict, { type: "predict_output", output: "  5 \n" })).correct).toBe(true);
    expect(unwrap(gradeAnswer(predict, { type: "predict_output", output: "5.0" })).correct).toBe(true);
    expect(unwrap(gradeAnswer(predict, { type: "predict_output", output: "6" }))).toMatchObject({ correct: false });
    expect(unwrap(gradeAnswer(predict, { type: "predict_output", output: "6" }))).not.toHaveProperty("feedback");
  });

  it("recognises a common mistake and explains it", () => {
    expect(unwrap(gradeAnswer(predict, { type: "predict_output", output: " 23\n" }))).toMatchObject({
      correct: false,
      feedback: "The + adds numbers; it doesn't join them.",
    });
  });

  it("grades Parsons by the text of the ordered lines and points at the first misplaced line", () => {
    const items = parsonsItems(parsons);
    const idFor = (text: string) => items.find((i) => i.text === text)?.id ?? "";
    const [first, second, third] = parsons.lines.map(idFor) as [string, string, string];

    expect(unwrap(gradeAnswer(parsons, { type: "parsons", order: [first, second, third] })).correct).toBe(true);
    expect(unwrap(gradeAnswer(parsons, { type: "parsons", order: [third, second, first] }))).toMatchObject({
      correct: false,
    });
    expect(unwrap(gradeAnswer(parsons, { type: "parsons", order: [third, second, first] }))).not.toHaveProperty(
      "feedback",
    );
    expect(unwrap(gradeAnswer(parsons, { type: "parsons", order: [first, third, second] }))).toMatchObject({
      feedback: "Line 1 is in the right place, but line 2 isn't yet.",
    });
    expect(unwrap(gradeAnswer(parsons, { type: "parsons", order: [first, second] })).correct).toBe(false);
    expect(unwrap(gradeAnswer(parsons, { type: "parsons", order: ["bogus", second, third] })).correct).toBe(false);
  });

  it("grades code by the reported test result", () => {
    expect(unwrap(gradeAnswer(code, { type: "code", code: "x", testsPassed: true })).correct).toBe(true);
    expect(unwrap(gradeAnswer(code, { type: "code", code: "x", testsPassed: false }))).toMatchObject({
      correct: false,
      feedback: expect.stringContaining("Run them"),
    });
    expect(unwrap(gradeAnswer(code, { type: "code", code: "   ", testsPassed: true })).correct).toBe(false);
  });

  it("rejects an answer of the wrong type", () => {
    expect(gradeAnswer(mcq, { type: "predict_output", output: "5" })).toMatchObject({
      ok: false,
      error: { code: "answer_type_mismatch" },
    });
  });
});

describe("normalizeOutput", () => {
  it("normalises line endings and trailing spaces", () => {
    expect(normalizeOutput("a  \r\nb\n\n")).toBe("a\nb");
  });
});
