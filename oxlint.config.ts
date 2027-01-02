import { defineCodingKitConfig } from "coding-kit";

export default defineCodingKitConfig({
  runtime: ["node"],
  style: "effect",
  kind: "cli",
  packages: {
    // The kit's own checks, in the style that they are written in.
    scripts: { runtime: ["node"], style: "plain", schema: "none", kind: "cli" },
    // This part runs in T3's page, where an Effect runtime would only add weight.
    "src/shortcuts": { runtime: ["browser"], style: "plain", schema: "none", kind: "library" },
  },
});
