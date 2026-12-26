import { execFileSync } from "node:child_process";
import { join } from "node:path";
import process from "node:process";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, layer } from "@effect/vitest";
import { ConfigProvider, Console, Effect, FileSystem } from "effect";
import { afterEach, vi } from "vitest";

import { listRules } from "../src/rules.ts";

const none = "Found no `ask` rules. Claude still has a few safety checks of its own that ask.";
const advice = [
  "An `allow` rule doesn't help, because Claude checks `ask` rules first.",
  "Make a rule narrower instead, such as Bash(gh release *) to Bash(gh release create *).",
];

const asks = (...ask: readonly unknown[]) => JSON.stringify({ permissions: { ask } });
const block = (file: string, ...rules: readonly string[]) =>
  `${[file, ...rules.map((rule) => `  ${rule}`)].join("\n")}\n`;

/** A home folder, a project in it and a managed folder, all temporary: these tests never read your own settings. */
const setup = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  // Git gives real paths, and the temporary folder of macOS is behind a link.
  const root = yield* fs.realPath(yield* fs.makeTempDirectoryScoped({ prefix: "t3-shortcuts-" }));
  const [home, project, managed] = [join(root, "home"), join(root, "home/app"), join(root, "managed")];
  yield* fs.makeDirectory(project, { recursive: true });
  vi.stubEnv("HOME", home);
  // In a git hook these name the repository that is being pushed, and the git commands of a test would change it.
  for (const name of execFileSync("git", ["rev-parse", "--local-env-vars"], { encoding: "utf8" }).trim().split("\n")) {
    vi.stubEnv(name, undefined);
  }
  // Only the folders that a test makes are repositories.
  vi.stubEnv("GIT_CEILING_DIRECTORIES", root);
  const write = Effect.fnUntraced(function* (file: string, text: string) {
    yield* fs.makeDirectory(join(root, file, ".."), { recursive: true });
    yield* fs.writeFileString(join(root, file), text);
  });
  const git = (folder: string, ...args: readonly string[]) =>
    Effect.sync(() => execFileSync("git", ["-C", join(root, folder), ...args], { stdio: "ignore" }));
  /** What the command prints when it runs in a folder. */
  const printed = (folder = "home/app", env: Record<string, string> = {}) => {
    const lines: unknown[] = [];
    const log = (line: unknown) => {
      lines.push(line);
    };
    return listRules({ project: join(root, folder), managed }).pipe(
      Effect.provideService(Console.Console, { ...console, log }),
      Effect.provideService(ConfigProvider.ConfigProvider, ConfigProvider.fromEnv({ env })),
      Effect.as(lines),
    );
  };
  return { root, write, git, printed };
});

