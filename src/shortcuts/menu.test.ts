// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { startDelete } from "./delete.ts";
import { startMenu } from "./menu.ts";

const platform = vi.spyOn(navigator, "platform", "get");
vi.spyOn(document, "hasFocus").mockReturnValue(true);
const deleteOpenThread = vi.fn<NonNullable<typeof window.t3ShortcutsDelete>>();
/** T3's keybindings: what a pressed key runs, by the label of that key. */
const pressed = vi.fn<NonNullable<typeof window.t3ShortcutsPressed>>();
startDelete();
startMenu();
let heard = false;
document.addEventListener("keydown", () => (heard = true), { capture: true });

/** T3's label for the key of a command. */
const labels: Partial<Record<string, string>> = {
  "t3Shortcuts.archiveThread": "⌥⌘Backspace",
  "t3Shortcuts.copyThreadId": "⌥⌘C",
  "thread.copyReference": "⇧⌘C",
  "thread.pin": "⇧⌘P",
  "thread.toggleRead": "⌥⌘U",
};
const labelOf = (command: string) => labels[command] ?? null;

const clicked = vi.fn<(label: string) => void>();

/** Opens T3's menu of a thread. The address stays on another one. */
const openMenu = (items: readonly { id: string; label: string; detail?: string; disabled?: boolean }[]) => {
  const menu = document.createElement("div");
  menu.dataset["contextMenu"] = "true";
  for (const { id, label, detail = window.t3ShortcutsMenuKey?.({ id }, labelOf), disabled = false } of items) {
    const item = document.createElement("button");
    item.disabled = disabled;
    item.append(label);
    if (detail) item.setAttribute("aria-label", `${label}, ${detail}`);
    item.addEventListener("click", () => clicked(label));
    menu.append(item);
  }
  document.body.append(menu);
};

/** Returns whether T3 and the browser still get the key. */
const press = (keys: KeyboardEventInit) => {
  heard = false;
  document.body.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...keys }));
  return heard;
};

const deleteKeys = { key: "Backspace", metaKey: true, shiftKey: true };
const pinKeys = { key: "p", metaKey: true, shiftKey: true };

beforeEach(() => {
  platform.mockReturnValue("MacIntel");
  clicked.mockClear();
  deleteOpenThread.mockReset().mockResolvedValue({ _tag: "Success" });
  pressed.mockReset().mockImplementation(({ key, altKey }) =>
    labelOf(
      {
        p: "thread.pin",
        c: "thread.copyReference",
        ç: "t3Shortcuts.copyThreadId",
        Backspace: altKey ? "t3Shortcuts.archiveThread" : "",
        Dead: "thread.toggleRead",
      }[key] ?? "",
    ),
  );
  Object.assign(window, {
    t3ShortcutsThread: () => ({ thread: {} }),
    t3ShortcutsDelete: deleteOpenThread,
    t3ShortcutsPressed: pressed,
  });
  history.replaceState(null, "", "/local/open");
  document.body.innerHTML = "";
});

describe("a key in an open menu", () => {
  const items = [
    { id: "pin", label: "Pin", detail: "⇧⌘P" },
    { id: "rename", label: "Rename…" },
    { id: "copy-thread", label: "Copy link" },
    { id: "copy-thread-id", label: "Copy thread ID" },
    { id: "archive", label: "Archive" },
    { id: "mark-unread", label: "Mark unread" },
    { id: "group:1", label: "F2" },
    { id: "delete", label: "Delete…" },
  ];

  it.each([
    ["Pin", pinKeys],
    ["Rename…", { key: "F2" }],
    ["Delete…", deleteKeys],
    ["Copy link", { key: "c", metaKey: true, shiftKey: true }],
    ["Copy thread ID", { key: "ç", metaKey: true, altKey: true }],
    ["Archive", { key: "Backspace", metaKey: true, altKey: true }],
    ["Mark unread", { key: "Dead", metaKey: true, altKey: true }],
  ])("does what %s does, for the thread of the menu", (label, keys) => {
    openMenu(items);
    expect(press(keys)).toBe(false);
    expect(clicked.mock.calls).toStrictEqual([[label]]);
    expect(deleteOpenThread).not.toHaveBeenCalled();
  });

  it("does it once while it is held", () => {
    openMenu(items);
    press(deleteKeys);
    expect(press({ ...deleteKeys, repeat: true })).toBe(false);
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a key that is not in the menu", { key: "k", metaKey: true }],
    ["F2 with Shift", { key: "F2", shiftKey: true }],
    ["Backspace without Shift", { key: "Backspace", metaKey: true }],
  ])("leaves %s to T3", (_, keys) => {
    openMenu(items);
    pressed.mockReturnValue(null);
    expect(press(keys)).toBe(true);
    expect(clicked).not.toHaveBeenCalled();
  });

  it("does nothing for an item that is off, and never deletes the open thread instead", () => {
    openMenu([{ id: "delete", label: "Delete…", disabled: true }]);
    expect(press(deleteKeys)).toBe(true);
    expect(clicked).not.toHaveBeenCalled();
    expect(deleteOpenThread).not.toHaveBeenCalled();
  });

  it("is for the open thread again once the menu is closed", () => {
    expect(press(pinKeys)).toBe(true);
    expect(press({ key: "F2" })).toBe(true);
    expect(press(deleteKeys)).toBe(false);
    expect(deleteOpenThread.mock.calls).toStrictEqual([[{ environmentId: "local", threadId: "open" }]]);
  });

  it("is Ctrl outside macOS", () => {
    platform.mockReturnValue("Win32");
    openMenu(items);
    expect(press(deleteKeys)).toBe(true);
    expect(press({ key: "Backspace", ctrlKey: true, shiftKey: true })).toBe(false);
    expect(clicked.mock.calls).toStrictEqual([["Delete…"]]);
  });
});

