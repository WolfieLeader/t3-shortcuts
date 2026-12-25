// Adds the shortcuts to T3's web client.
import { Effect, FileSystem, Path } from "effect";

import { T3Changed } from "./errors.ts";

export const script = "t3-shortcuts.js";
export const styles = "t3-shortcuts.css";

/**
 * What T3's Approve and Decline buttons do: `onClick: () => { if (…) respond(requestId, option.decision) }`.
 * T3 minifies names, so they can be anything. The answers in the menu next to the buttons don't end in `}}`.
 */
const answerButton = /onClick:\(\)=>\{[^{}]*\((?<request>[$\w]+),(?<option>[$\w]+)\.decision\)\}\}/g;

/** The start of T3's page. The shortcuts have to load before T3, to hear a key first. */
const pageStart = /(?<=<head>)/g;

/** Finds the only file with a match, and puts `text` in front of the match. */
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
  return { file, code: `${code.slice(0, match.index)}${text(match.groups ?? {})}${code.slice(match.index)}` };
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
  const buttons = yield* insert(
    assets,
    answerButton,
    ({ request, option }) => `"data-t3-shortcuts":${option}.decision+" "+${request},`,
  );
  const page = yield* insert(
    new Map([yield* read("index.html")]),
    pageStart,
    () => `<script type="module" src="/assets/${script}"></script><link rel="stylesheet" href="/assets/${styles}">`,
  );
  return {
    [buttons.file]: buttons.code,
    [page.file]: page.code,
    [`assets/${script}`]: yield* fs.readFileString(path.join(dist, script)),
    [`assets/${styles}`]: yield* fs.readFileString(path.join(dist, styles)),
  };
});
