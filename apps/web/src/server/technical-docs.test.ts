import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { gamificationTables } from "@skillup/gamification/infrastructure";
import { identityTables } from "@skillup/identity/infrastructure";
import { learningTables } from "@skillup/learning/infrastructure";
import { tutoringTables } from "@skillup/tutoring/infrastructure";
import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { ENV_VARIABLES } from "./env";

/**
 * Keeps docs/TECHNICAL_OVERVIEW.md honest: every environment variable, database table, page and
 * API route that exists in code must be documented. Update the doc in the same change.
 */
const repoRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const doc = readFileSync(join(repoRoot, "docs/TECHNICAL_OVERVIEW.md"), "utf8");
const envExample = readFileSync(join(repoRoot, ".env.example"), "utf8");

const tables = [identityTables, learningTables, gamificationTables, tutoringTables]
  .flatMap((module) => Object.values(module))
  .filter((value): value is PgTable => is(value, PgTable))
  .map((table) => {
    const { schema, name } = getTableConfig(table);
    return `${schema ?? "public"}.${name}`;
  });

/** App Router files → URL paths, e.g. app/(app)/learn/page.tsx → /learn */
function appRoutes(file: "page.tsx" | "route.ts"): string[] {
  const appDir = join(repoRoot, "apps/web/src/app");
  return readdirSync(appDir, { recursive: true, encoding: "utf8" })
    .filter((path) => path.replaceAll("\\", "/").split("/").at(-1) === file)
    .map((path) => {
      const segments = relative(appDir, join(appDir, path)).replaceAll("\\", "/").split("/").slice(0, -1);
      return `/${segments.filter((s) => !(s.startsWith("(") && s.endsWith(")"))).join("/")}`;
    });
}

describe("docs/TECHNICAL_OVERVIEW.md is in sync with the code", () => {
  it.each(ENV_VARIABLES.map((name) => [name]))("documents the environment variable %s", (name) => {
    expect(doc).toContain(`\`${name}\``);
  });

  it.each(ENV_VARIABLES.filter((name) => name !== "NODE_ENV").map((name) => [name]))(
    ".env.example lists %s",
    (name) => {
      expect(envExample).toMatch(new RegExp(`^#?\\s*${name}=`, "m"));
    },
  );

  it("finds the database tables to check", () => {
    expect(tables.length).toBeGreaterThan(10);
  });

  it.each(tables.map((table) => [table]))("documents the database table %s", (table) => {
    expect(doc).toContain(`\`${table}\``);
  });

  it.each(appRoutes("route.ts").map((route) => [route]))("documents the API route %s", (route) => {
    expect(doc).toContain(route);
  });

  it.each(appRoutes("page.tsx").map((route) => [route]))("documents the page %s", (route) => {
    expect(doc).toContain(`\`${route}\``);
  });
});
