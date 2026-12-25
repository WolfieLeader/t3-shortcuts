import { knipConfig } from "coding-kit";

export default knipConfig({
  entry: ["scripts/*.ts"],
  // The name of the plugin that effect-tsgo reads from tsconfig.json. It isn't a package here.
  ignoreDependencies: ["@effect/language-service"],
  // coding-kit 0.4.0 ignores generated files that this project doesn't have, and Knip gives a hint for each.
  treatConfigHintsAsErrors: false,
});
