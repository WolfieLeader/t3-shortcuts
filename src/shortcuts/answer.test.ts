// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { startAnswer } from "./answer.ts";

const messageBox = "[data-testid]";
let answers: string[] = [];
let covered = false;
const platform = vi.spyOn(navigator, "platform", "get");
const hasFocus = vi.spyOn(document, "hasFocus");
/** happy-dom has no layout, so each button says where it is: `accept` at 0 and `decline` at 1. */
document.elementFromPoint = (x) =>
  covered ? document.body : document.querySelector(`[data-t3-shortcuts^="${x === 0 ? "accept" : "decline"}"]`);
vi.spyOn(HTMLButtonElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
  return new DOMRect(this.dataset["t3Shortcuts"]?.startsWith("accept") ? 0 : 1, 0, 0, 0);
});
vi.useFakeTimers();
startAnswer();
let heard = false;
document.addEventListener("keydown", () => (heard = true), { capture: true });

const wait = (time: number) => vi.advanceTimersByTimeAsync(time);

const find = (selector: string) => {
  const element = document.querySelector(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
};

/** Adds a request the way T3 does, which removes it once it is answered. */
const request = async (name: string, { accept = "", decline = "" } = {}) => {
  const row = document.createElement("div");
  row.innerHTML = `<button data-t3-shortcuts="decline ${name}" ${decline}>Decline</button>
    <button data-t3-shortcuts="accept ${name}" ${accept}>Approve</button>`;
  row.addEventListener("click", ({ target }) => {
    if (!(target instanceof HTMLButtonElement)) return;
    answers.push(target.dataset["t3Shortcuts"] ?? "");
    row.remove();
  });
  find("main").append(row);
  await wait(0);
};

const hints = () =>
  [...document.querySelectorAll("[aria-keyshortcuts]")].map((button) => button.getAttribute("aria-keyshortcuts"));

/** The keys that the buttons show, which are faint until `hints` has them. */
const labels = () =>
  [...document.querySelectorAll("[data-t3-shortcuts-answer]")].map((button) =>
    button.getAttribute("data-t3-shortcuts-answer"),
  );

/** Returns whether T3 and the browser still get the key. */
const press = (key: string, keys: KeyboardEventInit = {}, target = messageBox) => {
  heard = false;
  const event = new KeyboardEvent("keydown", { key, metaKey: true, bubbles: true, cancelable: true, ...keys });
  find(target).dispatchEvent(event);
  expect(event.defaultPrevented).toBe(!heard);
  return heard;
};

beforeEach(async () => {
  answers = [];
  covered = false;
  platform.mockReturnValue("MacIntel");
  hasFocus.mockReturnValue(true);
  document.body.innerHTML = `<main></main><input id="search" />
    <form data-chat-composer-form="true">
      <div contenteditable="true" data-testid="composer-editor"></div><button type="submit" disabled>Send</button>
    </form>`;
  await wait(1000);
});

describe.each([
  ["accept", "Enter"],
  ["decline", "Backspace"],
])("%s with Cmd+%s", (decision, key) => {
  it("answers the request on screen", async () => {
    await request("one");
    await wait(1000);
    expect(press(key)).toBe(false);
    expect(answers).toStrictEqual([`${decision} one`]);
    expect(press(key)).toBe(true);
  });

  it("is Ctrl outside macOS", async () => {
    platform.mockReturnValue("Linux x86_64");
    await request("one");
    await wait(1000);
    expect(press(key)).toBe(true);
    expect(press(key, { metaKey: false, ctrlKey: true })).toBe(false);
    expect(answers).toStrictEqual([`${decision} one`]);
  });

  it("ignores a request that has just appeared", async () => {
    await request("one");
    await wait(400);
    expect(press(key)).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("waits again when T3 uses the same button for the next request", async () => {
    await request("one");
    await wait(1000);
    find(`[data-t3-shortcuts^="${decision}"]`).setAttribute("data-t3-shortcuts", `${decision} two`);
    expect(press(key)).toBe(true);
    expect(answers).toStrictEqual([]);
    await wait(1000);
    expect(press(key)).toBe(false);
    expect(answers).toStrictEqual([`${decision} two`]);
  });

  it("answers one request per press, also when the key is held", async () => {
    await request("one");
    await wait(1000);
    press(key);
    await request("two");
    await wait(1000);
    expect(press(key, { repeat: true })).toBe(false);
    expect(answers).toStrictEqual([`${decision} one`]);
    press(key);
    expect(answers).toStrictEqual([`${decision} one`, `${decision} two`]);
  });

  it("does nothing while there are two requests", async () => {
    await request("one");
    await request("two");
    await wait(1000);
    expect(hints()).toStrictEqual([]);
    expect(press(key)).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it.each([
    ["text", () => (find(messageBox).textContent = "do something else")],
    ["only an image", () => find("[type=submit]").removeAttribute("disabled")],
  ])("leaves the key to T3 when there is %s to send", async (_, add) => {
    add();
    await request("one");
    await wait(1000);
    expect([...labels(), ...hints()]).toStrictEqual([]);
    expect(press(key)).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("waits again once the message box is empty", async () => {
    await request("one");
    await wait(1000);
    find(messageBox).textContent = "a long message";
    await wait(100);
    expect([...labels(), ...hints()]).toStrictEqual([]);
    expect(press(key)).toBe(true);
    find(messageBox).textContent = "";
    expect(press(key)).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it.each([
    ["covered", "", () => (covered = true)],
    ["off", "disabled", () => undefined],
    ["in a window without focus", "", () => hasFocus.mockReturnValue(false)],
  ])("does nothing when the button is %s", async (_, attributes, change) => {
    change();
    await request("one", { accept: attributes, decline: attributes });
    await wait(1000);
    expect(press(key)).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("does nothing while you type somewhere else, or with other keys", async () => {
    await request("one");
    await wait(1000);
    expect(press(key, {}, "#search")).toBe(true);
    for (const modifier of ["shiftKey", "altKey", "ctrlKey", "isComposing"]) {
      expect(press(key, { [modifier]: true })).toBe(true);
    }
    expect(press(key, { metaKey: false })).toBe(true);
    expect(press("y")).toBe(true);
    expect(answers).toStrictEqual([]);
  });
});

it.each([
  ["MacIntel", ["⌘⌫", "⌘↵"], ["Meta+Backspace", "Meta+Enter"]],
  ["Win32", ["Ctrl+⌫", "Ctrl+↵"], ["Control+Backspace", "Control+Enter"]],
])("shows the keys in the first frame on %s, and marks them once they work", async (system, faint, keys) => {
  platform.mockReturnValue(system);
  await request("one");
  await wait(16);
  expect(labels()).toStrictEqual(faint);
  await wait(400);
  expect(hints()).toStrictEqual([]);
  await wait(200);
  expect(hints()).toStrictEqual(keys);
  expect(labels()).toStrictEqual(faint);
});

it("leaves an answer with a warning to the mouse, but not the other one", async () => {
  await request("one", { accept: 'aria-description="This also allows every later command"' });
  await wait(1000);
  expect(labels()).toStrictEqual(["⌘⌫"]);
  expect(hints()).toStrictEqual(["Meta+Backspace"]);
  expect(press("Enter")).toBe(true);
  expect(press("Backspace")).toBe(false);
  expect(answers).toStrictEqual(["decline one"]);
});
