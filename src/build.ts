// Adds the shortcuts to a copy of T3's web client.
import { Data, Effect, FileSystem, Path } from "effect";

const script = "t3-shortcuts.js";
const styles = "t3-shortcuts.css";

/** T3 no longer looks the way the patch expects. */
class T3Changed extends Data.TaggedError("T3Changed")<{ readonly message: string }> {}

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
    return yield* new T3Changed({ message: `T3 changed: ${matches.length} matches for ${pattern.source}` });
  }
  const { file, code, match } = found;
  return { file, code: `${code.slice(0, match.index)}${text(match.groups ?? {})}${code.slice(match.index)}` };
});

interface Folders {
  /** T3's web client, or a build of another patch. */
  readonly client: string;
  /** Where the built shortcuts are. */
  readonly dist: string;
  /** The folder to write. */
  readonly frontend: string;
}

export const build = Effect.fn("build")(function* ({ client, dist, frontend }: Folders) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const read = Effect.fnUntraced(function* (file: string) {
    return [file, yield* fs.readFileString(path.join(client, file))] as const;
  });
  const names = (yield* fs.readDirectory(path.join(client, "assets"))).filter((name) => name.endsWith(".js"));
  const assets = new Map(
    yield* Effect.forEach(
      names.map((name) => `assets/${name}`),
      read,
      { concurrency: 16 },
    ),
  );
  const patched = [
    yield* insert(
      assets,
      answerButton,
      ({ request, option }) => `"data-t3-shortcuts":${option}.decision+" "+${request},`,
    ),
    yield* insert(
      new Map([yield* read("index.html")]),
      pageStart,
      () => `<script type="module" src="/assets/${script}"></script><link rel="stylesheet" href="/assets/${styles}">`,
    ),
  ];
  yield* fs.copy(client, frontend, { overwrite: true });
  yield* Effect.forEach(patched, ({ file, code }) => fs.writeFileString(path.join(frontend, file), code));
  yield* Effect.forEach([script, styles], (file) =>
    fs.copyFile(path.join(dist, file), path.join(frontend, "assets", file)),
  );
});
