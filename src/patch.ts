// Adds the shortcuts to T3's web client.
import { Console, Effect, FileSystem, Path } from "effect";

import { T3Changed } from "./errors.ts";

export const script = "t3-shortcuts.js";
export const styles = "t3-shortcuts.css";

/**
 * What T3's Approve and Decline buttons do: `onClick: () => { if (…) respond(requestId, option.decision) }`.
 * T3 minifies names, so they can be anything. The answers in the menu next to the buttons don't end in `}}`.
 */
const answerButton = /onClick:\(\)=>\{[^{}]*\((?<request>[$\w]+),(?<option>[$\w]+)\.decision\)\}\}/g;

/**
 * What "Delete" does in T3's menu of a thread: `(x = async (target, title) => { … if (asksFirst) { … confirm([
 * title === null ? "Delete thread …`. It is this strict because a deleted thread is gone.
 */
const deleteThread =
  /(?<=\()[$\w]+=async\((?<target>[$\w]+),(?<title>[$\w]+)\)=>\{let (?<failure>[$\w]+)=[$\w]+\(\k<target>,[$\w]+\);if\(\k<failure>\)return \k<failure>;let [$\w]+=[$\w]+\(\),(?<found>[$\w]+)=(?<thread>[$\w]+)\(\k<target>\);if\([$\w]+&&[$\w]+\)\{let [$\w]+=\k<found>\?\.thread\.title\?\?\k<title>\?\?[$\w]+\(\k<target>\)\?\.title\?\?null,[$\w]+=await [$\w]+\(\(\)=>[$\w]+\.dialogs\.confirm\(\[[$\w]+\([$\w]+===null\?[$\w]+\(`Delete thread /g;

/** These matter less than the answers, so one that T3 changed is left out. */
const extras = [
  {
    name: "the key that deletes a thread",
    pattern: deleteThread,
    text: ({ thread }: Record<string, string>) =>
      `globalThis.t3ShortcutsThread=${thread},globalThis.t3ShortcutsDelete=`,
  },
];

/** The start of T3's page. The shortcuts have to load before T3, to hear a key first. */
const pageStart = /(?<=<head>)/g;

/** Finds the only file with a match, and puts `text` in front of the match. Returns all files. */
const insert = Effect.fnUntraced(function* (
  files: ReadonlyMap<string, string>,
  pattern: RegExp,
  text: (names: Record<string, string>) => string,
) {
  const matches = [...files].flatMap(([file, code]) =>
    [...code.matchAll(pattern)].map((match) => ({ file, code, match })),
  );
  const [found] = matches;
  if (found === undefined || matches.length > 1) {
    return yield* new T3Changed({ message: `${matches.length} matches for ${pattern.source}` });
  }
  const { file, code, match } = found;
  return new Map(files).set(file, `${code.slice(0, match.index)}${text(match.groups ?? {})}${code.slice(match.index)}`);
});

/** The files of T3's web client that change, and the ones that are new. */
export const patchedFiles = Effect.fn("patchedFiles")(function* (base: string, dist: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const read = Effect.fnUntraced(function* (file: string) {
    return [file, yield* fs.readFileString(path.join(base, file))] as const;
  });
  const names = (yield* fs.readDirectory(path.join(base, "assets"))).filter((name) => name.endsWith(".js"));
  const assets = new Map(
    yield* Effect.forEach(
      names.map((name) => `assets/${name}`),
      read,
      { concurrency: 16 },
    ),
  );
  const answers = yield* insert(
    assets,
    answerButton,
    ({ request, option }) => `"data-t3-shortcuts":${option}.decision+" "+${request},`,
  );
  const patched = yield* Effect.reduce(
    extras,
    () => answers,
    (files, { name, pattern, text }) =>
      insert(files, pattern, text).pipe(
        Effect.catchTag("T3Changed", ({ message }) =>
          Console.log(`Without ${name}: ${message}`).pipe(Effect.as(files)),
        ),
      ),
  );
  const page = yield* insert(
    new Map([yield* read("index.html")]),
    pageStart,
    () => `<script type="module" src="/assets/${script}"></script><link rel="stylesheet" href="/assets/${styles}">`,
  );
  return {
    ...Object.fromEntries([...patched].filter(([file, code]) => code !== assets.get(file))),
    ...Object.fromEntries(page),
    [`assets/${script}`]: yield* fs.readFileString(path.join(dist, script)),
    [`assets/${styles}`]: yield* fs.readFileString(path.join(dist, styles)),
  };
});