layer(NodeServices.layer)("listRules", (it) => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.effect("lists the rules of each file, in the order of Claude's docs", () =>
    Effect.gen(function* () {
      const { root, write, printed } = yield* setup;
      yield* write("home/.claude/settings.json", asks("Bash(gh release *)", "WebFetch"));
      yield* write("home/app/.claude/settings.json", asks("Bash(git push *)"));
      yield* write("home/app/.claude/settings.local.json", asks("Read(./notes)"));
      yield* write("home/.claude/remote-settings.json", asks("Bash(a)"));
      yield* write("managed/managed-settings.json", asks("Bash(b)"));
      yield* write("managed/managed-settings.d/20-c.json", asks("Bash(d)"));
      yield* write("managed/managed-settings.d/10-b.json", asks("Bash(c)"));
      // Claude skips these two.
      yield* write("managed/managed-settings.d/.hidden.json", asks("Bash(hidden)"));
      yield* write("managed/managed-settings.d/notes.txt", asks("Bash(notes)"));
      expect(yield* printed()).toStrictEqual([
        block("~/.claude/settings.json", "Bash(gh release *)", "WebFetch"),
        block("~/app/.claude/settings.json", "Bash(git push *)"),
        block("~/app/.claude/settings.local.json", "Read(./notes)"),
        block("~/.claude/remote-settings.json", "Bash(a)"),
        block(`${root}/managed/managed-settings.json`, "Bash(b)"),
        block(`${root}/managed/managed-settings.d/10-b.json`, "Bash(c)"),
        block(`${root}/managed/managed-settings.d/20-c.json`, "Bash(d)"),
        ...advice,
      ]);
    }),
  );

  it.effect("says that there are no rules, and nothing about missing files", () =>
    Effect.gen(function* () {
      const { write, printed } = yield* setup;
      expect(yield* printed()).toStrictEqual([none]);
      yield* write("home/.claude/settings.json", JSON.stringify({ permissions: { allow: ["Bash(ls)"] } }));
      yield* write("home/app/.claude/settings.json", asks());
      yield* write("home/app/.claude/settings.local.json", "{}");
      expect(yield* printed()).toStrictEqual([none]);
    }),
  );

  it.effect("prints nothing else from a file, also when it can't read it", () =>
    Effect.gen(function* () {
      const { write, printed } = yield* setup;
      const secrets = { env: { TOKEN: "secret" }, apiKeyHelper: "secret" };
      yield* write(
        "home/.claude/settings.json",
        JSON.stringify({
          ...secrets,
          permissions: { allow: ["Bash(secret)"], deny: ["Bash(secret)"], ask: ["WebFetch"] },
        }),
      );
      yield* write("home/app/.claude/settings.json", '{ "env": { "TOKEN": "secret" }, }');
      yield* write("home/app/.claude/settings.local.json", JSON.stringify({ ...secrets, permissions: "secret" }));
      yield* write("home/.t3/userdata/settings.json", '"secret"');
      expect(yield* printed()).toStrictEqual([
        "Can't read ~/.t3/userdata/settings.json. Is it valid JSON?",
        "Can't read ~/app/.claude/settings.json. Is it valid JSON?",
        "Can't read ~/app/.claude/settings.local.json. Is it valid JSON?",
        block("~/.claude/settings.json", "WebFetch"),
        ...advice,
      ]);
    }),
  );

  it.effect("keeps the other rules when one isn't text", () =>
    Effect.gen(function* () {
      const { write, printed } = yield* setup;
      yield* write("home/.claude/settings.json", asks({ TOKEN: "secret" }, 1, null, "WebFetch"));
      expect(yield* printed()).toStrictEqual([block("~/.claude/settings.json", "WebFetch"), ...advice]);
    }),
  );

  it.effect("shows a control character instead of sending it to the terminal", () =>
    Effect.gen(function* () {
      const { write, printed } = yield* setup;
      // Clears the screen, starts a line, starts a sequence in one character, and turns the text around.
      yield* write("home/a\u001B[2J/.claude/settings.json", asks("Bash(\u001B[2Ja\r\nb\u009B2Jc\u202Ed\u007F é 🚀)"));
      expect(yield* printed("home/a\u001B[2J")).toStrictEqual([
        block("~/a�[2J/.claude/settings.json", "Bash(�[2Ja��b�2Jc�d� é 🚀)"),
        ...advice,
      ]);
    }),
  );

  it.effect("reads the folder in CLAUDE_CONFIG_DIR instead of ~/.claude", () =>
    Effect.gen(function* () {
      const { root, write, printed } = yield* setup;
      yield* write("home/.claude/settings.json", asks("Bash(unused)"));
      yield* write("home/.claude-work/settings.json", asks("Bash(work)"));
      expect(yield* printed("home/app", { CLAUDE_CONFIG_DIR: join(root, "home/.claude-work") })).toStrictEqual([
        block("~/.claude-work/settings.json", "Bash(work)"),
        ...advice,
      ]);
    }),
  );

  it.effect("reads the folder of each Claude account in T3", () =>
    Effect.gen(function* () {
      const { root, write, printed } = yield* setup;
      const account = (homePath?: string, driver = "claudeAgent") => ({
        driver,
        config: { homePath, launchArgs: "secret" },
      });
      yield* write(
        "home/.t3/userdata/settings.json",
        JSON.stringify({
          providerInstances: {
            claudeAgent: { driver: "claudeAgent" },
            empty: account(""),
            same: account("~/.claude"),
            work: account("~/.claude-work"),
            other: account(join(root, "other")),
            codex: account("~/.codex", "codex"),
          },
        }),
      );
      // An empty path is no folder of its own, and not the folder that the command runs in.
      vi.spyOn(process, "cwd").mockReturnValue(join(root, "cwd"));
      for (const folder of ["home/.claude", "home/.claude-work", "other", "home/.codex", "cwd"]) {
        yield* write(`${folder}/settings.json`, asks(`Bash(${folder})`));
      }
      expect(yield* printed()).toStrictEqual([
        block("~/.claude/settings.json", "Bash(home/.claude)"),
        block("~/.claude-work/settings.json", "Bash(home/.claude-work)"),
        block(`${root}/other/settings.json`, "Bash(other)"),
        ...advice,
      ]);
    }),
  );

  it.effect("lists a file once when accounts share it through a link", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { root, write, printed } = yield* setup;
      yield* write("home/.claude/settings.json", asks("WebFetch"));
      yield* write("home/.claude-work/notes", "");
      yield* fs.symlink(join(root, "home/.claude/settings.json"), join(root, "home/.claude-work/settings.json"));
      const providerInstances = { work: { driver: "claudeAgent", config: { homePath: "~/.claude-work" } } };
      yield* write("home/.t3/userdata/settings.json", JSON.stringify({ providerInstances }));
      expect(yield* printed()).toStrictEqual([block("~/.claude/settings.json", "WebFetch"), ...advice]);
    }),
  );

  it.effect("finds the local settings of a worktree in the main checkout, and also those of an older Claude", () =>
    Effect.gen(function* () {
      const { write, git, printed } = yield* setup;
      yield* git("home/app", "init");
      yield* git("home/app", "worktree", "add", "--orphan", "../tree");
      yield* write("home/app/.claude/settings.json", asks("Bash(main)"));
      yield* write("home/app/.claude/settings.local.json", asks("Bash(local)"));
      yield* write("home/tree/.claude/settings.json", asks("Bash(tree)"));
      yield* write("home/tree/.claude/settings.local.json", asks("Bash(older)"));
      expect(yield* printed("home/tree")).toStrictEqual([
        block("~/tree/.claude/settings.json", "Bash(tree)"),
        block("~/app/.claude/settings.local.json", "Bash(local)"),
        block("~/tree/.claude/settings.local.json", "Bash(older)"),
        ...advice,
      ]);
    }),
  );

  it.effect("finds the local settings at the root of a repository without a main checkout", () =>
    Effect.gen(function* () {
      const { write, git, printed } = yield* setup;
      yield* git("home/app", "init", "--bare");
      yield* git("home/app", "worktree", "add", "--orphan", "../tree");
      yield* write("home/tree/.claude/settings.local.json", asks("Bash(tree)"));
      yield* write("home/tree/part/file", "");
      expect(yield* printed("home/tree/part")).toStrictEqual([
        block("~/tree/.claude/settings.local.json", "Bash(tree)"),
        ...advice,
      ]);
    }),
  );

  it.effect("leaves out the local settings of the home folder when that is a repository", () =>
    Effect.gen(function* () {
      const { write, git, printed } = yield* setup;
      yield* git("home", "init");
      yield* write("home/.claude/settings.local.json", asks("Bash(home)"));
      yield* write("home/app/.claude/settings.local.json", asks("Bash(app)"));
      expect(yield* printed()).toStrictEqual([block("~/app/.claude/settings.local.json", "Bash(app)"), ...advice]);
    }),
  );

  it.effect("lists a file once when the project is the home folder", () =>
    Effect.gen(function* () {
      const { write, printed } = yield* setup;
      yield* write("home/.claude/settings.json", asks("WebFetch"));
      expect(yield* printed("home")).toStrictEqual([block("~/.claude/settings.json", "WebFetch"), ...advice]);
    }),
  );
});