describe("the key next to an item", () => {
  const keyOf = (id: string, disabled = false, command?: string) =>
    window.t3ShortcutsMenuKey?.({ id, disabled }, labelOf, command);

  it.each([
    ["MacIntel", "⇧⌘⌫"],
    ["Linux x86_64", "Ctrl+Shift+⌫"],
  ])("is ours for Delete and Rename on %s", (system, key) => {
    platform.mockReturnValue(system);
    expect([keyOf("delete"), keyOf("rename")]).toStrictEqual([key, "F2"]);
  });

  it("is the one of T3 for what has a command", () => {
    expect(["copy-thread", "copy-thread-id", "mark-unread", "archive"].map((id) => keyOf(id))).toStrictEqual([
      "⇧⌘C",
      "⌥⌘C",
      "⌥⌘U",
      "⌥⌘⌫",
    ]);
    expect(keyOf("pin", false, "thread.pin")).toBe("⇧⌘P");
  });

  it("is missing for an item without a key, or one that is off", () => {
    expect([keyOf("snooze"), keyOf("popout", false, "thread.popout")]).toStrictEqual([undefined, undefined]);
    for (const id of ["delete", "rename", "archive", "copy-thread-id"]) expect(keyOf(id, true)).toBeUndefined();
    expect(keyOf("regenerate-title", true, "thread.pin")).toBeUndefined();
  });
});

describe("the items of the menu", () => {
  const link = { id: "copy-thread", label: "Copy link" };
  const threadId = { id: "copy-thread-id", label: "Thread ID" };
  const branch = { id: "copy-branch", label: "Branch", separatorBefore: true };
  const path = { id: "copy-path", label: "Path" };
  const archive = { id: "archive", label: "Archive", separatorBefore: true };
  const menuWith = (...children: readonly { id: string; label: string; separatorBefore?: boolean }[]) => [
    link,
    { id: "copy", label: "Copy other", children },
    archive,
  ];

  it("have Copy thread ID next to Copy link, and the rest stays in Copy other", () => {
    expect(window.t3ShortcutsMenuItems?.(menuWith(threadId, branch, path))).toStrictEqual([
      link,
      { id: "copy-thread-id", label: "Copy thread ID" },
      { id: "copy", label: "Copy other", children: [{ ...branch, separatorBefore: false }, path] },
      archive,
    ]);
  });

  it("have no Copy other when only the path is left", () => {
    expect(window.t3ShortcutsMenuItems?.(menuWith(threadId, { ...path, separatorBefore: true }))).toStrictEqual([
      link,
      { id: "copy-thread-id", label: "Copy thread ID" },
      { id: "copy-path", label: "Copy path", separatorBefore: false },
      archive,
    ]);
  });

  it("keep the words of another language", () => {
    const items = [{ id: "copy", label: "Autre copie", children: [{ ...threadId, label: "ID du fil" }] }];
    expect(window.t3ShortcutsMenuItems?.(items)).toStrictEqual([
      { id: "copy-thread-id", label: "Autre copie: ID du fil" },
    ]);
  });

  it("stay as they are without a thread ID, such as for a draft", () => {
    expect(window.t3ShortcutsMenuItems?.(menuWith(path, branch))).toStrictEqual(menuWith(path, branch));
  });
});
