import { join } from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, layer } from "@effect/vitest";
import { Console, Effect, FileSystem, Option, PlatformError } from "effect";
import { CliError } from "effect/cli";
import { vi } from "vitest";

import { publish } from "../src/publish.ts";
import { findBase } from "../src/t3.ts";

const dist = join(import.meta.dirname, "../dist");
const answer = "onClick:()=>{!l&&!i&&a&&c(r,e.decision)}";
const button = `t={disabled:l,${answer}},n=2`;
const remove =
  "x=async(e,n)=>{let r=I(e,t);if(r)return r;let i=k(),a=W(e);if(c&&i){let r=a?.thread.title??n??B(e)?.title??null,o=await u(()=>i.dialogs.confirm([t(r===null?J(`Delete thread ";
const menu = `f(M,{disabled:l,${answer},children:n})`;

const temporaryFolder = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  return yield* fs.makeTempDirectoryScoped({ prefix: "t3-shortcuts-" });
});

/** A small T3 client in a temporary folder, and the ways to change it and to build from it. */
const setup = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* temporaryFolder;
  const [base, frontend] = [join(root, "base"), join(root, "frontends/t3-shortcuts")];
  yield* fs.makeDirectory(join(base, "assets"), { recursive: true });
  const write = (file: string, text: string) => fs.writeFileString(join(base, file), text);
  yield* write("index.html", '<head><script type="module" src="/assets/main.js"></script></head>');
  yield* write("assets/main.js", `(${remove}`);
  yield* write("assets/chat.js", `let ${button};${menu}`);
  return {
    base,
    frontend,
    write,
    build: publish({ base, dist, frontend }),
    read: (file: string) => fs.readFileString(join(frontend, file)),
  };
});

