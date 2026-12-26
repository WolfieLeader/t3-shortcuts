// Lists the `ask` rules in Claude Code's settings. A command that matches one asks in every mode, also in Full access:
// https://code.claude.com/docs/en/permission-modes#actions-no-mode-auto-approves
import { homedir } from "node:os";
import process from "node:process";

import { Array, Config, Console, Effect, FileSystem, Option, Path, Predicate, Schema } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

/**
 * Where an organization puts its settings:
 * https://code.claude.com/docs/en/managed-settings#where-each-mechanism-stores-the-policy
 */
export const managedFolder =
  process.platform === "darwin" ? "/Library/Application Support/ClaudeCode" : "/etc/claude-code";

interface Folders {
  /** The folder that Claude works in. */
  readonly project: string;
  readonly managed: string;
}

/** These files can hold tokens, so a schema has only the fields that we need. Decoding drops the rest. */
const ClaudeSettings = Schema.fromJsonString(
  Schema.Struct({
    // Claude skips a rule that isn't text, and keeps the others.
    permissions: Schema.optionalKey(Schema.Struct({ ask: Schema.optionalKey(Schema.Array(Schema.Unknown)) })),
  }),
);

const T3Settings = Schema.fromJsonString(
  Schema.Struct({
    providerInstances: Schema.optionalKey(
      Schema.Record(
        Schema.String,
        Schema.Struct({
          driver: Schema.String,
          config: Schema.optionalKey(Schema.Struct({ homePath: Schema.optionalKey(Schema.String) })),
        }),
      ),
    ),
  }),
);

/** The text comes from files, and a control character in it could change what the terminal shows. */
const visible = (text: string) => text.replaceAll(/[\p{Cc}\p{Cf}]/gu, "�");

const shown = (file: string) => visible(file.startsWith(`${homedir()}/`) ? `~${file.slice(homedir().length)}` : file);

/** What the schema takes from a file, or none without the file. A broken one gives one line, never its content. */
const read = <A>(file: string, schema: Schema.Codec<A, string>) =>
  FileSystem.FileSystem.pipe(
    Effect.flatMap((fs) => fs.readFileString(file)),
    Effect.flatMap(Schema.decodeEffect(schema)),
    Effect.map(Option.some),
    Effect.catchReason("PlatformError", "NotFound", () => Effect.succeedNone),
    Effect.catchTag(["PlatformError", "SchemaError"], () =>
      Effect.as(Console.log(`Can't read ${shown(file)}. Is it valid JSON?`), Option.none<A>()),
    ),
  );

/** Claude's own folder, and the one that each account in T3 can have: "CLAUDE_CONFIG_DIR path" in its settings. */
const claudeHomes = Effect.gen(function* () {
  const path = yield* Path.Path;
  const chosen = yield* Config.NonEmptyString("CLAUDE_CONFIG_DIR").pipe(Config.option);
  const t3 = yield* read(path.join(homedir(), ".t3/userdata/settings.json"), T3Settings);
  const accounts = Object.values(Option.getOrUndefined(t3)?.providerInstances ?? {})
    .filter(({ driver }) => driver === "claudeAgent")
    .map(({ config }) => config?.homePath ?? "")
    .filter((home) => home !== "")
    // T3 also reads a `~` here.
    .map((home) => home.replace(/^~(?=\/|$)/, () => homedir()));
  return [Option.getOrElse(chosen, () => path.join(homedir(), ".claude")), ...accounts].map((home) =>
    path.resolve(home),
  );
});

/**
 * Claude keeps a project's local settings in the main checkout, also for a worktree. Before 2.1.211 they were in the
 * folder that it works in, and it still reads those:
 * https://code.claude.com/docs/en/settings#where-claude-code-keeps-the-local-file-in-a-git-repository
 */
const localFolders = Effect.fnUntraced(function* (project: string) {
  const path = yield* Path.Path;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const args = ["rev-parse", "--path-format=absolute", "--show-toplevel", "--git-common-dir"];
  const [root = project, shared = ""] = yield* spawner
    .lines(ChildProcess.make("git", args, { cwd: project, stderr: "ignore" }))
    .pipe(Effect.orElseSucceed((): string[] => []));
  // A submodule and a worktree of a bare repository have no main checkout.
  const checkout = path.basename(shared) === ".git" ? path.dirname(shared) : root;
  return checkout === homedir() ? [project] : [checkout, project];
});

/** The parts of an organization's settings, which Claude reads by name. */
const managedParts = Effect.fnUntraced(function* (managed: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const folder = path.join(managed, "managed-settings.d");
  const names = yield* fs
    .readDirectory(folder)
    .pipe(Effect.catchReason("PlatformError", "NotFound", () => Effect.succeed<string[]>([])));
  return names
    .filter((name) => /^[^.].*\.json$/.test(name))
    .toSorted()
    .map((name) => path.join(folder, name));
});

/** In the order of https://code.claude.com/docs/en/settings#settings-files-and-who-they-affect */
const settingsFiles = Effect.fnUntraced(function* ({ project, managed }: Folders) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const homes = yield* claudeHomes;
  const locals = yield* localFolders(project);
  const files = [
    ...homes.map((home) => path.join(home, "settings.json")),
    path.join(project, ".claude/settings.json"),
    ...locals.map((folder) => path.join(folder, ".claude/settings.local.json")),
    // Claude's copy of what an organization sets on claude.ai.
    ...homes.map((home) => path.join(home, "remote-settings.json")),
    path.join(managed, "managed-settings.json"),
    ...(yield* managedParts(managed)),
  ];
  // Accounts can share one file through links.
  const found = yield* Effect.forEach(files, (file) =>
    fs.realPath(file).pipe(
      Effect.orElseSucceed(() => file),
      Effect.map((real) => ({ file, real })),
    ),
  );
  return Array.dedupeWith(found, (one, other) => one.real === other.real).map(({ file }) => file);
});

/** Prints each file that has `ask` rules, and nothing from it but the rules. */
export const listRules = Effect.fn("listRules")(function* (folders: Folders) {
  const files = yield* Effect.forEach(yield* settingsFiles(folders), (file) =>
    Effect.map(read(file, ClaudeSettings), (settings) => ({
      file,
      rules: (Option.getOrUndefined(settings)?.permissions?.ask ?? []).filter(Predicate.isString),
    })),
  );
  const found = files.filter(({ rules }) => rules.length > 0);
  if (found.length === 0) {
    return yield* Console.log("Found no `ask` rules. Claude still has a few safety checks of its own that ask.");
  }
  for (const { file, rules } of found) {
    yield* Console.log(`${[shown(file), ...rules.map((rule) => `  ${visible(rule)}`)].join("\n")}\n`);
  }
  // The order of the checks: https://code.claude.com/docs/en/permissions#manage-permissions
  yield* Console.log("An `allow` rule doesn't help, because Claude checks `ask` rules first.");
  yield* Console.log("Make a rule narrower instead, such as Bash(gh release *) to Bash(gh release create *).");
});
