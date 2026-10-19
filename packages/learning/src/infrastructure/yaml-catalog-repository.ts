import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { Catalog, type Lesson, type Track } from "../domain/catalog/catalog";
import type { Exercise } from "../domain/catalog/exercise";
import type { CatalogRepository } from "../domain/repositories";

/*
 * Content-as-code: each track is a folder under content/tracks with a track.yaml and one YAML
 * file per lesson in lessons/. Files are validated with Zod, then by the Catalog's own rules.
 */

const text = z.string().trim().min(1);
const base = { id: text, prompt: text, explanation: text, hints: z.array(text).min(1) };

const exerciseSchema = z.discriminatedUnion("type", [
  z.object({
    ...base,
    type: z.literal("multiple_choice"),
    code: z.string().optional(),
    options: z.array(text).min(2),
    answer: z.number().int().min(0),
    /** Feedback for wrong options, keyed by option index: `{ 0: "…", 2: "…" }`. */
    feedback: z.record(z.string().regex(/^\d+$/, "feedback keys must be option indexes"), text).optional(),
  }),
  z.object({
    ...base,
    type: z.literal("predict_output"),
    code: text,
    expected_output: z.string(),
    accepted_outputs: z.array(z.string()).optional(),
    common_mistakes: z.array(z.object({ output: z.string(), feedback: text })).optional(),
  }),
  z.object({ ...base, type: z.literal("parsons"), lines: z.array(z.string().min(1)).min(2) }),
  z.object({
    ...base,
    type: z.literal("code"),
    starter: z.string(),
    solution: text,
    tests: text,
    setup: z.string().optional(),
  }),
]);

const lessonSchema = z.object({
  id: text,
  title: text,
  objective: text,
  xp: z.number().int().positive(),
  exercises: z.array(exerciseSchema).min(1),
});

const trackSchema = z.object({
  id: text,
  title: text,
  description: text,
  units: z.array(z.object({ id: text, title: text, description: text, lessons: z.array(text).min(1) })).min(1),
});

type ExerciseYaml = z.infer<typeof exerciseSchema>;

const toExercise = (e: ExerciseYaml): Exercise => {
  const common = { id: e.id, prompt: e.prompt, explanation: e.explanation, hints: e.hints };
  switch (e.type) {
    case "multiple_choice":
      return {
        ...common,
        type: e.type,
        options: e.options,
        answerIndex: e.answer,
        ...(e.code ? { code: e.code } : {}),
        ...(e.feedback
          ? { optionFeedback: Object.fromEntries(Object.entries(e.feedback).map(([k, v]) => [Number(k), v])) }
          : {}),
      };
    case "predict_output":
      return {
        ...common,
        type: e.type,
        code: e.code,
        expectedOutput: e.expected_output,
        ...(e.accepted_outputs ? { acceptedOutputs: e.accepted_outputs } : {}),
        ...(e.common_mistakes ? { commonMistakes: e.common_mistakes } : {}),
      };
    case "parsons":
      return { ...common, type: e.type, lines: e.lines };
    case "code":
      return {
        ...common,
        type: e.type,
        starter: e.starter,
        solution: e.solution,
        tests: e.tests,
        ...(e.setup ? { setup: e.setup } : {}),
      };
  }
};

async function readYaml<T>(file: string, schema: z.ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(parse(await readFile(file, "utf8")));
  if (!parsed.success) throw new Error(`Invalid content in ${file}:\n${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

export async function loadTrack(trackDir: string): Promise<Track> {
  const track = await readYaml(join(trackDir, "track.yaml"), trackSchema);
  const units = await Promise.all(
    track.units.map(async (unit) => {
      const lessons = await Promise.all(
        unit.lessons.map(async (lessonId): Promise<Lesson> => {
          const file = join(trackDir, "lessons", `${lessonId}.yaml`);
          const lesson = await readYaml(file, lessonSchema);
          if (lesson.id !== lessonId) throw new Error(`${file} has id "${lesson.id}", expected "${lessonId}".`);
          return { ...lesson, exercises: lesson.exercises.map(toExercise) };
        }),
      );
      return { id: unit.id, title: unit.title, description: unit.description, lessons };
    }),
  );
  return { id: track.id, title: track.title, description: track.description, units };
}

export async function loadCatalog(contentDir: string): Promise<Catalog> {
  const tracksDir = join(contentDir, "tracks");
  const entries = await readdir(tracksDir, { withFileTypes: true });
  const trackDirs = entries.filter((e) => e.isDirectory()).map((e) => join(tracksDir, e.name));
  const catalog = Catalog.create(await Promise.all(trackDirs.sort().map(loadTrack)));
  if (!catalog.ok) throw new Error(`Invalid curriculum:\n${catalog.error.message}`);
  return catalog.value;
}

export class YamlCatalogRepository implements CatalogRepository {
  #cached: Promise<Catalog> | null = null;

  /** @param cache keep the parsed catalog in memory (disable in development to see content edits live). */
  constructor(
    private readonly contentDir: string,
    private readonly options: { readonly cache: boolean } = { cache: true },
  ) {}

  load(): Promise<Catalog> {
    if (!this.options.cache) return loadCatalog(this.contentDir);
    this.#cached ??= loadCatalog(this.contentDir).catch((error: unknown) => {
      this.#cached = null;
      throw error;
    });
    return this.#cached;
  }
}
