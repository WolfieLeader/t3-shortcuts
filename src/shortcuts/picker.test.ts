// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { addFileEditor, pressIn } from "./fixtures.ts";
import { startPicker } from "./picker.ts";

const claude = ["Default", "Low", "Medium", "High", "Extra High", "Max"];
let picks: string[] = [];
const platform = vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(true);
startPicker();
let heard = false;
document.addEventListener("keydown", () => (heard = true), { capture: true });

const find = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
};

const accounts = ["Favorites", "Codex", "Work", "Home"];

/** Adds a model picker the way T3 does: other options below the levels, and the speed in the footer. */
const openPicker = (
  levels: readonly string[],
  { state = "data-open", attributes = "", providers = accounts, off = [] as readonly string[] } = {},
) => {
  const popover = document.createElement("div");
  popover.innerHTML = `<div data-slot="popover-popup" ${state}>
    <input value="opus" />
    <div data-model-picker-sidebar="true">
      <div data-model-picker-selected-indicator="true"></div>
      ${providers.map((name) => `<div data-model-picker-provider="${name}">${off.includes(name) ? `<span><button disabled>${name}</button></span>` : `<button>${name}</button>`}</div>`).join("")}
      <button>Add provider</button>
    </div>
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
  hasFocus.mockReturnValue(true);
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

describe("Option, Shift and a number", () => {
  it("picks that provider from the model search, which keeps the focus and gets no character", () => {
    openPicker(claude);
    expect(press("Digit3", { shiftKey: true, key: "‹" })).toBe(false);
    expect(picks).toStrictEqual(["Work"]);
    expect(document.activeElement).toBe(find("input"));
  });

  it("leaves out a provider that can't be used, and never adds one", () => {
    openPicker(claude, { off: ["Codex"] });
    for (const code of ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"]) {
      expect(press(code, { shiftKey: true })).toBe(false);
    }
    expect(picks).toStrictEqual(["Favorites", "Work", "Home"]);
  });

  it("is left to T3 while a search hides the providers", () => {
    openPicker(claude, { providers: [] });
    expect(press("Digit1", { shiftKey: true })).toBe(true);
    expect(picks).toStrictEqual([]);
  });
});

describe("permissions and option menus", () => {
  const openPermissions = ({ off = [] as readonly string[], state = "data-open" } = {}) => {
    const popup = document.createElement("div");
    popup.innerHTML = `<div data-slot="menu-popup" ${state}>
      <div data-composer-permissions="true">
        <div role="radiogroup">
          ${["Approval required", "Auto-accept edits", "Auto", "Full access"]
            .map(
              (label) =>
                `<div role="menuitemradio" tabindex="0" ${off.includes(label) ? 'data-disabled="" aria-disabled="true"' : ""}>${label}</div>`,
            )
            .join("")}
        </div>
      </div>
    </div>`;
    popup.addEventListener("click", ({ target }) => {
      if (target instanceof HTMLElement && target.getAttribute("role") === "menuitemradio") {
        picks.push(target.textContent);
      }
    });
    document.body.append(popup);
    popup.querySelector<HTMLElement>('[role="menuitemradio"]:not([data-disabled])')?.focus();
  };

  it("picks permission modes with both bare numbers and Option+number, skipping disabled ones", () => {
    openPermissions({ off: ["Auto-accept edits"] });
    expect(press("Digit2", { altKey: false })).toBe(false);
    expect(press("Digit3", { altKey: true })).toBe(false);
    expect(picks).toStrictEqual(["Auto", "Full access"]);
  });

  it("picks model option submenu items with both bare numbers and Option+number", () => {
    const popup = document.createElement("div");
    popup.innerHTML = `<div data-slot="menu-popup" data-open data-model-picker-option-menu="true">
      <div role="menuitemradio" tabindex="0">Standard</div>
      <div role="menuitemradio" tabindex="0">Priority</div>
    </div>`;
    popup.addEventListener("click", ({ target }) => {
      if (target instanceof HTMLElement && target.getAttribute("role") === "menuitemradio") {
        picks.push(target.textContent);
      }
    });
    document.body.append(popup);
    popup.querySelector<HTMLElement>('[role="menuitemradio"]')?.focus();
    expect(press("Digit2", { altKey: false })).toBe(false);
    expect(press("Digit1", { altKey: true })).toBe(false);
    expect(picks).toStrictEqual(["Priority", "Standard"]);
  });

  it("also picks effort levels with bare numbers when focus is on a level instead of search", () => {
    openPicker(["Low", "Medium", "High"]);
    find('[data-effort-level="High"]').focus();
    expect(press("Digit2", { altKey: false })).toBe(false);
    expect(picks).toStrictEqual(["Medium"]);
  });
});

describe("question options with Option and a number", () => {
  let covered = false;
  const openQuestion = (options: readonly string[], { disabled = false, withPreview = false } = {}) => {
    covered = false;
    const card = document.createElement("div");
    card.innerHTML = `<div data-pending-user-input-options="${options.length}">
      <div role="group">
        ${options
          .map(
            (label, index) =>
              `<div><button type="button" data-option-index="${index}" ${disabled ? "disabled" : ""}>${label}</button>${
                withPreview && index === 0
                  ? '<div class="preview"><button type="button">Wrap</button><button type="button">Copy</button></div>'
                  : ""
              }</div>`,
          )
          .join("")}
      </div>
    </div>`;
    card.addEventListener("click", ({ target }) => {
      if (target instanceof HTMLButtonElement) picks.push(target.textContent);
    });
    document.body.append(card);
    document.elementFromPoint = (x) => (covered ? document.body : document.querySelector(`[data-option-index="${x}"]`));
    vi.spyOn(HTMLButtonElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return new DOMRect(Number(this.dataset["optionIndex"] ?? -1), 0, 0, 0);
    });
    card.querySelector("button")?.focus();
  };

  it("keeps Option+number working after focus leaves the composer, ignoring Markdown preview buttons", () => {
    openQuestion(["First", "Second", "Third"], { withPreview: true });
    expect(press("Digit2", { key: "™" })).toBe(false);
    expect(picks).toStrictEqual(["Second"]);
  });

  it("leaves Option+number to T3 when focus is in the composer, side pane, terminal, dialog, or options are covered", () => {
    openQuestion(["First", "Second"]);
    find('[data-testid="composer-editor"]').focus();
    expect(press("Digit1")).toBe(true);
    expect(picks).toStrictEqual([]);

    document.body.insertAdjacentHTML(
      "beforeend",
      '<div data-side-chat-pane="side-1"><button id="side-btn">Side</button></div>',
    );
    find("#side-btn").focus();
    expect(press("Digit1")).toBe(true);

    document.body.insertAdjacentHTML("beforeend", '<div data-terminal-owner tabindex="0"></div>');
    find("[data-terminal-owner]").focus();
    expect(press("Digit1")).toBe(true);

    document.body.insertAdjacentHTML("beforeend", '<div data-slot="command-dialog-popup" data-open></div>');
    find("[data-pending-user-input-options] button").focus();
    expect(press("Digit1")).toBe(true);
    find('[data-slot="command-dialog-popup"]').remove();

    covered = true;
    find("[data-pending-user-input-options] button").focus();
    expect(press("Digit1")).toBe(true);
    expect(picks).toStrictEqual([]);
  });

  it("types a character in T3's file editor, which is in a shadow root", () => {
    openQuestion(["First", "Second"]);
    const editor = addFileEditor();
    editor.focus();
    expect(pressIn(editor, { code: "Digit1", altKey: true })).toBe(true);
    expect(picks).toStrictEqual([]);
  });
});

it.each([
  ["MacIntel", '"⌥"'],
  ["Win32", '"Alt+"'],
  ["Linux x86_64", '"Alt+"'],
])("shows the name of the key on %s, only in this window", (system, name) => {
  platform.mockReturnValue(system);
  startPicker();
  expect(document.body.style.getPropertyValue("--t3-shortcuts-alt")).toBe(name);
  expect(document.body.style.getPropertyValue("--t3-shortcuts-only")).toBe('""');
  // T3 copies the attributes of the root to a thread's own window, where the keys don't work.
  expect(document.documentElement.getAttributeNames()).toStrictEqual([]);
});

describe("the numbers", async () => {
  const { default: css } = await vi.importActual<{ default: string }>("./index.css?raw");
  /** happy-dom has no `:nth-child(… of …)`, and never finds an `::after`. */
  const numbered = (kind: "effort-level" | "provider") => {
    const selector = new RegExp(`(\\[data-t3-shortcuts-picker[^{}]+${kind}\\][^{}]+?)::after \\{`).exec(css)?.[1] ?? "";
    const firstNine = /:nth-child\(-n \+ 9 of (.+\)\))\)/;
    const choice = firstNine.exec(selector)?.[1] ?? ":not(*)";
    const rows = document.querySelectorAll(`[data-model-picker-provider]${choice}`);
    for (const row of [...rows].slice(0, 9)) row.setAttribute("data-first-nine", "");
    const labels = selector.replace(firstNine, "[data-first-nine]");
    return [...document.querySelectorAll(labels)].map((label) => label.textContent);
  };

  it.each([
    ["Claude", claude, {}],
    ["a model with more than nine levels", [...claude, "7", "8", "9", "10", "11"], {}],
    ["levels that are off", claude, { attributes: "disabled" }],
    ["a provider that is off", claude, { off: ["Codex", "Home"] }],
    [
      "more than nine providers, and one that is off",
      claude,
      { providers: [...accounts, "5", "6", "7", "8", "9", "10", "11"], off: ["Codex"] },
    ],
    ["a picker that is closing", claude, { state: "data-closed data-ending-style" }],
    ["a model without levels", [], {}],
  ])("are on what a key picks: %s", (_, levels, options) => {
    openPicker(levels, options);
    for (const [kind, shiftKey] of [
      ["effort-level", false],
      ["provider", true],
    ] as const) {
      picks = [];
      const shown = numbered(kind);
      for (let number = 1; number <= 9; number += 1) press(`Digit${number}`, { shiftKey });
      expect(shown).toStrictEqual(picks);
    }
  });

  it("are gone while the focus is outside the picker", () => {
    openPicker(claude);
    expect(numbered("effort-level")).toHaveLength(claude.length);
    expect(numbered("provider")).toHaveLength(accounts.length);
    find("[data-testid]").focus();
    expect([...numbered("effort-level"), ...numbered("provider")]).toStrictEqual([]);
  });

  it("are gone while the window has no focus, and back once it has", () => {
    openPicker(claude);
    hasFocus.mockReturnValue(false);
    window.dispatchEvent(new Event("blur"));
    expect([...numbered("effort-level"), ...numbered("provider")]).toStrictEqual([]);
    expect(document.querySelector("[data-t3-shortcuts-picker]")).toBeNull();
    hasFocus.mockReturnValue(true);
    window.dispatchEvent(new Event("focus"));
    expect(numbered("effort-level")).toHaveLength(claude.length);
    expect(numbered("provider")).toHaveLength(accounts.length);
  });

  it("stay when T3 takes away what had the focus, and pick without a click first", () => {
    openPicker(claude);
    document.querySelector("input")?.blur();
    expect(document.activeElement).toBe(document.body);
    expect(numbered("effort-level")).toHaveLength(claude.length);
    expect(press("Digit2")).toBe(false);
    expect(press("Digit3", { shiftKey: true })).toBe(false);
    expect(picks).toStrictEqual(["Low", "Work"]);
  });

  it("are only in the menu on top while the focus is nowhere", () => {
    openPicker(claude);
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div data-slot="menu-popup" data-open><div data-composer-permissions>
        <div role="menuitemradio">Supervised</div><div role="menuitemradio">Full access</div>
      </div></div><div data-slot="popover-popup" data-open>A tip that has nothing to pick</div>`,
    );
    find('[role="menuitemradio"]').parentElement?.addEventListener("click", ({ target }) => {
      if (target instanceof HTMLElement) picks.push(target.textContent);
    });
    document.querySelector("input")?.blur();
    expect(numbered("effort-level")).toStrictEqual([]);
    expect(document.querySelector('[data-slot="menu-popup"][data-t3-shortcuts-picker]')).not.toBeNull();
    expect(press("Digit2", { altKey: false })).toBe(false);
    expect(picks).toStrictEqual(["Full access"]);
  });

  it("are gone behind a question of T3 while the focus is nowhere", () => {
    openPicker(claude);
    document.body.insertAdjacentHTML("beforeend", '<div data-slot="alert-dialog-popup" data-open></div>');
    document.querySelector("input")?.blur();
    expect(numbered("effort-level")).toStrictEqual([]);
    expect(press("Digit1")).toBe(true);
    expect(picks).toStrictEqual([]);
  });

  it("matches T3's real DOM for permissions and same-element option menus in CSS", () => {
    expect(css).toContain("[data-t3-shortcuts-picker][data-open][data-model-picker-option-menu]");
    const popup = document.createElement("div");
    popup.innerHTML = `<div data-slot="menu-popup" data-open data-model-picker-option-menu="true">
      <div role="menuitemradio" tabindex="0">Standard</div>
      <div role="menuitemradio" tabindex="0" data-disabled="" aria-disabled="true">Off</div>
      <div role="menuitemradio" tabindex="0">Priority</div>
    </div>`;
    document.body.append(popup);
    popup.querySelector<HTMLElement>('[role="menuitemradio"]')?.focus();
    const matched = popup.querySelectorAll(
      '[data-t3-shortcuts-picker][data-open][data-model-picker-option-menu] [role="menuitemradio"]:not(:disabled, [data-disabled], [aria-disabled="true"])',
    );
    expect([...matched].map((element) => element.textContent)).toStrictEqual(["Standard", "Priority"]);
  });

  it("need what only this window has, as the keys don't work in a thread's own window", () => {
    const numbers = css.match(/content: .*counter\(.*/g);
    expect(numbers).toHaveLength(5);
    for (const number of numbers ?? []) expect(number).toMatch(/^content: var\(--t3-shortcuts-(?:alt|only)\) /);
  });
});
