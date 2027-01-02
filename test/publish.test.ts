import { join } from "node:path";
import { runInNewContext } from "node:vm";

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
/** The same since T3 0.1.18, which moved it to a function of its own. */
const removeHelper = `function bM(t,W,c,z){return ${remove.slice(2)}`;
/** The buttons under T3's own questions. */
const confirmButtons =
  '(0,Q.jsxs)(JC,{children:[w,u&&l==="default"?(0,Q.jsx)(By,{onClick:h,children:(0,Q.jsx)(K,{_hash:`e74139c17fab1fa1`,children:`Confirm`})}):(0,Q.jsx)(zd,{variant:l,onClick:h,children:(0,Q.jsx)(K,{_hash:`e74139c17fab1fa1`,children:`Confirm`})})]})';
const menu = `f(M,{disabled:l,${answer},children:n})`;

/** The places in T3 that the keys on hover need. The tooltip of the model button, and the label and the lookup of a key. */
const modelName = "e.isComposerOwned?(0,Q.jsx)(`span`,{...ue,children:q}):(0,Q.jsx)(E,{label:oe,children:q})";
const keyLabel =
  "function UH(e,t,n){if(t===null)return null;let r=typeof n==`string`?{platform:n}:n;return e[t]+(r.context?.focus??'')}";
const keyLookup =
  "function Tw(e,t){if(t.isComposing)return;let{commands:n,options:r}=e,i=rm(t,r.keybindings?.()??Y.get(Ci),{matchCommand:e=>n[e]!==void 0,readContext:()=>({...Sw(t),...r.context?.()})});return i}";

/** When T3 shows the number of each thread, and where it adds the keys to its menu of a thread. */
const threadNumbers =
  "r=()=>YX.getSnapshot()&&!Ime()&&JH(bX.getSnapshot(),e,{platform:navigator.platform,context:JX(t)})";
const menuKeys = "function cF(e,t){return t?e.map(e=>{let n=sF[e.id],r=n?t(n):null;return r?{...e,detail:r}:e}):e}";
/** T3's keys, from which it makes a list with its own for the other commands. */
const keybindings =
  "function Fj(e){let t=$(n=>n(e.config));return $(e=>Bj(e(t)??[]))}var Ij=Fj({primaryEnvironmentIdAtom:OQ,config:1})";
/** T3's menu of the open thread, and what T3 copies a link with. */
const menuReader =
  "function RW(e,t,n){return A=>{if(e===null)return null;let j=um(e);if(!j)return null;let M=new Date,N=t;return{items:[j],run:n}}}";
const copy =
  "async function mB(e,t){let n=e.fragment?ru(e.fragment):null;try{await Zu(e.value,e.clipboardTarget,n?{f:n}:void 0)&&t?.notifySuccess&&pB(e.successTitle,e.description)}catch(t){console.error(t)}}";
/** T3 opens that menu here, with keys only when the thread is the open one. */
const threadMenu = "function menu(s,Vt){return cF(items,{...s===Vt?{shortcutLabel:e=>ev(T,e)}:{}}.shortcutLabel)}";

/** Which answers T3 shows as buttons, and which ones in the menu next to them. */
const answerFilters =
  "function fp(e){return e.decision===`decline`||e.decision===`accept`}function pp(e){return t=>({...t,label:e(t.label)})}function mp(e){return t=>t.decision!==`decline`&&t.decision!==`accept`&&(t.scope!==`project`||e)}";

