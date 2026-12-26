#!/usr/bin/env node
import process from "node:process";

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { Console, Effect, Option } from "effect";
import { CliError, Command } from "effect/cli";
import type { PlatformError } from "effect/PlatformError";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

import manifest from "../package.json" with { type: "json" };
import { installJob, removeJob } from "./job/index.ts";
import { publish } from "./publish.ts";
import { listRules, managedFolder } from "./rules.ts";
import { findBase, frontendFolder, runInT3, windowsHome } from "./t3.ts";

const dist = import.meta.dirname;
const ourFolder = frontendFolder("t3-shortcuts");

/** Adds the shortcuts again if T3, the usage sidebar or this program changed. */
const build = Effect.gen(function* () {
  const base = yield* findBase;
  if (Option.isNone(base)) return yield* runInT3(import.meta.filename, "update");
  const frontend = yield* ourFolder;
  if (yield* publish({ base: base.value, dist, frontend })) yield* Console.log(`Built ${frontend}`);
});

/** The frontend folder the way T3 shows it, which on Windows is a Windows path. */
const folderToSelect = Effect.gen(function* () {
  const frontend = yield* ourFolder;
  if (Option.isNone(yield* windowsHome)) return frontend;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  return (yield* spawner.string(ChildProcess.make("wslpath", ["-w", frontend]))).trim();
});

const install = Effect.gen(function* () {
  yield* build;
  yield* installJob(dist);
  yield* Console.log(`
The shortcuts are ready, and they stay after each T3 update.
In T3, choose View > Use Custom Frontend and select this folder:

  ${yield* folderToSelect}

Then close T3's window and open it again.
`);
});

const update = build.pipe(Effect.catchTag("NotReady", ({ message }) => Console.log(message)));

const uninstall = removeJob.pipe(
  Effect.andThen(Console.log("Removed the updates. In T3, choose View > Restore Bundled Frontend.")),
);

const rules = listRules({ project: process.cwd(), managed: managedFolder });

/** A failed file operation says what went wrong in one line. Nobody needs its stack trace. */
const command = <E, R>(name: string, description: string, effect: Effect.Effect<void, E | PlatformError, R>) =>
  Command.make(name, {}, () =>
    effect.pipe(Effect.catchTag("PlatformError", (cause) => new CliError.UserError({ cause }))),
  ).pipe(Command.withDescription(description));

command("t3-shortcuts", "Add more keyboard shortcuts to T3 Code, and keep them there after T3 updates.", install).pipe(
  Command.withSubcommands([
    command("update", "Add the shortcuts to the installed T3. The background job runs this.", update),
    command("rules", "List the rules in Claude's settings that make it ask even in Full access.", rules),
    command("uninstall", "Stop the updates and remove their files.", uninstall),
  ]),
  Command.run({ version: manifest.version }),
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain,
);
