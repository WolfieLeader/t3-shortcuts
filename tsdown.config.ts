import { defineConfig } from "tsdown";

export default defineConfig({
  entry: { "t3-shortcuts": "src/shortcuts/index.ts" },
  platform: "browser",
  target: "es2024",
  dts: false,
  deps: { onlyBundle: [] },
  copy: [{ from: "src/shortcuts/answer.css", to: "dist", rename: "t3-shortcuts.css" }],
  failOnWarn: true,
});
