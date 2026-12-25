import { join } from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, layer } from "@effect/vitest";
import { Effect, FileSystem } from "effect";

import { build } from "../src/build.ts";

const dist = join(import.meta.dirname, "../dist");
const answer = "onClick:()=>{!l&&!i&&a&&c(r,e.decision)}";
const button = `t={disabled:l,${answer}},n=2`;
const menu = `f(M,{disabled:l,${answer},children:n})`;

/** A small T3 client in a temporary folder. */
const setup = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "t3-shortcuts-" });
  const [client, frontend] = [join(root, "client"), join(root, "frontend")];
  yield* fs.makeDirectory(join(client, "assets"), { recursive: true });
  const write = (file: string, text: string) => fs.writeFileString(join(client, file), text);
  yield* write("index.html", '<head><script type="module" src="/assets/main.js"></script></head>');
  yield* write("assets/main.js", "main()");
  yield* write("assets/chat.js", `let ${button};${menu}`);
  return {
    write,
    build: build({ client, dist, frontend }),
    read: (file: string) => fs.readFileString(join(frontend, file)),
  };
});

layer(NodeServices.layer)("build", (it) => {
  it.effect("marks the answer buttons, and loads the shortcuts before T3", () =>
    Effect.gen(function* () {
      const t3 = yield* setup;
      yield* t3.build;
      expect(yield* t3.read("assets/chat.js")).toBe(
        `let t={disabled:l,"data-t3-shortcuts":e.decision+" "+r,${answer}},n=2;${menu}`,
      );
      const page = yield* t3.read("index.html");
      expect(page).toMatch(/^<head><script type="module" src="\/assets\/t3-shortcuts\.js">.*main\.js/);
      expect(page).toContain("t3-shortcuts.css");
      expect(yield* t3.read("assets/main.js")).toBe("main()");
      expect(yield* t3.read("assets/t3-shortcuts.js")).toContain("data-t3-shortcuts");
      expect(yield* t3.read("assets/t3-shortcuts.css")).toContain("⌘⌫");
    }),
  );

  it.effect("stops when T3 has no such button, or more than one", () =>
    Effect.gen(function* () {
      const t3 = yield* setup;
      yield* t3.write("assets/other.js", button);
      expect((yield* Effect.flip(t3.build)).message).toContain("2 matches");
      yield* t3.write("assets/other.js", "");
      yield* t3.write("assets/chat.js", "");
      expect((yield* Effect.flip(t3.build)).message).toContain("0 matches");
      expect(yield* Effect.isFailure(t3.read("index.html"))).toBe(true);
    }),
  );
});
