// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { startDelete } from "./delete.ts";
import { addFileEditor, addPlace, pressIn } from "./fixtures.ts";

const child = "thread:delegated-task:a%3Ab";
/** What T3 knows: `settledOverride` of each thread. It is the same for a thread that works and one that is done. */
const threads = new Map([
  ["local settled", "settled"],
  ["local done", null],
  ["local working", null],
  [`local ${child}`, "settled"],
]);
const platform = vi.spyOn(navigator, "platform", "get");
const hasFocus = vi.spyOn(document, "hasFocus");
const alert = vi.fn<typeof window.alert>();
window.alert = alert;
const lookUp = vi.fn<NonNullable<typeof window.t3ShortcutsThread>>(({ environmentId, threadId }) => {
  if (environmentId === "" || threadId === "") throw new Error("Schema validation failed");
  const settledOverride = threads.get(`${environmentId} ${threadId}`);
  return settledOverride === undefined ? null : { thread: { settledOverride } };
});
const remove = vi.fn<NonNullable<typeof window.t3ShortcutsDelete>>();
vi.useFakeTimers();
startDelete();
const dialog = `<div data-slot="alert-dialog-popup" data-open></div>`;
let heard = false;
document.addEventListener("keydown", () => (heard = true), { capture: true });

const find = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
};

const open = async (address: string) => {
  history.replaceState(null, "", address);
  document.body.append(document.createElement("i"));
  await vi.advanceTimersByTimeAsync(200);
};

/** Returns whether T3 and the browser still get the key. */
const press = (keys: KeyboardEventInit = {}, target = document.body) => {
  heard = false;
  const event = { key: "Backspace", metaKey: true, shiftKey: true, bubbles: true, cancelable: true, ...keys };
  target.dispatchEvent(new KeyboardEvent("keydown", event));
  return heard;
};

const unsettleKey = vi.fn<(command: string) => string | null | undefined>(() => "⇧⌘S");

/** The key next to "Settled". */
const shown = () => find("[data-chat-thread-status-line]").getAttribute("data-t3-shortcuts-delete");

/** The key before Un-settle in the settled banner (attached to the separator so hovering Un-settle doesn't underline it). */
const shownUnsettle = () =>
  find("[data-chat-thread-status-line]")
    .querySelector("[data-t3-shortcuts-unsettle]")
    ?.getAttribute("data-t3-shortcuts-unsettle") ?? null;

beforeEach(async () => {
  platform.mockReturnValue("MacIntel");
  hasFocus.mockReturnValue(true);
  unsettleKey.mockReset().mockReturnValue("⇧⌘S");
  Object.assign(window, { t3ShortcutsThread: lookUp, t3ShortcutsDelete: remove, t3ShortcutsKey: unsettleKey });
  remove.mockReset().mockResolvedValue({ _tag: "Success" });
  alert.mockClear();
  document.body.innerHTML = `<div data-chat-thread-status-line="true"><span>Settled</span><span>·</span><button type="button">Un-settle</button></div>
    <div contenteditable="true" data-testid="composer-editor"></div><input /><div data-terminal-owner></div>`;
  await open("/local/settled");
});

