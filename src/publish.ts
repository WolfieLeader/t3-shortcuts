// Writes the patched client to the folder that T3 loads.
import { createHash } from "node:crypto";

import { Effect, FileSystem, Option, Path } from "effect";

import { NeedsYou, NotReady } from "./errors.ts";
import { patchedFiles, script, styles } from "./patch.ts";

/** Marks a folder as ours, and says what it was built from. */
const marker = ".t3-shortcuts-version";

/** The same in a build of T3 Usage Sidebar. */
const sidebarMarker = ".sidebar-version";

interface Folders {
  /** T3's web client, or a build of it by T3 Usage Sidebar. */
  readonly base: string;
  /** Where the built shortcuts and this program are. */
  readonly dist: string;
  /** The folder that T3 loads. */
  readonly frontend: string;
}

/** The version in a build of ours, or none if there is no folder. Another folder is never replaced. */
const versionIn = Effect.fnUntraced(function* (folder: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  if (!(yield* fs.exists(folder))) return Option.none<string>();
  const file = path.join(folder, marker);
  if (!(yield* fs.exists(file))) {
    return yield* new NeedsYou({ message: `${folder} is not a build of t3-shortcuts. Move it away first.` });
  }
  return Option.some(yield* fs.readFileString(file));
});

/** T3's asset names contain content hashes, so they identify a build of T3. */
const versionOf = Effect.fnUntraced(function* (base: string, dist: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const index = yield* fs.readFile(path.join(base, "index.html"));
  const assets = yield* fs.readDirectory(path.join(base, "assets"));
  const sidebar = path.join(base, sidebarMarker);
  const sidebarVersion = (yield* fs.exists(sidebar)) ? yield* fs.readFile(sidebar) : "";
  const ours = yield* Effect.forEach(["cli.mjs", script, styles], (file) => fs.readFile(path.join(dist, file)));
  const hash = createHash("sha256");
  for (const part of [index, assets.toSorted().join("\n"), sidebarVersion, ...ours]) hash.update(part);
  return hash.digest("hex");
});

/** Copies file by file, because Electron can't copy a folder out of app.asar. */
const copyFolder = Effect.fnUntraced(function* (from: string, to: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* fs.makeDirectory(to);
  // Parents come before what they hold.
  for (const entry of (yield* fs.readDirectory(from, { recursive: true })).toSorted()) {
    const [source, target] = [path.join(from, entry), path.join(to, entry)];
    const { type } = yield* fs.stat(source);
    if (type === "Directory") yield* fs.makeDirectory(target);
    else yield* fs.writeFile(target, yield* fs.readFile(source));
  }
});

/** Puts `next` in place of `frontend`, and keeps the old build. If that fails, the old build comes back. */
const swap = Effect.fnUntraced(function* (next: string, frontend: string, previous: string) {
  const fs = yield* FileSystem.FileSystem;
  if (yield* fs.exists(frontend)) {
    yield* fs.remove(previous, { recursive: true, force: true });
    yield* fs.rename(frontend, previous);
  }
  yield* fs.rename(next, frontend).pipe(Effect.onError(() => fs.rename(previous, frontend).pipe(Effect.ignore)));
}, Effect.uninterruptible);

/** Builds T3's client with the shortcuts. Returns false if the current build is up to date. */
export const publish = Effect.fn("publish")(function* ({ base, dist, frontend }: Folders) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const version = yield* versionOf(base, dist);
  const current = yield* versionIn(frontend);
  if (Option.contains(current, version)) return false;
  const previous = `${frontend}-previous`;
  yield* versionIn(previous);

  const files = yield* patchedFiles(base, dist, version);
  const parent = path.dirname(frontend);
  yield* fs.makeDirectory(parent, { recursive: true });
  const stage = yield* fs.makeTempDirectoryScoped({ directory: parent, prefix: ".t3-shortcuts-stage-" });
  const next = path.join(stage, "next");
  yield* copyFolder(base, next);
  // Otherwise the copy could mix two versions of T3.
  if ((yield* versionOf(base, dist)) !== version) {
    return yield* new NotReady({ message: `${base} changed during the build. Try again.` });
  }
  yield* Effect.forEach(
    Object.entries({ ...files, [marker]: version }),
    ([file, text]) => fs.writeFileString(path.join(next, file), text),
    { concurrency: 4 },
  );
  yield* swap(next, frontend, previous);
  return true;
}, Effect.scoped);
