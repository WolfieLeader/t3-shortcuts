// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { addFileEditor, addPlace, pressIn } from "./fixtures.ts";
import { startThread } from "./thread.ts";

const platform = vi.spyOn(navigator, "platform", "get");
const hasFocus = vi.spyOn(document, "hasFocus");
const copy = vi.fn<NonNullable<typeof window.t3ShortcutsCopy>>();
const run = vi.fn<(id: string) => Promise<void>>();
/** T3's label for the key of each command where the focus is. */
const keys = new Map<string, string>();
/** T3's label for the pressed key. */
const pressed = vi.fn<NonNullable<typeof window.t3ShortcutsPressed>>();
startThread();
let heard = false;
document.addEventListener("keydown", () => (heard = true), { capture: true });

const copyKeys = { key: "ç", code: "KeyC", metaKey: true, altKey: true };
const archiveKeys = { key: "Backspace", metaKey: true, altKey: true };
const items = [{ id: "archive", disabled: false }];

/** Returns whether T3 and the browser still get the key. */
const press = (event: KeyboardEventInit) => {
  heard = false;
  document.body.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...event }));
  return heard;
};

const menus = (menu: { items: typeof items } | null) => ({
  t3ShortcutsMenus: {
    "local:other": () => ({ items, run: () => Promise.resolve() }),
    "local:open": () => menu && { ...menu, run },
  },
});

beforeEach(() => {
  platform.mockReturnValue("MacIntel");
  hasFocus.mockReturnValue(true);
  copy.mockReset().mockResolvedValue();
  run.mockReset().mockResolvedValue();
  keys.clear();
  keys.set("t3Shortcuts.copyThreadId", "⌥⌘C").set("t3Shortcuts.archiveThread", "⌥⌘Backspace");
  pressed.mockReset().mockImplementation(({ key }) => ({ ç: "⌥⌘C", Backspace: "⌥⌘Backspace" })[key] ?? null);
  Object.assign(window, {
    t3ShortcutsThread: ({ threadId }: { threadId: string }) => (threadId === "open" ? { thread: {} } : null),
    t3ShortcutsCopy: copy,
    t3ShortcutsPressed: pressed,
    t3ShortcutsKey: (command: string) => keys.get(command) ?? null,
    ...menus({ items }),
  });
  history.replaceState(null, "", "/local/open");
  document.body.innerHTML = '<div contenteditable="true" data-testid="composer-editor"></div>';
});

describe("T3's list of keys", () => {
  const yours = (command: string) => ({
    command,
    shortcut: { key: "x", metaKey: false, ctrlKey: false, shiftKey: false, altKey: true, modKey: true },
  });
  const listed = (...commands: string[]) =>
    window.t3ShortcutsKeybindings?.(commands.map(yours)).map(({ command, shortcut }) => `${command} ${shortcut.key}`);

  it.each([
    ["MacIntel", "backspace"],
    ["Win32", "h"],
    ["Linux x86_64", "h"],
  ])("gets the new keys on %s", (system, archive) => {
    platform.mockReturnValue(system);
    expect(listed()).toStrictEqual([
      "thread.toggleRead u",
      "thread.regenerateTitle g",
      "t3Shortcuts.copyThreadId c",
      `t3Shortcuts.archiveThread ${archive}`,
    ]);
  });

  it("has yours last, where T3 looks first, and only yours for the same command", () => {
    expect(listed("thread.toggleRead", "thread.pin")).toStrictEqual([
      "thread.regenerateTitle g",
      "t3Shortcuts.copyThreadId c",
      "t3Shortcuts.archiveThread backspace",
      "thread.toggleRead x",
      "thread.pin x",
    ]);
  });

  it("has them only outside the terminal", () => {
    for (const { whenAst } of window.t3ShortcutsKeybindings?.([]) ?? []) {
      expect(whenAst).toStrictEqual({ type: "not", node: { type: "identifier", name: "terminalFocus" } });
    }
  });
});

describe("the key for the thread ID", () => {
  it("copies the one of the open thread, once while it is held, and T3 says so", () => {
    expect(press(copyKeys)).toBe(false);
    expect(press({ ...copyKeys, repeat: true })).toBe(false);
    expect(copy).toHaveBeenCalledTimes(1);
    const [text, options] = copy.mock.lastCall ?? [];
    expect(text).toMatchObject({ value: "open", description: "open", successTitle: "Thread ID copied" });
    expect(options).toStrictEqual({ notifySuccess: true });
    expect(run).not.toHaveBeenCalled();
  });

  it("works while a message is being written", () => {
    document.querySelector('[data-testid="composer-editor"]')?.append("text");
    expect(press(copyKeys)).toBe(false);
    expect(copy).toHaveBeenCalledTimes(1);
  });
});

describe("the key for Archive", () => {
  it("does what Archive does in T3's menu of the open thread, once while it is held", () => {
    expect(press(archiveKeys)).toBe(false);
    expect(press({ ...archiveKeys, repeat: true })).toBe(false);
    expect(run.mock.calls).toStrictEqual([["archive"]]);
    expect(copy).not.toHaveBeenCalled();
  });

  it.each([
    ["the thread is working", () => Object.assign(window, menus({ items: [{ id: "archive", disabled: true }] }))],
    ["T3 has no Archive", () => Object.assign(window, menus({ items: [] }))],
    ["T3 has not loaded the thread", () => Object.assign(window, menus(null))],
    ["T3 changed, so the patch left it out", () => Object.assign(window, { t3ShortcutsMenus: undefined })],
    [
      "the menu entry lives only on the prototype",
      () => {
        const inherited = {};
        Object.setPrototypeOf(inherited, { "local:open": () => ({ items, run }) });
        Object.assign(window, { t3ShortcutsMenus: inherited });
      },
    ],
    ["a message is being written", () => document.querySelector('[data-testid="composer-editor"]')?.append("text")],
  ])("is left to T3 while %s", (_, change) => {
    change();
    expect(press(archiveKeys)).toBe(true);
    expect(run).not.toHaveBeenCalled();
  });

  it.each<[string, () => HTMLElement]>([
    ["a text box", () => addPlace("role", "textbox")],
    ["T3's file editor, which is in a shadow root", addFileEditor],
  ])("is left to T3 while you type in %s", (_, add) => {
    const place = add();
    place.focus();
    expect(pressIn(place, archiveKeys)).toBe(true);
    expect(run).not.toHaveBeenCalled();
  });
});

describe("both keys", () => {
  it.each<[string, () => unknown]>([
    ["on a new thread", () => history.replaceState(null, "", "/draft/1")],
    ["on a thread that T3 doesn't know", () => history.replaceState(null, "", "/local/gone")],
    ["while the window has no focus", () => hasFocus.mockReturnValue(false)],
    ...[
      '<div data-slot="alert-dialog-popup" data-open></div>',
      '<div data-context-menu="true"></div>',
      '<div data-slot="popover-popup" data-open></div>',
    ].map((popup): [string, () => unknown] => [
      `while this is open: ${popup}`,
      () => document.body.insertAdjacentHTML("beforeend", popup),
    ]),
    ["where T3 has no key for them, such as in the terminal", () => keys.clear()],
    ["when you gave them to something else", () => pressed.mockReturnValue("⌃K")],
    ["when the patch left out T3's keys", () => Object.assign(window, { t3ShortcutsPressed: undefined })],
  ])("are left to T3 %s", (_, change) => {
    change();
    expect([press(copyKeys), press(archiveKeys)]).toStrictEqual([true, true]);
    expect([copy, run].map((it) => it.mock.calls)).toStrictEqual([[], []]);
  });
});
