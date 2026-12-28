// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { startConfirm } from "./confirm.ts";

let presses: string[] = [];
let covered = false;
const platform = vi.spyOn(navigator, "platform", "get");
const hasFocus = vi.spyOn(document, "hasFocus");
/** happy-dom has no layout, so the button to confirm is everywhere. */
document.elementFromPoint = () => (covered ? document.body : document.querySelector("[data-open] #confirm"));
vi.useFakeTimers();
startConfirm();
let heard = false;
document.addEventListener("keydown", () => (heard = true), { capture: true });

const wait = (time: number) => vi.advanceTimersByTimeAsync(time);

const find = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
};

const remove = 'Delete thread "one"?';

/** Asks the way T3 does: Cancel has the focus, and an answered question fades out before it is gone. */
const ask = async (question = remove, { row = "data-t3-shortcuts-confirm", confirm = "", open = "data-open" } = {}) => {
  document.body.innerHTML = `<div data-slot="alert-dialog-popup" role="alertdialog" ${open}><h2>${question}</h2>
    <div data-slot="alert-dialog-footer" ${row}>
      <button data-slot="alert-dialog-close" id="cancel">Cancel</button>
      <button data-slot="button" id="confirm" ${confirm}>Confirm</button>
    </div></div>`;
  for (const id of ["cancel", "confirm"]) {
    find(`#${id}`).addEventListener("click", () => {
      presses.push(`${id} ${find("h2").textContent}`);
      find('[role="alertdialog"]').removeAttribute("data-open");
      find('[role="alertdialog"]').setAttribute("data-ending-style", "");
    });
  }
  find("#cancel").focus();
  await wait(16);
};

/** What each button shows, and the key that works. */
const shown = () =>
  ["#cancel", "#confirm"].map((button) => [
    find(button).getAttribute("data-t3-shortcuts-answer"),
    find(button).getAttribute("aria-keyshortcuts"),
  ]);
const nothing = [
  [null, null],
  [null, null],
];

/** Returns whether T3 and the browser still get the key. */
const press = (keys: KeyboardEventInit = {}) => {
  heard = false;
  const event = new KeyboardEvent("keydown", {
    key: "Enter",
    metaKey: true,
    bubbles: true,
    cancelable: true,
    ...keys,
  });
  (document.activeElement ?? document.body).dispatchEvent(event);
  expect(event.defaultPrevented).toBe(!heard);
  return heard;
};

beforeEach(async () => {
  covered = false;
  platform.mockReturnValue("MacIntel");
  hasFocus.mockReturnValue(true);
  document.body.innerHTML = "";
  await wait(1000);
  presses = [];
});

it.each([
  ["MacIntel", "⌘↵", "Meta+Enter"],
  ["Win32", "Ctrl+↵", "Control+Enter"],
])("shows the keys in the first frame on %s, and the one that confirms is faint until it works", async (...row) => {
  const [system, label, key] = row;
  platform.mockReturnValue(system);
  await ask();
  expect(shown()).toStrictEqual([
    ["Esc", "Escape"],
    [label, null],
  ]);
  await wait(600);
  expect(shown()).toStrictEqual([
    ["Esc", "Escape"],
    [label, key],
  ]);
});

