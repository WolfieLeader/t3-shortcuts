// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { startEffort } from "./effort.ts";

const claude = ["Default", "Low", "Medium", "High", "Extra High", "Max"];
let picks: string[] = [];
const platform = vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
startEffort();
let heard = false;
document.addEventListener("keydown", () => (heard = true), { capture: true });

const find = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
};

/** Adds a model picker the way T3 does: other options below the levels, and the speed in the footer. */
const openPicker = (levels: readonly string[], { state = "data-open", attributes = "" } = {}) => {
  const popover = document.createElement("div");
  popover.innerHTML = `<div data-slot="popover-popup" ${state}>
    <input value="opus" />
    <div data-model-picker-effort>
      <div role="radiogroup">
        <div>A note that T3 shows above levels that are off</div>
        ${levels.map((level) => `<button role="radio" data-effort-row="true" data-effort-level="${level}" ${attributes}><span>${level}</span></button>`).join("")}
      </div>
      <button data-effort-row="true"><span>Session Mode</span></button>
    </div>
    <div role="radiogroup"><button role="radio"><span>Standard</span></button><button role="radio"><span>Fast</span></button></div>
  </div>`;
  popover.addEventListener("click", ({ target }) => {
    if (target instanceof HTMLButtonElement) picks.push(target.textContent);
  });
  document.body.append(popover);
  popover.querySelector("input")?.focus();
};

/** Returns whether T3 and the browser still get the key, which then types a character. */
const press = (code: string, keys: KeyboardEventInit = {}) => {
  heard = false;
  const event = new KeyboardEvent("keydown", { code, altKey: true, bubbles: true, cancelable: true, ...keys });
  (document.activeElement ?? document.body).dispatchEvent(event);
  expect(event.defaultPrevented).toBe(!heard);
  return heard;
};

beforeEach(() => {
  picks = [];
  document.body.innerHTML = '<div contenteditable="true" tabindex="0" data-testid="composer-editor"></div>';
});

describe("Option and a number", () => {
  it("picks that level from the model search, which keeps the focus and gets no character", () => {
    openPicker(claude);
    expect(press("Digit5", { key: "∞" })).toBe(false);
    expect(picks).toStrictEqual(["Extra High"]);
    expect(document.activeElement).toBe(find("input"));
  });

  it("picks each level by its place, also from a level", () => {
    openPicker(["Low", "Medium", "High"]);
    find('[data-effort-level="High"]').focus();
    for (const code of ["Digit1", "Digit2", "Digit3"]) expect(press(code)).toBe(false);
    expect(picks).toStrictEqual(["Low", "Medium", "High"]);
  });

  it("never reaches the options below the levels, nor types a character for them", () => {
    openPicker(["Low", "Medium", "High"]);
    for (const code of ["Digit4", "Digit5", "Digit9"]) expect(press(code)).toBe(false);
    expect(picks).toStrictEqual([]);
  });

  it("picks once while the key is held, and types nothing", () => {
    openPicker(claude);
    press("Digit2");
    expect(press("Digit2", { repeat: true })).toBe(false);
    expect(picks).toStrictEqual(["Low"]);
  });

  it("uses the picker with the focus while another one is closing", () => {
    openPicker(["Old"], { state: "data-closed data-ending-style" });
    openPicker(claude);
    press("Digit1");
    expect(picks).toStrictEqual(["Default"]);
  });

  it.each([
    ["the picker is closed", () => undefined],
    ["the picker is closing", () => openPicker(claude, { state: "data-closed data-ending-style" })],
    ["the levels are off", () => openPicker(claude, { attributes: "disabled" })],
    ["the model has no levels", () => openPicker([])],
    [
      "the focus is in the message box, where the key answers a question",
      () => {
        openPicker(claude);
        find("[data-testid]").focus();
      },
    ],
  ])("is left to T3 when %s", (_, setUp) => {
    setUp();
    expect(press("Digit1")).toBe(true);
    expect(picks).toStrictEqual([]);
  });

  it.each([
    ["Cmd, which picks a model", "Digit1", { altKey: false, metaKey: true }],
    ["no modifier", "Digit1", { altKey: false }],
    ["Shift too", "Digit1", { shiftKey: true }],
    ["Ctrl too, which is AltGr on Windows", "Digit1", { ctrlKey: true }],
    ["Cmd too", "Digit1", { metaKey: true }],
    ["an input method that is composing", "Digit1", { isComposing: true }],
    ["zero", "Digit0", {}],
    ["the numpad", "Numpad1", { key: "1" }],
    ["a letter", "KeyE", {}],
  ])("is left to T3 with %s", (_, code, keys) => {
    openPicker(claude);
    expect(press(code, keys)).toBe(true);
    expect(picks).toStrictEqual([]);
  });
});

it.each([
  ["MacIntel", '"⌥"'],
  ["Win32", '"Alt+"'],
  ["Linux x86_64", '"Alt+"'],
])("shows the name of the key on %s, only in this window", (system, name) => {
  platform.mockReturnValue(system);
  startEffort();
  expect(document.body.style.getPropertyValue("--t3-shortcuts-alt")).toBe(name);
  // T3 copies the attributes of the root to a thread's own window, where the keys don't work.
  expect(document.documentElement.getAttributeNames()).toStrictEqual([]);
});

describe("the numbers", async () => {
  const { default: css } = await vi.importActual<{ default: string }>("./index.css?raw");
  /** happy-dom has no `:focus-within`, and never finds an `::after`. */
  const selector = /(?<selector>\[data-slot[^{]+)::after \{/.exec(css)?.groups?.["selector"] ?? "";
  const numbered = () =>
    [...document.querySelectorAll(selector.replace(":focus-within", ":has(:focus)"))].map((label) => label.textContent);

  it.each([
    ["Claude", claude, {}],
    ["a model with more than nine levels", [...claude, "7", "8", "9", "10", "11"], {}],
    ["levels that are off", claude, { attributes: "disabled" }],
    ["a picker that is closing", claude, { state: "data-closed data-ending-style" }],
    ["a model without levels", [], {}],
  ])("are on the levels that a key picks: %s", (_, levels, options) => {
    openPicker(levels, options);
    const shown = numbered();
    for (let number = 1; number <= 9; number += 1) press(`Digit${number}`);
    expect(shown).toStrictEqual(picks);
  });

  it("are gone while the focus is outside the picker", () => {
    openPicker(claude);
    expect(numbered()).toHaveLength(claude.length);
    find("[data-testid]").focus();
    expect(numbered()).toStrictEqual([]);
  });

  it("need the name of the key, which a thread's own window doesn't have", () => {
    expect(css).toContain("content: var(--t3-shortcuts-alt) counter(");
  });
});
