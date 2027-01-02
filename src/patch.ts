// Adds the shortcuts to T3's web client.
import { Console, Effect, FileSystem, Path } from "effect";

import { T3Changed } from "./errors.ts";

export const script = "t3-shortcuts.js";
export const styles = "t3-shortcuts.css";

// T3 0.1.19 is minified in another way than 0.1.18, and the patterns match both: it calls `React.useRef(…)` instead of
// `(0,React.useRef)(…)`, and puts a function that T3 uses once in its place, as `function(e){…}(value)`.

/**
 * What T3's answer buttons do: `onClick: () => { if (…) respond(requestId, option.decision) }`.
 * T3 minifies names, so they can be anything. The answers in the menu next to the buttons don't end in `}}`.
 */
const answerButton = /onClick:\(\)=>\{[^{}]*\((?<request>[$\w]+),(?<option>[$\w]+)\.decision\)\}\}/g;

/**
 * Which answers T3 shows as buttons: `(option) => option.decision === "decline" || option.decision === "accept"`. It
 * matches only together with the next one, so that "Always allow this session" is never in both places or in none. That
 * one comes after it in T3 0.1.18, and before it in 0.1.19.
 */
const inlineAnswers =
  /(?<=function [$\w]+\((?<option>[$\w]+)\)\{return )(?=\k<option>\.decision===`decline`\|\|\k<option>\.decision===`accept`\})(?:(?=[^]{1,300}=>[$\w]+\.decision!==`decline`&&[$\w]+\.decision!==`accept`&&)|(?<==>[$\w]+\.decision!==`decline`&&[$\w]+\.decision!==`accept`&&[^]{0,2000}))/g;

/** Which answers go into the menu next to them, once the one above changed: all others. */
const menuAnswers =
  /(?<==>)(?:(?<=\.decision===`acceptForSession`\|\|[^]{0,400})|(?=[^]{0,2000}\.decision===`acceptForSession`\|\|))(?=(?<option>[$\w]+)\.decision!==`decline`&&\k<option>\.decision!==`accept`&&)/g;

/**
 * What "Delete" does in T3's menu of a thread: `(x = async (target, title) => { … if (asksFirst) { … confirm([
 * title === null ? "Delete thread …`, or `return async (target, …` since T3 0.1.18. It is this strict because a deleted
 * thread is gone.
 */
