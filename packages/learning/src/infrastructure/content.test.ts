import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Exercise } from "../domain/catalog/exercise";
import { normalizeOutput } from "../domain/grading";
import { loadCatalog } from "./yaml-catalog-repository";

/**
 * Guards the real curriculum in /content. Beyond schema validation, it executes the authored
 * Python (when a Python interpreter is available) so broken lessons never reach learners.
 */
const contentDir = fileURLToPath(new URL("../../../../content", import.meta.url));
const catalog = await loadCatalog(contentDir);
const exercises: Exercise[] = catalog.tracks.flatMap((t) =>
  t.units.flatMap((u) => u.lessons.flatMap((l) => [...l.exercises])),
);
const ofType = <T extends Exercise["type"]>(type: T) =>
  exercises.filter((e): e is Extract<Exercise, { type: T }> => e.type === type);

const python = ["python3", "python"].find((cmd) => spawnSync(cmd, ["--version"]).status === 0);

const runPython = (code: string) => {
  const result = spawnSync(python as string, ["-"], { input: code, encoding: "utf8", timeout: 10_000 });
  return { ok: result.status === 0, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
};

const program = (...parts: Array<string | undefined>) => parts.filter(Boolean).join("\n\n");

describe("curriculum content", () => {
  it("loads and passes catalog validation", () => {
    expect(catalog.tracks.length).toBeGreaterThan(0);
    expect(exercises.length).toBeGreaterThan(0);
  });

  describe.skipIf(!python)("authored Python actually works", () => {
    it.each(ofType("code").map((e) => [e.id, e] as const))("%s: the solution passes the tests", (_id, e) => {
      const run = runPython(program(e.setup, e.solution, e.tests));
      expect(run.stderr).toBe("");
      expect(run.ok).toBe(true);
    });

    it.each(ofType("code").map((e) => [e.id, e] as const))("%s: the starter code fails the tests", (_id, e) => {
      expect(runPython(program(e.setup, e.starter, e.tests)).ok).toBe(false);
    });

    it.each(ofType("predict_output").map((e) => [e.id, e] as const))(
      "%s: the expected output is what Python prints",
      (_id, e) => {
        const run = runPython(e.code);
        expect(run.ok).toBe(true);
        expect(normalizeOutput(run.stdout)).toBe(normalizeOutput(e.expectedOutput));
      },
    );

    it.each(ofType("parsons").map((e) => [e.id, e] as const))("%s: the ordered lines are valid Python", (_id, e) => {
      const run = runPython(e.lines.join("\n"));
      expect(run.stderr).toBe("");
      expect(run.ok).toBe(true);
    });
  });
});