describe("Cmd+Enter", () => {
  it("confirms, although Cancel has the focus", async () => {
    await ask();
    await wait(600);
    expect(press()).toBe(false);
    expect(presses).toStrictEqual([`confirm ${remove}`]);
  });

  it("is Ctrl outside macOS", async () => {
    platform.mockReturnValue("Linux x86_64");
    await ask();
    await wait(600);
    expect(press()).toBe(true);
    expect(press({ metaKey: false, ctrlKey: true })).toBe(false);
    expect(presses).toStrictEqual([`confirm ${remove}`]);
  });

  it("does nothing for half a second, also not what the browser does with Ctrl+Enter", async () => {
    await ask();
    await wait(400);
    expect(press()).toBe(false);
    expect(presses).toStrictEqual([]);
  });

  it("waits again when T3 asks something else in the same place", async () => {
    await ask();
    await wait(600);
    find("h2").textContent = 'Delete thread "two"?';
    expect(press()).toBe(false);
    expect(presses).toStrictEqual([]);
    await wait(600);
    press();
    expect(presses).toStrictEqual(['confirm Delete thread "two"?']);
  });

  it("waits again when T3 asks the same thing at once", async () => {
    await ask();
    await wait(600);
    press();
    await ask();
    press();
    expect(presses).toStrictEqual([`confirm ${remove}`]);
  });

  it("waits again when another question with the same text takes its place", async () => {
    await ask();
    await wait(600);
    const popup = find('[role="alertdialog"]');
    await ask();
    expect(find('[role="alertdialog"]')).not.toBe(popup);
    expect(find('[role="alertdialog"]').textContent).toBe(popup.textContent);
    expect(press()).toBe(false);
    expect(presses).toStrictEqual([]);
    await wait(600);
    press();
    expect(presses).toStrictEqual([`confirm ${remove}`]);
  });

  it("confirms once while it is held, and T3 never gets the repeats, which would send a message", async () => {
    await ask();
    press({ repeat: true });
    await wait(600);
    press();
    document.body.innerHTML = "";
    expect(press({ repeat: true })).toBe(false);
    await ask("Another question?");
    await wait(600);
    expect(press({ repeat: true })).toBe(false);
    expect(presses).toStrictEqual([`confirm ${remove}`]);
  });

  it.each([
    ["Enter alone, which presses Cancel", { metaKey: false }],
    ["Shift too", { shiftKey: true }],
    ["Option too", { altKey: true }],
    ["Ctrl too", { ctrlKey: true }],
    ["an input method that is composing", { isComposing: true }],
    ["another key", { key: "y" }],
    ["Escape, which T3 handles", { key: "Escape", metaKey: false }],
  ])("is left to T3 with %s", async (_, keys) => {
    await ask();
    await wait(600);
    expect(press(keys)).toBe(true);
    expect(presses).toStrictEqual([]);
  });
});

describe("no key works or is shown", () => {
  it.each<[string, () => void, Parameters<typeof ask>[1]]>([
    ["in a window without focus", () => hasFocus.mockReturnValue(false), {}],
    ["behind something else", () => (covered = true), {}],
    ["in another dialog of T3", () => undefined, { row: "" }],
    ["while the button is off", () => undefined, { confirm: "disabled" }],
  ])("%s", async (_, change, options) => {
    change();
    await ask(remove, options);
    await wait(600);
    expect(shown()).toStrictEqual(nothing);
    expect(press()).toBe(true);
    expect(presses).toStrictEqual([]);
  });

  it("once the question fades out", async () => {
    await ask();
    await wait(600);
    find("#cancel").click();
    expect(press()).toBe(true);
    expect(presses).toStrictEqual([`cancel ${remove}`]);
  });
});

it("shows the keys as soon as the window gets the focus, without a click, and hides them when it loses it", async () => {
  hasFocus.mockReturnValue(false);
  await ask();
  await wait(600);
  hasFocus.mockReturnValue(true);
  window.dispatchEvent(new Event("focus"));
  expect(shown()).toStrictEqual([
    ["Esc", "Escape"],
    ["⌘↵", null],
  ]);
  press();
  expect(presses).toStrictEqual([]);
  await wait(600);
  hasFocus.mockReturnValue(false);
  window.dispatchEvent(new Event("blur"));
  expect(shown()).toStrictEqual(nothing);
});

it("shows the keys as soon as data-open is added to a mounted dialog", async () => {
  await ask(remove, { open: "" });
  expect(shown()).toStrictEqual(nothing);
  find('[data-slot="alert-dialog-popup"]').setAttribute("data-open", "");
  await Promise.resolve();
  expect(shown()).toStrictEqual([
    ["Esc", "Escape"],
    ["⌘↵", null],
  ]);
});