const deleteThread =
  /(?:(?<=\()[$\w]+=|(?<=\{return ))async\((?<target>[$\w]+),(?<title>[$\w]+)\)=>\{let (?<failure>[$\w]+)=[$\w]+\(\k<target>,[$\w]+\);if\(\k<failure>\)return \k<failure>;let [$\w]+=[$\w]+\(\),(?<found>[$\w]+)=(?<thread>[$\w]+)\(\k<target>\);if\([$\w]+&&[$\w]+\)\{let [$\w]+=\k<found>\?\.thread\.title\?\?\k<title>\?\?[$\w]+\(\k<target>\)\?\.title\?\?null,[$\w]+=await [$\w]+\(\(\)=>[$\w]+\.dialogs\.confirm\(\[[$\w]+\([$\w]+===null\?[$\w]+\(`Delete thread /g;

/**
 * The buttons under T3's question "Are you sure?": `<Footer>{cancel}{… ? <Action>Confirm</Action> : <Button>…`. Since
 * T3 0.1.19 it is `confirm = … ? <Action>{label}</Action> : <Button>…, <Footer>{cancel}{alternative}{confirm}`.
 */
const confirmButtons =
  /(?<=\.jsxs\)\([$\w]+,\{)(?=children:\[[$\w]+,[$\w]+&&[$\w]+===(?:"default"|`default`)\?\(0,[$\w]+\.jsx\)\([$\w]+,\{onClick:(?<confirm>[$\w]+),children:\(0,[$\w]+\.jsx\)\([$\w]+,\{_hash:`[0-9a-f]+`,children:`Confirm`\}\)\}\):\(0,[$\w]+\.jsx\)\([$\w]+,\{variant:[$\w]+,onClick:\k<confirm>,)|(?=children:\[[$\w]+,[$\w]+,(?<button>[$\w]+)\]\}\))(?<=(?<![$\w])\k<button>=[$\w]+&&[$\w]+===(?:"default"|`default`)\?[$\w]+\.jsx\([$\w]+,\{onClick:\k<answer>,children:\k<label>\}\):[$\w]+\.jsx\([$\w]+,\{variant:[$\w]+,onClick:(?<answer>[$\w]+),children:(?<label>[$\w]+)\}\),[^]{0,200}\.jsxs\([$\w]+,\{)/g;

/**
 * Where T3's menu of a thread finds the key of an item: `label = command ? shortcutLabel(command) : null`. It has a
 * command for some items only, and shows a key also for an item that is off.
 */
const menuKey =
  /(?<=let (?<command>[$\w]+)=[$\w]+\[(?<item>[$\w]+)\.id\],[$\w]+=)(?=\k<command>\?(?<label>[$\w]+)\(\k<command>\):null;return [$\w]+\?\{\.\.\.\k<item>,detail:)/g;

/**
 * The start of the function with that place, which gets the items of the menu: `(items, shortcutLabel) => { return …`.
 * Since T3 0.1.19 it also gets whether the key of Mark unread would do that, and leaves the key out if not.
 */
const menuItems =
  /(?<=function [$\w]+\((?<items>[$\w]+),(?<label>[$\w]+)(?:,[$\w]+)?\)\{)(?=return \k<label>\?\k<items>\.map\((?<item>[$\w]+)=>\{(?:if\(\k<item>\.id===`mark-unread`&&![$\w]+\)return \k<item>;)?let [$\w]+=[$\w]+\[\k<item>\.id\],)/g;

/**
 * T3's menu of the thread that is open, with what each item does: `(thread, …) => { return (shortcutLabel) => {
 * if (thread === null) return null; const found = find(thread); if (!found) return null; const now = new Date(), …`.
 */
const menuReader =
  /(?<=function [$\w]+\((?<thread>[$\w]+),[^()]*\)\{return )(?=[$\w]+=>\{if\(\k<thread>===null\)return null;let (?<found>[$\w]+)=[$\w]+\(\k<thread>\);if\(!\k<found>\)return null;let [$\w]+=new Date,)/g;

/** What T3 copies a link with, which says so after a key: `async (reference, options) => { … writeText(reference.value, …`. */
const copy =
  /(?=async function (?<copy>[$\w]+)\((?<reference>[$\w]+),(?<options>[$\w]+)\)\{let [$\w]+=\k<reference>\.fragment\?[$\w]+\(\k<reference>\.fragment\):null;try\{await [$\w]+\(\k<reference>\.value,\k<reference>\.clipboardTarget,[^;]*&&\k<options>\?\.notifySuccess&&)/g;

/** The keys in T3's settings, and T3's own for the other commands: `atom((get) => withDefaults(get(keybindings) ?? []))`. */
const keybindings =
  /(?<=return [$\w]+\((?<get>[$\w]+)=>[$\w]+\()(?=(?<yours>\k<get>\([$\w]+\)\?\?\[\])\)\)\}(?:var [$\w]+=[$\w]+)?\(\{primaryEnvironmentIdAtom:)/g;

/** T3 gives that menu its keys only for the open thread: `...clicked === open ? { shortcutLabel: … } : {}`. */
const menuOfOpenThread = /(?<=\.\.\.)[$\w]+===[$\w]+(?=\?\{shortcutLabel:[$\w]+=>)/g;

/**
 * When T3 shows the number of each thread: after a moment of holding Cmd, `held.getSnapshot() && !switcherOpen() && …`.
 * While the model picker is open, the numbers pick a model.
 */
const threadNumbers =
  /(?<=\(\)=>)[$\w]+\.getSnapshot\(\)&&![$\w]+(?:\(\))?&&[$\w]+\([$\w]+\.getSnapshot\(\),[$\w]+,\{platform:navigator\.platform,context:(?<context>[$\w]+)\((?<thread>[$\w]+)\)\}\)/g;

/** T3 has a tooltip for the model button, but not in the message box: `isComposerOwned ? <span> : <Tooltip>`. */
const modelName = /(?<=\.isComposerOwned)\?(?:\(0,)?[$\w]+\.jsx\)?\(`span`,\{\.\.\./g;

/** T3's label for the key of a command: `(keybindings, command, options) => { if (command === null) return null; …`. */
const keyLabel =
  /function (?<label>[$\w]+)\([$\w]+,(?<command>[$\w]+),(?<options>[$\w]+)\)\{if\(\k<command>===null\)return null;let [$\w]+=typeof \k<options>==`string`/g;

/**
 * Where T3 looks up a pressed key: `options.keybindings?.() ?? registry.get(keybindings), { …, ...focus(event) }`. T3
 * 0.1.19 has `() => { var a, b; return { ...(a = event, b = documentOf(a), { … }) } }` in place of `focus(event)`.
 */
const keyLookup =
  /function [$\w]+\([^()]*\)\{[^{}]*\{commands:[^{}]*\}[^{}]*=(?<lookup>[$\w]+)\([^{}]*\?\?(?<registry>[$\w]+)\.get\((?<keybindings>[$\w]+)\),\{[^.]*(?:\.\.\.(?<focus>[$\w]+)\(|\{(?<names>var [^;{}]+;)return\{\.\.\.(?<context>\([$\w]+=(?<event>[$\w]+),[^{}]*\{[^{}]*\}\)),)/g;

const keysOnHover =
  "the keys on hover for Usage, Settle, Refresh, Branch, the address and Close tab, and in the menu of a thread that is not open";

const alwaysAllow = "Always allow this session next to Approve";

/** These matter less than the answers, so one that T3 changed is left out. */
const extras = [
  {
    name: alwaysAllow,
    pattern: inlineAnswers,
    text: ({ option }: Record<string, string>) => `${option}.decision===\`acceptForSession\`||`,
  },
  {
    name: alwaysAllow,
    pattern: menuAnswers,
    text: ({ option }: Record<string, string>) => `${option}.decision!==\`acceptForSession\`&&`,
  },
  {
    name: "the key that deletes a thread",
    pattern: deleteThread,
    text: ({ thread }: Record<string, string>) =>
      `globalThis.t3ShortcutsThread=${thread},globalThis.t3ShortcutsDelete=`,
  },
  {
    name: "the keys next to Archive, Copy, Delete, Mark unread and Rename in T3's menu",
    pattern: menuKey,
    text: ({ item, label, command }: Record<string, string>) =>
      `globalThis.t3ShortcutsMenuKey?globalThis.t3ShortcutsMenuKey(${item},${label},${command}):`,
  },
  {
    name: "Copy thread ID outside the Copy other menu",
    pattern: menuItems,
    text: ({ items }: Record<string, string>) => `${items}=globalThis.t3ShortcutsMenuItems?.(${items})??${items};`,
  },
  {
    name: "the key that archives the open thread",
    pattern: menuReader,
    text: ({ thread }: Record<string, string>) =>
      `(globalThis.t3ShortcutsMenus??=Object.create(null))[\`\${${thread}?.environmentId}:\${${thread}?.threadId}\`]=`,
  },
  {
    name: "the key that copies the ID of the open thread",
    pattern: copy,
    text: ({ copy: name }: Record<string, string>) => `globalThis.t3ShortcutsCopy=${name};`,
  },
  {
    name: "the keys for Archive, Copy thread ID, Mark unread and Regenerate title",
    pattern: keybindings,
    text: ({ yours }: Record<string, string>) => `globalThis.t3ShortcutsKeybindings?.(${yours})??`,
  },
  {
    name: "the keys in the menu of a thread that is not open",
    pattern: menuOfOpenThread,
    // Only while `menu.ts` can look up a pressed key, because T3's own keys change the open thread.
    text: () => "globalThis.t3ShortcutsPressed!==void 0||",
  },
  {
    name: "the keys that answer T3's own questions",
    pattern: confirmButtons,
    text: () => `"data-t3-shortcuts-confirm":"",`,
  },
  {
    name: "the numbers of the threads",
    pattern: threadNumbers,
    text: ({ context, thread }: Record<string, string>) => `!${context}(${thread}).modelPickerOpen||`,
  },
  { name: "the key on hover for the model button", pattern: modelName, text: () => "&&false" },
  {
    name: keysOnHover,
    pattern: keyLabel,
    text: ({ label }: Record<string, string>) => `globalThis.t3ShortcutsLabel=${label};`,
  },
  {
    name: keysOnHover,
    pattern: keyLookup,
    text: ({
      lookup,
      registry,
      keybindings,
      event,
      names,
      context,
      focus = `(${event}=>{${names}return${context}})`,
    }: Record<string, string>) =>
      `globalThis.t3ShortcutsKey=command=>globalThis.t3ShortcutsLabel?.(${registry}.get(${keybindings}),command,{context:${focus}({target:document.activeElement})});` +
      `globalThis.t3ShortcutsPressed=event=>globalThis.t3ShortcutsLabel?.(${registry}.get(${keybindings}),${lookup}(event,${registry}.get(${keybindings}),{}),{});`,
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

/** The files of T3's web client that change, and the ones that are new. `version` names the build. */
export const patchedFiles = Effect.fn("patchedFiles")(function* (base: string, dist: string, version: string) {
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
  const changed = Object.fromEntries([...patched].filter(([file, code]) => code !== assets.get(file)));
  // T3 loads the page again after a build, but the browser keeps the scripts it already has, unless their address is new.
  // T3 Usage Sidebar adds a map as well. The first one wins, and this one is above it.
  const address = (file: string) => `/${file}?v=${version.slice(0, 12)}`;
  const imports = Object.fromEntries(Object.keys(changed).map((file) => [`/${file}`, address(file)]));
  const page = yield* insert(
    new Map([yield* read("index.html")]),
    pageStart,
    () =>
      `<script type="importmap">${JSON.stringify({ imports })}</script>` +
      `<script type="module" src="${address(`assets/${script}`)}"></script>` +
      `<link rel="stylesheet" href="${address(`assets/${styles}`)}">`,
  );
  return {
    ...changed,
    ...Object.fromEntries(page),
    [`assets/${script}`]: yield* fs.readFileString(path.join(dist, script)),
    [`assets/${styles}`]: yield* fs.readFileString(path.join(dist, styles)),
  };
});
