// Adds the shortcuts to a build of t3-usage-sidebar, in this repository's own build folder.
import { homedir } from "node:os";
import { join } from "node:path";

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { Console, Effect } from "effect";

import { build } from "../src/build.ts";

const root = join(import.meta.dirname, "..");
const client = process.argv[2] ?? join(homedir(), ".t3/frontends/sidebar-usage");
const frontend = join(root, "build/frontend");

build({ client, dist: join(root, "dist"), frontend }).pipe(
  Effect.andThen(Console.log(`In T3, choose View > Use Custom Frontend and select:\n\n  ${frontend}`)),
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain,
);
