import { unwrap } from "@skillup/shared-kernel";
import { describe, expect, it } from "vitest";
import { code, mcq, parsons, predict } from "../testing/fixtures";
import { parsonsItems } from "./catalog/exercise";
import { gradeAnswer, normalizeOutput } from "./grading";

describe("gradeAnswer", () => {
  it("grades multiple choice", () => {
    expect(unwrap(gradeAnswer(mcq, { type: "multiple_choice", choiceIndex: 1 })).correct).toBe(true);
    const wrong = unwrap(gradeAnswer(mcq, { type: "multiple_choice", choiceIndex: 0 }));
    expect(wrong).toEqual({ correct: false, correctAnswer: 'print("hello")', explanation: mcq.explanation });
  });

  it("grades predicted output, tolerating whitespace and accepted alternatives", () => {
    expect(unwrap(gradeAnswer(predict, { type: "predict_output", output: "  5 \n" })).correct).toBe(true);
    expect(unwrap(gradeAnswer(predict, { type: "predict_output", output: "5.0" })).correct).toBe(true);
    expect(unwrap(gradeAnswer(predict, { type: "predict_output", output: "6" })).correct).toBe(false);
  });

  it("grades Parsons by the text of the ordered lines", () => {
    const items = parsonsItems(parsons);
    const idFor = (text: string) => items.find((i) => i.text === text)?.id ?? "";
    const correctOrder = parsons.lines.map(idFor);

    expect(unwrap(gradeAnswer(parsons, { type: "parsons", order: correctOrder })).correct).toBe(true);
    expect(unwrap(gradeAnswer(parsons, { type: "parsons", order: [...correctOrder].reverse() })).correct).toBe(false);
    expect(unwrap(gradeAnswer(parsons, { type: "parsons", order: correctOrder.slice(1) })).correct).toBe(false);
    expect(unwrap(gradeAnswer(parsons, { type: "parsons", order: ["bogus", ...correctOrder.slice(1)] })).correct).toBe(
      false,
    );
  });

  it("grades code by the reported test result", () => {
    expect(unwrap(gradeAnswer(code, { type: "code", code: "x", testsPassed: true })).correct).toBe(true);
    expect(unwrap(gradeAnswer(code, { type: "code", code: "x", testsPassed: false })).correct).toBe(false);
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
