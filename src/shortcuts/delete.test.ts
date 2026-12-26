// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { startDelete } from "./delete.ts";

const child = "thread:delegated-task:a%3Ab";
/** What T3 knows: `settledOverride` of each thread. */
const threads = new Map([
  ["local settled", "settled"],
  ["local open", null],
  [`local ${child}`, "settled"],
]);
const platform = vi.spyOn(navigator, "platform", "get");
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

/** The key next to "Settled", which is also the one in T3's menu. */
const shown = () => {
  const key = find("[data-chat-thread-status-line]").getAttribute("data-t3-shortcuts-delete");
  expect(window.t3ShortcutsDeleteKey?.() ?? null).toBe(key);
  return key;
};

beforeEach(async () => {
  platform.mockReturnValue("MacIntel");
  Object.assign(window, { t3ShortcutsThread: lookUp, t3ShortcutsDelete: remove });
  remove.mockReset().mockResolvedValue({ _tag: "Success" });
  alert.mockClear();
  document.body.innerHTML = `<div data-chat-thread-status-line="true">Settled</div>
    <div contenteditable="true" data-testid="composer-editor"></div><input /><div data-terminal-owner></div>`;
  await open("/local/settled");
});

describe("the key", () => {
  it("asks T3 to delete the settled thread that is open", () => {
    expect(press()).toBe(false);
    expect(remove.mock.calls).toStrictEqual([[{ environmentId: "local", threadId: "settled" }]]);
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
    ["a thread that isn't settled", "/local/open"],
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

  it("is Ctrl outside macOS", () => {
    platform.mockReturnValue("Win32");
    expect(press()).toBe(true);
    expect(press({ metaKey: false, ctrlKey: true })).toBe(false);
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

describe("the hint", () => {
  it.each([
    ["MacIntel", "⇧⌘⌫"],
    ["Linux x86_64", "Ctrl+Shift+⌫"],
  ])("is next to T3's text on %s", async (system, text) => {
    platform.mockReturnValue(system);
    await open("/local/settled");
    expect(shown()).toBe(text);
  });
});