/** The places that T3 0.1.19 has in another form. It calls `Q.jsx(…)`, and puts a function that it uses once in its place. */
const since0118 = {
  answers: answerFilters,
  confirm: confirmButtons,
  sidebar: `${threadNumbers};${menuKeys};${threadMenu}`,
  keybindings,
  keyLookup,
  modelName,
};
const since0119: typeof since0118 = {
  answers:
    "const mp=f=>function(e){return t=>t.decision!==`decline`&&t.decision!==`accept`&&(t.scope!==`project`||e)}(f);function fp(e){return e.decision===`decline`||e.decision===`accept`}",
  confirm:
    'j=u&&l==="default"?Q.jsx(By,{onClick:h,children:p}):Q.jsx(zd,{variant:l,onClick:h,children:p}),e[41]=j,M=Q.jsxs(JC,{children:[w,A,j]})',
  sidebar: [
    "r=()=>YX.getSnapshot()&&!Ime&&JH(bX.getSnapshot(),e,{platform:navigator.platform,context:JX(t)})",
    "function cF(e,t,n){return t?e.map(e=>{if(e.id===`mark-unread`&&!n)return e;let r=sF[e.id],i=r?t(r):null;return i?{...e,detail:i}:e}):e}",
    threadMenu.replace(".shortcutLabel)", ".shortcutLabel,canToggleUnread)"),
  ].join(";"),
  keybindings:
    "var Ij=function(e){let t=$(n=>n(e.config));return $(e=>Bj(e(t)??[]))}({primaryEnvironmentIdAtom:OQ,config:1});",
  // Here `e` and `n` are T3's registry and its keys, and inside `readContext` they are something else.
  keyLookup:
    "function Tw(c,l){if(l.isComposing)return;let{commands:u,options:d}=c,f=rm(l,d.keybindings?.()??e.get(n),{matchCommand:e=>u[e]!==void 0,readContext:()=>{var e,n;return{...(e=l,n=Sw(e),{focus:n.focus}),...d.context?.()}}});return f}",
  modelName: "e.isComposerOwned?Q.jsx(`span`,{...ue,children:q}):Q.jsx(E,{label:oe,children:q})",
};

const temporaryFolder = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  return yield* fs.makeTempDirectoryScoped({ prefix: "t3-shortcuts-" });
});

/** A small T3 client in a temporary folder, and the ways to change it and to build from it. */
const setupOf = Effect.fnUntraced(function* (t3: typeof since0118) {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* temporaryFolder;
  const [base, frontend] = [join(root, "base"), join(root, "frontends/t3-shortcuts")];
  yield* fs.makeDirectory(join(base, "assets"), { recursive: true });
  const write = (file: string, text: string) => fs.writeFileString(join(base, file), text);
  yield* write("index.html", '<head><script type="module" src="/assets/main.js"></script></head>');
  yield* write("assets/main.js", `(${remove}`);
  yield* write("assets/answers.js", t3.answers);
  yield* write("assets/chat.js", `let ${button};${menu}`);
  yield* write("assets/sidebar.js", t3.sidebar);
  yield* write("assets/confirm.js", t3.confirm);
  yield* write("assets/thread.js", `${t3.keybindings};${menuReader}${copy}`);
  return {
    base,
    frontend,
    write,
    build: publish({ base, dist, frontend }),
    read: (file: string) => fs.readFileString(join(frontend, file)),
  };
});
const setup = setupOf(since0118);