layer(NodeServices.layer)("publish", (it) => {
  it.effect("marks the answer buttons, and loads the shortcuts before T3", () =>
    Effect.gen(function* () {
      const { build, read } = yield* setup;
      expect(yield* build).toBe(true);
      expect(yield* read("assets/chat.js")).toBe(
        `let t={disabled:l,"data-t3-shortcuts":e.decision+" "+r,${answer}},n=2;${menu}`,
      );
      const page = yield* read("index.html");
      expect(page).toMatch(/^<head><script type="module" src="\/assets\/t3-shortcuts\.js">.*main\.js/);
      expect(page).toContain("t3-shortcuts.css");
      expect(yield* read("assets/main.js")).toBe(
        `(globalThis.t3ShortcutsThread=W,globalThis.t3ShortcutsDelete=${remove}`,
      );
      expect(yield* read("assets/t3-shortcuts.js")).toContain("data-t3-shortcuts");
      expect(yield* read("assets/t3-shortcuts.css")).toContain("⌘⌫");
    }),
  );

  it.effect("leaves out the key that deletes a thread, and only that, when T3 has no such code, or it is unclear", () =>
    Effect.gen(function* () {
      for (const code of ["", remove.replace("Delete thread", "Unpin thread"), `${remove}\`;(${remove}`]) {
        const { build, read, write } = yield* setup;
        yield* write("assets/main.js", `(${code}`);
        const log = vi.fn<typeof console.log>();
        expect(yield* build.pipe(Effect.provideService(Console.Console, { ...console, log }))).toBe(true);
        expect(log.mock.calls.join()).toContain("Without the key that deletes a thread: ");
        expect(yield* read("assets/main.js")).toBe(`(${code}`);
        expect(yield* read("assets/chat.js")).toContain("data-t3-shortcuts");
      }
    }),
  );

  it.effect("builds again when T3 or the usage sidebar changed, and keeps the build before it", () =>
    Effect.gen(function* () {
      const { build, read, write } = yield* setup;
      yield* build;
      for (const [file, text] of [
        ["assets/new-chunk.js", ""],
        [".sidebar-version", "one"],
        [".sidebar-version", "two"],
      ] as const) {
        const before = yield* read(".t3-shortcuts-version");
        expect(yield* build).toBe(false);
        yield* write(file, text);
        expect(yield* build).toBe(true);
        expect(yield* read(".t3-shortcuts-version")).not.toBe(before);
        expect(yield* read("../t3-shortcuts-previous/.t3-shortcuts-version")).toBe(before);
      }
    }),
  );

  it.effect("builds again for a new version of the shortcuts", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { base, build, frontend, read } = yield* setup;
      yield* build;
      const newDist = yield* temporaryFolder;
      yield* fs.copy(dist, newDist, { overwrite: true });
      yield* fs.writeFileString(join(newDist, "t3-shortcuts.css"), "/* new */");
      expect(yield* publish({ base, dist: newDist, frontend })).toBe(true);
      expect(yield* read("assets/t3-shortcuts.css")).toBe("/* new */");
    }),
  );

  it.effect("brings the current build back when the new one can't take its place", () =>
    Effect.gen(function* () {
      const { build, frontend, read, write } = yield* setup;
      yield* build;
      const current = yield* read(".t3-shortcuts-version");
      yield* write("assets/new-chunk.js", "");
      const fs = yield* FileSystem.FileSystem;
      const refused = PlatformError.systemError({ _tag: "PermissionDenied", module: "FileSystem", method: "rename" });
      const rename: typeof fs.rename = (from, to) =>
        to === frontend && from.endsWith("next") ? Effect.fail(refused) : fs.rename(from, to);
      const error = yield* Effect.flip(build.pipe(Effect.provideService(FileSystem.FileSystem, { ...fs, rename })));
      expect(error).toBe(refused);
      expect(yield* read(".t3-shortcuts-version")).toBe(current);
    }),
  );

  it.effect("keeps the current build when the usage sidebar is rebuilt during the copy", () =>
    Effect.gen(function* () {
      const { build, read, write } = yield* setup;
      yield* build;
      const current = yield* read(".t3-shortcuts-version");
      yield* write(".sidebar-version", "one");
      const fs = yield* FileSystem.FileSystem;
      const writeFile: typeof fs.writeFile = (file, data) =>
        fs.writeFile(file, data).pipe(Effect.andThen(write(".sidebar-version", "two")), Effect.orDie);
      const error = yield* Effect.flip(build.pipe(Effect.provideService(FileSystem.FileSystem, { ...fs, writeFile })));
      expect(CliError.getUserMessage(error)).toContain("changed during the build");
      expect(yield* read(".t3-shortcuts-version")).toBe(current);
    }),
  );

  it.effect("keeps the current build when T3 has no such button, or more than one", () =>
    Effect.gen(function* () {
      const { build, read, write } = yield* setup;
      yield* build;
      const current = yield* read(".t3-shortcuts-version");
      for (const [reason, code] of [
        ["T3 changed: 2 matches", `let ${button};let ${button}`],
        ["T3 changed: 0 matches", menu],
      ] as const) {
        yield* write("assets/chat.js", code);
        yield* write("assets/new-chunk.js", "");
        expect(CliError.getUserMessage(yield* Effect.flip(build))).toContain(reason);
        expect(yield* read(".t3-shortcuts-version")).toBe(current);
      }
    }),
  );

  it.effect("never replaces a folder that is not a build of ours", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { build, frontend, read } = yield* setup;
      yield* fs.makeDirectory(frontend, { recursive: true });
      yield* fs.writeFileString(join(frontend, "mine.txt"), "mine");
      expect(CliError.getUserMessage(yield* Effect.flip(build))).toContain("is not a build of t3-shortcuts");
      expect(yield* read("mine.txt")).toBe("mine");
    }),
  );
});

layer(NodeServices.layer)("findBase", (it) => {
  it.effect("is the usage sidebar's build while that is installed, and T3 itself otherwise", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const home = yield* temporaryFolder;
      vi.stubEnv("HOME", home);
      // Only T3's own executable can read T3's client, and these tests run in Node.js.
      expect(yield* findBase).toStrictEqual(Option.none());
      const program = join(home, ".local/share/t3-sidebar");
      yield* fs.makeDirectory(program, { recursive: true });
      yield* fs.writeFileString(join(program, "cli.mjs"), "");
      expect(yield* findBase).toStrictEqual(Option.some(join(home, ".t3/frontends/sidebar-usage")));
    }).pipe(Effect.ensuring(Effect.sync(() => vi.unstubAllEnvs()))),
  );
});