describe("the key", () => {
  it.each(["done", "working", "settled"])("asks T3 to delete the %s thread that is open", async (threadId) => {
    await open(`/local/${threadId}`);
    expect(press()).toBe(false);
    expect(remove.mock.calls).toStrictEqual([[{ environmentId: "local", threadId }]]);
  });

  it.each([
    ["the address of the desktop app", "/index.html#/local/settled?panel=files", "settled"],
    ["a thread with special characters", `/local/${encodeURIComponent(child)}`, child],
  ])("reads %s", async (_, address, threadId) => {
    await open(address);
    press({}, find('[data-testid="composer-editor"]'));
    expect(remove.mock.calls).toStrictEqual([[{ environmentId: "local", threadId }]]);
  });

  it("asks once while it is held, and T3 doesn't get it", () => {
    press();
    expect(press({ repeat: true })).toBe(false);
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("says so when T3 could not delete the thread", async () => {
    press();
    await vi.advanceTimersByTimeAsync(0);
    expect(alert).not.toHaveBeenCalled();
    remove.mockResolvedValue({ _tag: "Failure" });
    press();
    await vi.advanceTimersByTimeAsync(0);
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a thread that T3 doesn't know", "/local/gone"],
    ["a new thread", "/draft/1"],
    ["the start page", "/"],
    ["a page with one name", "/settings"],
    ["a broken address", "/local/%"],
  ])("is left to T3 on %s, and not shown", async (_, address) => {
    await open(address);
    expect(press()).toBe(true);
    expect(remove).not.toHaveBeenCalled();
    expect(shown()).toBeNull();
  });

  it.each([
    ["a message is being written", () => (find('[data-testid="composer-editor"]').textContent = "text")],
    ["T3 asks something", () => document.body.insertAdjacentHTML("beforeend", dialog)],
    [
      "a menu is open, which can be the one of another thread",
      () => document.body.insertAdjacentHTML("beforeend", '<div data-context-menu="true"></div>'),
    ],
    ["T3 changed, so the patch left it out", () => Object.assign(window, { t3ShortcutsThread: undefined })],
  ])("is left to T3 while %s, and not shown", async (_, change) => {
    change();
    await open("/local/settled");
    expect(press()).toBe(true);
    expect(remove).not.toHaveBeenCalled();
    expect(shown()).toBeNull();
  });

  it.each([
    ["in a search", {}, "input"],
    ["in the terminal", {}, "[data-terminal-owner]"],
    ["without Shift, where it declines a request", { shiftKey: false }, "body"],
    ["without Cmd", { metaKey: false }, "body"],
    ["with Ctrl on a Mac", { metaKey: false, ctrlKey: true }, "body"],
    ["with another key", { key: "Delete" }, "body"],
  ])("is left to T3 %s", (_, keys, target) => {
    expect(press(keys, find(target))).toBe(true);
    expect(remove).not.toHaveBeenCalled();
  });

  it.each<[string, () => HTMLElement]>([
    ["a search", () => find("input")],
    ["a text box", () => addPlace("role", "textbox")],
    ["plain text", () => addPlace("contenteditable", "plaintext-only")],
    ["T3's file editor, which is in a shadow root", addFileEditor],
  ])("is left to T3 while you type in %s, and not shown", async (_, add) => {
    const place = add();
    place.focus();
    await vi.advanceTimersByTimeAsync(200);
    expect(pressIn(place, { key: "Backspace", metaKey: true, shiftKey: true })).toBe(true);
    expect(remove).not.toHaveBeenCalled();
    expect(shown()).toBeNull();
    find('[data-testid="composer-editor"]').focus();
    await vi.advanceTimersByTimeAsync(200);
    expect(shown()).toBe("⇧⌘⌫");
  });

  it("is Ctrl outside macOS", () => {
    platform.mockReturnValue("Win32");
    expect(press()).toBe(true);
    expect(press({ metaKey: false, ctrlKey: true })).toBe(false);
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

describe("the hint", () => {
  it.each(["done", "working"])("is not on the line of a side panel while the open thread is %s", async (threadId) => {
    await open(`/local/${threadId}`);
    expect([shown(), shownUnsettle()]).toStrictEqual([null, null]);
  });

  it.each([
    ["MacIntel", "⇧⌘⌫"],
    ["Linux x86_64", "Ctrl+Shift+⌫"],
  ])("is next to T3's text on %s", async (system, text) => {
    platform.mockReturnValue(system);
    await open("/local/settled");
    expect(shown()).toBe(text);
  });

  it("shows T3's live key on Un-settle when the open thread is settled", async () => {
    expect(shownUnsettle()).toBe("⇧⌘S");
    // Un-settle still works while text is being written, unlike Delete.
    find('[data-testid="composer-editor"]').textContent = "draft";
    await open("/local/settled");
    expect(shown()).toBeNull();
    expect(shownUnsettle()).toBe("⇧⌘S");
  });

  it.each([
    ["the thread is not settled (e.g. snoozed)", async () => open("/local/done")],
    [
      "a dialog is open",
      async () => {
        document.body.insertAdjacentHTML("beforeend", dialog);
        await open("/local/settled");
      },
    ],
    [
      "the command palette is open",
      async () => {
        document.body.insertAdjacentHTML("beforeend", '<div data-slot="command-dialog-popup" data-open></div>');
        await vi.advanceTimersByTimeAsync(200);
      },
    ],
    [
      "a menu or popover is open",
      async () => {
        document.body.insertAdjacentHTML("beforeend", '<div data-slot="popover-popup" data-open></div>');
        await vi.advanceTimersByTimeAsync(200);
      },
    ],
    [
      "the Un-settle button becomes disabled (attribute-only change)",
      async () => {
        find("[data-chat-thread-status-line] button").setAttribute("disabled", "");
        await vi.advanceTimersByTimeAsync(200);
      },
    ],
    [
      "the status line is for a snoozed thread",
      async () => {
        find("[data-chat-thread-status-line]").insertAdjacentHTML("afterbegin", '<svg class="lucide-clock"></svg>');
        await vi.advanceTimersByTimeAsync(200);
      },
    ],
    [
      "thread.settle has no active key",
      async () => {
        unsettleKey.mockReturnValue(null);
        await open("/local/settled");
      },
    ],
  ])("hides the Un-settle key when %s", async (_, change) => {
    await change();
    expect(shownUnsettle()).toBeNull();
  });

  it("looks again when the window gets the focus, without a click", async () => {
    unsettleKey.mockReturnValue("⌥⌘S");
    history.replaceState(null, "", "/local/done");
    window.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(200);
    expect([shown(), shownUnsettle()]).toStrictEqual([null, null]);
    history.replaceState(null, "", "/local/settled");
    window.dispatchEvent(new Event("focus"));
    expect([shown(), shownUnsettle()]).toStrictEqual(["⇧⌘⌫", "⌥⌘S"]);
  });

  it("is gone while the window has no focus, and so is the key on Un-settle", () => {
    hasFocus.mockReturnValue(false);
    window.dispatchEvent(new Event("blur"));
    expect([shown(), shownUnsettle()]).toStrictEqual([null, null]);
    hasFocus.mockReturnValue(true);
    window.dispatchEvent(new Event("focus"));
    expect([shown(), shownUnsettle()]).toStrictEqual(["⇧⌘⌫", "⇧⌘S"]);
  });

  it("updates Un-settle when focus moves into the terminal", async () => {
    expect(shownUnsettle()).toBe("⇧⌘S");
    unsettleKey.mockReturnValue(null);
    find("[data-terminal-owner]").dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    await vi.advanceTimersByTimeAsync(200);
    expect(shownUnsettle()).toBeNull();
  });
});
