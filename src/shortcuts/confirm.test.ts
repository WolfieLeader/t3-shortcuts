// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { startConfirm } from "./confirm.ts";

let presses: string[] = [];
/** What is on top of the button to confirm. */
let covered: string | undefined;
const platform = vi.spyOn(navigator, "platform", "get");
const hasFocus = vi.spyOn(document, "hasFocus");
/** happy-dom has no layout, so the button to confirm is everywhere. */
document.elementFromPoint = () => document.querySelector(covered ?? "[data-open] #confirm");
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
/** T3 0.1.19 asks "Move the group too?" with this between Cancel and Confirm. */
const otherAnswer = '<button data-slot="button" id="other">Only this thread</button>';

/** Asks the way T3 does: Cancel has the focus, and an answered question fades out before it is gone. */
const ask = async (
  question = remove,
  { row = "data-t3-shortcuts-confirm", confirm = "", open = "data-open", other = "" } = {},
) => {
  document.body.innerHTML = `<div data-slot="alert-dialog-popup" role="alertdialog" ${open}><h2>${question}</h2>
    <div data-slot="alert-dialog-footer" ${row}>
      <button data-slot="alert-dialog-close" id="cancel">Cancel</button>${other}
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
  covered = undefined;
  platform.mockReturnValue("MacIntel");
  hasFocus.mockReturnValue(true);
  document.body.innerHTML = "";
  await wait(1000);
  presses = [];
});

it.each([
  ["MacIntel", "⌘↵", "Meta+Enter"],
  ["Win32", "Ctrl+↵", "Control+Enter"],
])("shows the keys immediately on %s", async (...row) => {
  const [system, label, key] = row;
  platform.mockReturnValue(system);
  await ask();
  expect(shown()).toStrictEqual([
    ["Esc", "Escape"],
    [label, key],
  ]);
});

describe("Cmd+Enter", () => {
  it("confirms immediately, although Cancel has the focus", async () => {
    await ask();
    expect(press()).toBe(false);
    expect(presses).toStrictEqual([`confirm ${remove}`]);
  });

  it("confirms, and never gives the third answer that T3 puts next to Confirm for some questions", async () => {
    await ask(remove, { other: otherAnswer });
    expect(shown()).toStrictEqual([
      ["Esc", "Escape"],
      ["⌘↵", "Meta+Enter"],
    ]);
    expect(find("#other").hasAttribute("data-t3-shortcuts-answer")).toBe(false);
    expect(press()).toBe(false);
    expect(presses).toStrictEqual([`confirm ${remove}`]);
  });

  it("is Ctrl outside macOS", async () => {
    platform.mockReturnValue("Linux x86_64");
    await ask();
    expect(press()).toBe(true);
    expect(press({ metaKey: false, ctrlKey: true })).toBe(false);
    expect(presses).toStrictEqual([`confirm ${remove}`]);
  });

  it("confirms once while it is held, and T3 never gets the repeats, which would send a message", async () => {
    await ask();
    press();
    document.body.innerHTML = "";
    expect(press({ repeat: true })).toBe(false);
    await ask("Another question?");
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
    expect(press(keys)).toBe(true);
    expect(presses).toStrictEqual([]);
  });
});

describe("no key works or is shown", () => {
  it.each<[string, () => void, Parameters<typeof ask>[1]]>([
    ["in a window without focus", () => hasFocus.mockReturnValue(false), {}],
    ["behind something else", () => (covered = "body"), {}],
    ["in another dialog of T3", () => undefined, { row: "" }],
    ["while the button is off", () => undefined, { confirm: "disabled" }],
    [
      "while the button is off, next to a third answer",
      () => (covered = "#other"),
      { confirm: "disabled", other: otherAnswer },
    ],
  ])("%s", async (_, change, options) => {
    change();
    await ask(remove, options);
    expect(shown()).toStrictEqual(nothing);
    expect(press()).toBe(true);
    expect(presses).toStrictEqual([]);
  });

  it("once the question fades out", async () => {
    await ask();
    find("#cancel").click();
    expect(press()).toBe(true);
    expect(presses).toStrictEqual([`cancel ${remove}`]);
  });
});

it("shows the keys as soon as the window gets the focus, without a click, and hides them when it loses it", async () => {
  hasFocus.mockReturnValue(false);
  await ask();
  expect(shown()).toStrictEqual(nothing);
  hasFocus.mockReturnValue(true);
  window.dispatchEvent(new Event("focus"));
  expect(shown()).toStrictEqual([
    ["Esc", "Escape"],
    ["⌘↵", "Meta+Enter"],
  ]);
  hasFocus.mockReturnValue(false);
  window.dispatchEvent(new Event("blur"));
  expect(shown()).toStrictEqual(nothing);
  expect(press()).toBe(true);
  expect(presses).toStrictEqual([]);
});

it("shows the keys as soon as data-open is added to a mounted dialog", async () => {
  await ask(remove, { open: "" });
  expect(shown()).toStrictEqual(nothing);
  find('[data-slot="alert-dialog-popup"]').setAttribute("data-open", "");
  await Promise.resolve();
  expect(shown()).toStrictEqual([
    ["Esc", "Escape"],
    ["⌘↵", "Meta+Enter"],
  ]);
});
