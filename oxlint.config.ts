import { defineCodingKitConfig } from "coding-kit";

export default defineCodingKitConfig({
  runtime: ["node"],
  style: "effect",
  kind: "cli",
  packages: {
    // This part runs in T3's page, where an Effect runtime would only add weight.
    "src/shortcuts": { runtime: ["browser"], style: "plain", schema: "none", kind: "library" },
  },
});
