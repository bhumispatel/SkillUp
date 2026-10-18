/**
 * Architecture rules (DDD + hexagonal). `pnpm check:arch` fails the build when one is broken.
 * Contexts: identity, learning, gamification, tutoring. Layers: domain → application → infrastructure.
 */
const CONTEXTS = "(identity|learning|gamification|tutoring)";

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Circular dependencies make modules impossible to reason about in isolation.",
      from: {},
      to: { circular: true },
    },
    {
      name: "domain-is-pure",
      severity: "error",
      comment: "The domain layer may only depend on itself and the shared kernel — no frameworks, DB or other layers.",
      from: { path: "^packages/([^/]+)/src/domain/" },
      to: {
        pathNot: ["^packages/$1/src/domain/", "^packages/shared-kernel/src/"],
      },
    },
    {
      name: "application-does-not-know-infrastructure",
      severity: "error",
      comment: "Use cases talk to ports (interfaces); adapters are wired in the composition root.",
      from: { path: "^packages/([^/]+)/src/application/" },
      to: { path: "^packages/$1/src/infrastructure/" },
    },
    {
      name: "no-cross-context-imports",
      severity: "error",
      comment:
        "Bounded contexts never import each other. They integrate via events/ports wired in apps/web/src/server.",
      from: { path: `^packages/${CONTEXTS}/` },
      to: {
        path: `^packages/${CONTEXTS}/`,
        pathNot: "^packages/$1/",
      },
    },
    {
      name: "shared-kernel-is-independent",
      severity: "error",
      comment: "The shared kernel must not depend on any context or infrastructure package.",
      from: { path: "^packages/shared-kernel/" },
      to: { path: "^packages/(?!shared-kernel/)" },
    },
    {
      name: "only-composition-root-touches-infrastructure",
      severity: "error",
      comment: "UI code goes through use cases. Only apps/web/src/server/ may import context infrastructure adapters.",
      from: { path: "^apps/web/src/", pathNot: "^apps/web/src/server/" },
      to: { path: "^packages/[^/]+/src/infrastructure/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: ["\\.test\\.ts$", "/testing/", "\\.next/"] },
    tsPreCompilationDeps: true,
    combinedDependencies: true,
    tsConfig: { fileName: "tsconfig.base.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "types", "default"],
      extensions: [".ts", ".tsx", ".js", ".mjs"],
    },
  },
};
