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

const clicked = vi.fn<(label: string) => void>();

/** Opens T3's menu of a thread. The address stays on another one. */
const openMenu = (items: readonly { id: string; label: string; detail?: string; disabled?: boolean }[]) => {
  const menu = document.createElement("div");
  menu.dataset["contextMenu"] = "true";
  for (const { id, label, detail = window.t3ShortcutsMenuKey?.({ id }), disabled = false } of items) {
    const item = document.createElement("button");
    item.disabled = disabled;
    item.append(label);
    if (detail !== undefined) item.setAttribute("aria-label", `${label}, ${detail}`);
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
  pressed.mockReset().mockImplementation(({ key }) => (key === "p" ? "⇧⌘P" : null));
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
    { id: "group:1", label: "F2" },
    { id: "delete", label: "Delete…" },
  ];

  it.each([
    ["Pin", pinKeys],
    ["Rename…", { key: "F2" }],
    ["Delete…", deleteKeys],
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

it.each([
  ["MacIntel", "⇧⌘⌫"],
  ["Linux x86_64", "Ctrl+Shift+⌫"],
])("names the keys of Delete and Rename on %s, unless the item is off", (system, key) => {
  platform.mockReturnValue(system);
  const keyOf = (id: string, disabled = false) => window.t3ShortcutsMenuKey?.({ id, disabled });
  expect([keyOf("delete"), keyOf("rename"), keyOf("archive")]).toStrictEqual([key, "F2", undefined]);
  expect([keyOf("delete", true), keyOf("rename", true)]).toStrictEqual([undefined, undefined]);
});
