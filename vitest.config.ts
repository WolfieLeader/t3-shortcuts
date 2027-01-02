import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "test/**/*.test.ts"],
    env: { TZ: "UTC", LC_ALL: "C" },
    sequence: { shuffle: true },
    css: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