layer(NodeServices.layer)("publish", (it) => {
  it.effect("marks the answer buttons, and loads the shortcuts before T3", () =>
    Effect.gen(function* () {
      const { build, read } = yield* setup;
      expect(yield* build).toBe(true);
      expect(yield* read("assets/chat.js")).toBe(
        `let t={disabled:l,"data-t3-shortcuts":e.decision+" "+r,${answer}},n=2;${menu}`,
      );
      const page = yield* read("index.html");
      const version = /t3-shortcuts\.css\?v=(\w+)"/.exec(page)?.[1];
      const address = (file: string): [string, string] => [`/assets/${file}`, `/assets/${file}?v=${version}`];
      const imports = Object.fromEntries(
        ["answers.js", "chat.js", "confirm.js", "main.js", "sidebar.js", "thread.js"].map(address),
      );
      expect(page).toBe(
        `<head><script type="importmap">${JSON.stringify({ imports })}</script>` +
          `<script type="module" src="${address("t3-shortcuts.js")[1]}"></script>` +
          `<link rel="stylesheet" href="${address("t3-shortcuts.css")[1]}">` +
          '<script type="module" src="/assets/main.js"></script></head>',
      );
      expect(yield* read("assets/main.js")).toBe(
        `(globalThis.t3ShortcutsThread=W,globalThis.t3ShortcutsDelete=${remove}`,
      );
      expect(yield* read("assets/t3-shortcuts.js")).toContain("data-t3-shortcuts");
      expect(yield* read("assets/t3-shortcuts.css")).toContain("data-t3-shortcuts-answer");
    }),
  );

  it.effect("shows Always allow this session as a button, and leaves the other answers in the menu", () =>
    Effect.gen(function* () {
      for (const t3 of [since0118, since0119]) {
        const { build, read } = yield* setupOf(t3);
        yield* build;
        const code = `${yield* read("assets/answers.js")};
        const all = ["cancel", "decline", "acceptForSession", "accept", "acceptAlways"].map((decision) => ({ decision }));
        JSON.stringify([fp, mp(true)].map((isShown) => all.filter(isShown).map(({ decision }) => decision)))`;
        expect(runInNewContext(code)).toBe(
          JSON.stringify([
            ["decline", "acceptForSession", "accept"],
            ["cancel", "acceptAlways"],
          ]),
        );
      }
    }),
  );

  it.effect("leaves both lists of answers as they were when T3 changed one of them", () =>
    Effect.gen(function* () {
      for (const code of [since0118.answers, since0119.answers].flatMap((answers) => [
        answers.replace("e.decision===`decline`", "e.decision==`decline`"),
        answers.replace("t.decision!==`decline`", "t.decision!=`decline`"),
      ])) {
        const { build, read, write } = yield* setup;
        yield* write("assets/answers.js", code);
        const log = vi.fn<typeof console.log>();
        yield* build.pipe(Effect.provideService(Console.Console, { ...console, log }));
        expect(log.mock.calls.join()).toContain("Without Always allow this session next to Approve: 0 matches");
        expect(yield* read("assets/answers.js")).toBe(code);
      }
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

  it.effect("finds what deletes a thread in T3 0.1.18 too, and leaves it as it was", () =>
    Effect.gen(function* () {
      const { build, read, write } = yield* setup;
      const rest = '"this thread"?`):"")]));if(!o)return "kept"}return z(e)}}';
      yield* write("assets/main.js", `${removeHelper}${rest}`);
      yield* build;
      const asked: string[] = [];
      const page = {
        I: () => null,
        k: () => ({ dialogs: { confirm: ([text]: string[]) => asked.push(text ?? "") > 1 } }),
        B: () => null,
        J: (text: string) => text,
        u: (ask: () => boolean) => ask(),
        lookUp: (thread: string) => ({ thread: { title: null, thread } }),
      };
      const code = `${yield* read("assets/main.js")};
        const ask = bM((text) => text, lookUp, true, (thread) => "deleted " + thread);
        (async () => done(JSON.stringify([ask === t3ShortcutsDelete, t3ShortcutsThread === lookUp, await ask("a"), await ask("a")])))()`;
      const result: unknown = yield* Effect.promise(
        () => new Promise((done) => void runInNewContext(code, { ...page, done })),
      );
      expect(result).toBe(JSON.stringify([true, true, "kept", "deleted a"]));
      expect(asked).toStrictEqual(['Delete thread "this thread"?', 'Delete thread "this thread"?']);
    }),
  );

  it.effect("marks the buttons of T3's own questions, whichever of them T3 shows", () =>
    Effect.gen(function* () {
      const jsx = (type: string, props: Record<string, unknown>) => ({ type, ...props });
      const names = { JC: "row", By: "action", zd: "button", K: "text", w: "cancel", h: "confirm", A: "other", e: [] };
      for (const { t3, others } of [
        { t3: since0118, others: [] },
        { t3: since0119, others: ["other"] },
      ]) {
        const { build, read } = yield* setupOf(t3);
        yield* build;
        for (const [l, type] of [
          ["default", "action"],
          ["destructive", "button"],
        ]) {
          const row: unknown = runInNewContext(yield* read("assets/confirm.js"), {
            ...names,
            Q: { jsx, jsxs: jsx },
            p: "label",
            u: true,
            l,
          });
          expect(row).toMatchObject({
            type: "row",
            "data-t3-shortcuts-confirm": "",
            children: ["cancel", ...others, { type, onClick: "confirm" }],
          });
        }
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
        expect(yield* read("../t3-shortcuts-previous/index.html")).not.toBe(yield* read("index.html"));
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

  it.effect("gives the shortcuts T3's own label for a key, and the model button T3's own tooltip", () =>
    Effect.gen(function* () {
      for (const t3 of [since0118, since0119]) {
        const { build, read, write } = yield* setupOf(t3);
        // T3 can move these places to other files, also to the file of the answer buttons.
        yield* write("assets/chat.js", `let ${button};${menu};${t3.keyLookup}`);
        yield* write("assets/keys.js", keyLabel);
        yield* write("assets/model.js", t3.modelName);
        const log = vi.fn<Console.Console["log"]>();
        yield* build.pipe(Effect.provideService(Console.Console, { ...console, log }));
        expect(log).not.toHaveBeenCalled();
        expect(yield* read("assets/chat.js")).toContain('"data-t3-shortcuts"');
        const [, lookup = ""] = (yield* read("assets/chat.js")).split(`${menu};`);
        const registry = { get: (keybindings: string) => ({ "usage.open": `${keybindings} ⌘U in ` }) };
        const page = {
          Y: registry,
          Ci: "yours:",
          e: registry,
          n: "yours:",
          Sw: ({ target }: { target: string }) => ({ focus: target }),
          document: { activeElement: "the terminal" },
        };
        expect(runInNewContext(`${yield* read("assets/keys.js")};${lookup};t3ShortcutsKey("usage.open")`, page)).toBe(
          "yours: ⌘U in the terminal",
        );
        const pressed = 't3ShortcutsPressed({command:"usage.open"})+" "+t3ShortcutsPressed({command:null})';
        const rm = ({ command }: { command: string | null }) => command;
        expect(runInNewContext(`${yield* read("assets/keys.js")};${lookup};${pressed}`, { ...page, rm })).toBe(
          "yours: ⌘U in  null",
        );
        const model = {
          e: { isComposerOwned: true },
          ue: {},
          q: "Opus",
          oe: "Opus · ⇧⌘M",
          E: "Tooltip",
          Q: { jsx: (type: string, { label }: { label?: string }) => `${type}: ${label}` },
        };
        expect(runInNewContext(yield* read("assets/model.js"), model)).toBe("Tooltip: Opus · ⇧⌘M");
      }
    }),
  );

  it.effect(
    "still adds the answers when T3 changed a place for the keys on hover, and says which keys are missing",
    () =>
      Effect.gen(function* () {
        const { build, read, write } = yield* setup;
        yield* write("assets/keys.js", `${keyLabel};${keyLookup}`);
        yield* write("assets/model.js", `${modelName};${modelName}`);
        const log = vi.fn<Console.Console["log"]>();
        expect(yield* build.pipe(Effect.provideService(Console.Console, { ...console, log }))).toBe(true);
        expect(log.mock.calls).toStrictEqual([[expect.stringContaining("the model button: 2 matches")]]);
        expect(yield* read("assets/chat.js")).toContain('"data-t3-shortcuts"');
        expect(yield* read("assets/keys.js")).toContain("t3ShortcutsKey");
        expect(yield* read("assets/model.js")).toBe(`${modelName};${modelName}`);
      }),
  );

  it.effect("shows the number of each thread all the time, and while the model picker is open only when T3 does", () =>
    Effect.gen(function* () {
      for (const { t3, Ime } of [
        { t3: since0118, Ime: () => false },
        { t3: since0119, Ime: false },
      ]) {
        const { build, read } = yield* setupOf(t3);
        yield* build;
        const code = yield* read("assets/sidebar.js");
        const isShown = (state: { held: boolean; modelPickerOpen: boolean }): unknown =>
          runInNewContext(`${code};r()`, {
            YX: { getSnapshot: () => state.held },
            bX: { getSnapshot: () => state },
            Ime,
            JH: ({ held }: typeof state, keybindings: string) => held && keybindings === "yours",
            JX: (thread: string) => ({ modelPickerOpen: thread === "open" && state.modelPickerOpen }),
            navigator: { platform: "MacIntel" },
            e: "yours",
            t: "open",
          });
        expect(isShown({ held: false, modelPickerOpen: false })).toBe(true);
        expect(isShown({ held: false, modelPickerOpen: true })).toBe(false);
        expect(isShown({ held: true, modelPickerOpen: true })).toBe(true);
      }
    }),
  );

  it.effect("shows the keys in the menu of every thread, and only of the open one when they can't work there", () =>
    Effect.gen(function* () {
      for (const t3 of [since0118, since0119]) {
        const { build, read } = yield* setupOf(t3);
        yield* build;
        const code = yield* read("assets/sidebar.js");
        const items = ["pin", "mark-unread", "rename", "archive", "delete"].map((id) => ({ id }));
        const open = (thread: string, shortcuts: Record<string, unknown>): unknown =>
          runInNewContext(`${code};JSON.stringify(menu("${thread}","open").map(({id,detail})=>detail??id))`, {
            items,
            sF: { pin: "thread.pin" },
            T: "yours",
            canToggleUnread: true,
            ev: (keybindings: string, command: string) => `${keybindings} ${command}`,
            ...shortcuts,
          });
        const t3ShortcutsMenuKey = ({ id }: { id: string }, labelOf: (command: string) => string, command?: string) =>
          command === undefined ? `our ${id}` : `${labelOf(command)}!`;
        const all = JSON.stringify(["yours thread.pin!", "our mark-unread", "our rename", "our archive", "our delete"]);
        const none = JSON.stringify(items.map(({ id }) => id));
        const working = { t3ShortcutsMenuKey, t3ShortcutsPressed: () => null };
        expect([open("open", working), open("other", working)]).toStrictEqual([all, all]);
        expect([open("open", { t3ShortcutsMenuKey }), open("other", { t3ShortcutsMenuKey })]).toStrictEqual([
          all,
          none,
        ]);
        expect(open("open", {})).toBe(
          JSON.stringify(["yours thread.pin", "mark-unread", "rename", "archive", "delete"]),
        );
        const t3ShortcutsMenuItems = (all: { id: string }[]) => all.slice(1);
        expect([open("open", { t3ShortcutsMenuItems }), open("other", { t3ShortcutsMenuItems })]).toStrictEqual([
          JSON.stringify(["mark-unread", "rename", "archive", "delete"]),
          JSON.stringify(["mark-unread", "rename", "archive", "delete"]),
        ]);
      }
    }),
  );

  it.effect("shows no key on Mark unread when T3 0.1.19 shows none, as it would mark the thread read", () =>
    Effect.gen(function* () {
      const { build, read } = yield* setupOf(since0119);
      yield* build;
      const page = {
        items: [{ id: "mark-unread" }, { id: "rename" }],
        sF: { "mark-unread": "thread.toggleRead" },
        canToggleUnread: false,
        t3ShortcutsMenuKey: ({ id }: { id: string }) => `our ${id}`,
        t3ShortcutsPressed: () => null,
      };
      const code = `${yield* read("assets/sidebar.js")};JSON.stringify(menu("other","open"))`;
      expect(runInNewContext(code, page)).toBe(
        JSON.stringify([{ id: "mark-unread" }, { id: "rename", detail: "our rename" }]),
      );
    }),
  );

  it.effect("adds the new keys to those in T3's settings, and leaves the list as it was without them", () =>
    Effect.gen(function* () {
      for (const t3 of [since0118, since0119]) {
        const { build, read } = yield* setupOf(t3);
        yield* build;
        const code = yield* read("assets/thread.js");
        const list = (yours: string[] | null, shortcuts: Record<string, unknown>): unknown =>
          runInNewContext(`${code};JSON.stringify(Ij(get))`, {
            $: (read: unknown) => read,
            Bj: (all: string[]) => ["T3's", ...all],
            OQ: "",
            get: () => yours,
            ...shortcuts,
          });
        const t3ShortcutsKeybindings = (yours: string[]) => ["new", ...yours];
        expect(list(["yours"], { t3ShortcutsKeybindings })).toBe(JSON.stringify(["T3's", "new", "yours"]));
        expect(list(null, { t3ShortcutsKeybindings })).toBe(JSON.stringify(["T3's", "new"]));
        expect(list(["yours"], {})).toBe(JSON.stringify(["T3's", "yours"]));
        expect(list(null, {})).toBe(JSON.stringify(["T3's"]));
      }
    }),
  );

  it.effect("gives the shortcuts T3's menu of each thread, and T3's own way to copy", () =>
    Effect.gen(function* () {
      const { build, read } = yield* setup;
      yield* build;
      const code = `${yield* read("assets/thread.js")};
        const none = RW(null)();
        const one = RW({ environmentId: "local", threadId: "1" }, 0, "run 1");
        RW({ environmentId: "local", threadId: "2" }, 0, "run 2");
        JSON.stringify([none, t3ShortcutsMenus["local:1"] === one, t3ShortcutsMenus["local:2"](), t3ShortcutsCopy === mB])`;
      const page = {
        $: (read: unknown) => read,
        Bj: () => [],
        OQ: "",
        um: ({ threadId }: { threadId: string }) => threadId,
      };
      expect(runInNewContext(code, page)).toBe(JSON.stringify([null, true, { items: ["2"], run: "run 2" }, true]));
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
