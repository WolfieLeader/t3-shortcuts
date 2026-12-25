import { defineConfig } from "tsdown";

export default defineConfig([
  {
    entry: ["src/cli.ts"],
    target: "node22",
    minify: true,
    // Everything is in the file, so npx downloads one small package and nothing else.
    deps: { onlyImport: [], onlyBundle: ["effect", "@effect/platform-node", "@effect/platform-node-shared"] },
    // Effect's license asks for a copy of it next to its code.
    copy: [{ from: "node_modules/effect/LICENSE", to: "dist", rename: "effect.LICENSE" }],
    publint: { strict: true },
    failOnWarn: true,
  },
  {
    entry: { "t3-shortcuts": "src/shortcuts/index.ts" },
    platform: "browser",
    target: "es2024",
    dts: false,
    deps: { onlyBundle: [] },
    copy: [{ from: "src/shortcuts/answer.css", to: "dist", rename: "t3-shortcuts.css" }],
    failOnWarn: true,
  },
]);
