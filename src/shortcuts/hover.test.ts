// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { startHover } from "./hover.ts";

/** The keys that work right now, as T3 would write them. */
let keys: Record<string, string | null> = {};
const t3ShortcutsKey = vi.fn<(command: string) => string | null | undefined>((command) => keys[command]);
const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(true);
vi.useFakeTimers();
startHover();

const wait = (time: number) => vi.advanceTimersByTimeAsync(time);

const find = (selector: string) => {
  const element = document.querySelector(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
};

/** Moves T3's tooltip to a button. T3 can name the tooltip on the button before it adds it to the page. */
const openTooltip = async (selector: string, { late = false } = {}) => {
  document.querySelector("[aria-describedby]")?.removeAttribute("aria-describedby");
  const tooltip = document.querySelector("#tip") ?? document.createElement("div");
  tooltip.id = "tip";
  tooltip.setAttribute("data-slot", "tooltip-popup");
  tooltip.innerHTML = '<div data-slot="tooltip-viewport">Text of T3</div>';
  if (!late) document.body.append(tooltip);
  find(selector).setAttribute("aria-describedby", "other tip");
  if (late) queueMicrotask(() => queueMicrotask(() => document.body.append(tooltip)));
  await wait(0);
};

const { default: css } = await vi.importActual<{ default: string }>("./index.css?raw");
/** `attr()` reads the element that the rule is for, so the key has to be on that one. */
const [, keyed = ""] =
  /\n(?<selector>[^\n{}]+)::after \{\s+content: " \(" attr\(data-t3-shortcuts-key\)/.exec(css) ?? [];
const shownKey = () => document.querySelector(keyed)?.getAttribute("data-t3-shortcuts-key") ?? null;

/** Moves the pointer onto the icon or the text in a button, and returns the title of the button. */
const hover = (selector: string) => {
  const button = find(selector);
  (button.firstElementChild ?? button).dispatchEvent(new Event("pointerover", { bubbles: true }));
  return button.getAttribute("title");
};

const page = `
  <ul>
    <li><div data-sidebar-row="env:open" aria-current="page">
      <button id="snooze"><svg class="lucide lucide-clock"></svg></button>
      <button id="settle"><svg class="lucide lucide-check"></svg></button>
    </div></li>
    <li><div data-sidebar-row="env:other"><button id="settle-other"><svg class="lucide lucide-check"></svg></button></div></li>
  </ul>
  <div data-slot="sidebar-footer">
    <button id="settings"><svg class="lucide lucide-settings"></svg></button>
    <button id="usage"><svg class="lucide lucide-chart-no-axes-column"></svg></button>
  </div>
  <div data-slot="composer-shell">
    <button id="branch" data-slot="combobox-trigger" aria-label="Branch: main"><svg class="lucide lucide-git-branch"></svg></button>
    <button id="permissions" aria-label="Permissions"><svg class="lucide lucide-lock"></svg></button>
    <button id="model" data-chat-provider-model-picker="true"><span data-chat-provider-model-picker-label="true">Neon High</span></button>
    <button id="mic" aria-label="Start voice input"><svg class="lucide lucide-mic"></svg></button>
    <button id="mode" data-composer-shortcut="composer.mode" aria-label="Permissions: Full access"><span data-composer-control-label>Full access</span></button>
    <button id="mode-icon" data-composer-shortcut="composer.mode" aria-label="Permissions: Full access"><span data-composer-control-label class="sr-only">Full access</span></button>
    <div data-composer-block-icon-only="true"><button id="mode-collapsed" data-composer-shortcut="composer.mode" aria-label="Permissions: Full access"><span data-composer-control-label>Full access</span></button></div>
    <button id="more-controls" data-composer-shortcut="composer.mode" aria-label="More composer controls"><svg class="lucide lucide-ellipsis"></svg></button>
    <button id="mode-context" data-composer-context-control="true" aria-label="Permissions: Full access"><span>Full access</span></button>
  </div>
  <div data-side-chat-pane="side-1">
    <div data-slot="composer-shell">
      <button id="side-model" data-chat-provider-model-picker="true"><span data-chat-provider-model-picker-label="true">Neon High</span></button>
    </div>
  </div>
  <div data-slot="popover-popup" data-open>
    <button id="picker-mode" data-composer-permissions-trigger="true" aria-label="Permissions: Full access">Full access</button>
  </div>
  <div id="details"><button id="branch-in-details" data-slot="combobox-trigger" aria-label="Branch: main"><svg class="lucide lucide-git-branch"></svg></button></div>
  <div data-active-tab="true">
    <button id="close" aria-label="Close Browser"><svg class="lucide lucide-x"></svg></button><button id="tab"><span>Browser</span></button>
  </div>
  <div data-active-tab="false"><button id="close-other" aria-label="Close Files"><svg class="lucide lucide-x"></svg></button></div>
  <div>
    <form data-surface-subheader>
      <button id="back"><svg class="lucide lucide-arrow-left"></svg></button>
      <button id="refresh"><svg class="lucide lucide-refresh-cw"></svg></button>
      <input id="address" data-preview-url-input aria-label="Search or enter URL" />
    </form>
    <div id="progress" data-loading="false"></div>
  </div>`;

beforeEach(() => {
  hasFocus.mockReturnValue(true);
  window.t3ShortcutsKey = t3ShortcutsKey;
  location.hash = "#/env/open?panel=browser";
  keys = {
    "usage.open": "⌘U",
    "thread.settle": "⇧⌘S",
    "composer.branch": "⇧⌘G",
    "modelPicker.toggle": "⇧⌘M",
    "composer.dictation": "⇧⌘D",
    "composer.mode": "⇧⌘A",
    "preview.refresh": "⌘R",
    "preview.focusUrl": "⌘L",
    "rightPanel.close": "⌘W",
  };
  document.body.innerHTML = page;
});

afterEach(async () => {
  document.body.innerHTML = "";
  await wait(1000);
});

describe("a button with a tooltip", () => {
  it.each([
    ["#usage", "⌘U"],
    ["#settle", "⇧⌘S"],
    ["#refresh", "⌘R"],
    ["#settings", null],
    ["#snooze", null],
    ["#back", null],
  ])("%s shows %s", async (selector, key) => {
    await openTooltip(selector);
    expect(shownKey()).toBe(key);
  });

  it("shows the key also when T3 adds the tooltip a moment later", async () => {
    await openTooltip("#usage", { late: true });
    expect(shownKey()).toBe("⌘U");
  });

  it("doesn't leave its key on the tooltip of the next button", async () => {
    await openTooltip("#usage");
    await openTooltip("#settings");
    expect(shownKey()).toBeNull();
  });

  it("keeps the key while the tooltip fades out", async () => {
    await openTooltip("#usage");
    find("#usage").removeAttribute("aria-describedby");
    await wait(1000);
    expect(shownKey()).toBe("⌘U");
  });

  it("shows a changed key, and nothing once the key stops working", async () => {
    await openTooltip("#usage");
    keys["usage.open"] = "⌥⌘U";
    await wait(100);
    expect(shownKey()).toBe("⌥⌘U");
    keys["usage.open"] = null;
    await wait(100);
    expect(shownKey()).toBeNull();
  });

  it("stops looking at the key once the tooltip is gone", async () => {
    await openTooltip("#usage");
    expect(vi.getTimerCount()).toBe(1);
    find("#tip").remove();
    await wait(100);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("shows no key while Refresh is Stop", async () => {
    find("#progress").setAttribute("data-loading", "true");
    await openTooltip("#refresh");
    expect(shownKey()).toBeNull();
  });

  it("shows the key on a thread whose name has special characters in the address", async () => {
    find("[aria-current]").setAttribute("data-sidebar-row", "env:thread:a%3Ab");
    location.hash = `#/env/${encodeURIComponent("thread:a%3Ab")}`;
    await openTooltip("#settle");
    expect(shownKey()).toBe("⇧⌘S");
  });

  it("shows no key to settle a thread that isn't open", async () => {
    await openTooltip("#settle-other");
    expect(shownKey()).toBeNull();
    // T3 marks the parent as current, but the key settles the open subagent.
    location.hash = "#/env/subagent";
    await openTooltip("#settle");
    expect(shownKey()).toBeNull();
  });
});

describe("a button without a tooltip", () => {
  it.each([
    ["#branch", "Branch: main · ⇧⌘G"],
    ["#address", "Search or enter URL (⌘L)"],
    ["#close", "Close Browser (⌘W)"],
    ["#permissions", null],
    ["#branch-in-details", null],
    ["#close-other", null],
    ["#tab", null],
  ])("%s gets the title %s", (selector, title) => {
    expect(hover(selector)).toBe(title);
  });

  it("follows the branch and the key, and loses the title once the key stops working", () => {
    hover("#branch");
    find("#branch").setAttribute("aria-label", "Branch: next");
    keys["composer.branch"] = "⌥⌘G";
    expect(hover("#branch")).toBe("Branch: next · ⌥⌘G");
    keys["composer.branch"] = null;
    expect(hover("#branch")).toBeNull();
  });
});

describe("inline composer keys", () => {
  const inline = (selector: string) => find(selector).getAttribute("data-t3-shortcuts-inline");

  it("shows live keys on the main model picker, microphone, and visible permission pills only", async () => {
    await wait(100);
    expect(inline("#model")).toBe("⇧⌘M");
    expect(inline("#mic")).toBe("⇧⌘D");
    expect(inline("#mode")).toBe("⇧⌘A");
    expect(inline("#mode-context")).toBe("⇧⌘A");
    expect(inline("#picker-mode")).toBe("⇧⌘A");
    // Collapsed/icon-only pills, overflow button, side-pane composer, and unrelated buttons stay clean.
    expect(inline("#mode-icon")).toBeNull();
    expect(inline("#mode-collapsed")).toBeNull();
    expect(inline("#more-controls")).toBeNull();
    expect(inline("#side-model")).toBeNull();
    expect(inline("#permissions")).toBeNull();
  });

  it("looks again when the window gets the focus, without a click", async () => {
    keys["modelPicker.toggle"] = null;
    await wait(100);
    expect(inline("#model")).toBeNull();
    keys["modelPicker.toggle"] = "⇧⌘M";
    window.dispatchEvent(new Event("focus"));
    expect(inline("#model")).toBe("⇧⌘M");
  });

  it("are gone while the window has no focus, and so is the key in an open tooltip", async () => {
    await openTooltip("#usage");
    expect([inline("#model"), shownKey()]).toStrictEqual(["⇧⌘M", "⌘U"]);
    hasFocus.mockReturnValue(false);
    window.dispatchEvent(new Event("blur"));
    expect([inline("#model"), shownKey(), hover("#branch")]).toStrictEqual([null, null, null]);
    hasFocus.mockReturnValue(true);
    window.dispatchEvent(new Event("focus"));
    expect([inline("#model"), shownKey()]).toStrictEqual(["⇧⌘M", "⌘U"]);
  });

  it("hides inline keys when disabled, when a dialog or command palette is open, or when focus enters the terminal", async () => {
    await wait(100);
    find("#mic").setAttribute("aria-disabled", "true");
    await wait(100);
    expect(inline("#mic")).toBeNull();

    keys["modelPicker.toggle"] = null;
    keys["composer.mode"] = null;
    document.body.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(inline("#model")).toBeNull();
    expect(inline("#picker-mode")).toBeNull();

    keys["modelPicker.toggle"] = "⌥⌘M";
    document.body.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    expect(inline("#model")).toBe("⌥⌘M");

    document.body.insertAdjacentHTML("beforeend", '<div data-slot="command-dialog-popup" data-open></div>');
    await wait(100);
    expect(inline("#model")).toBeNull();
  });
});

it("changes nothing when the patch found no keys in T3", async () => {
  delete window.t3ShortcutsKey;
  await openTooltip("#usage");
  await wait(100);
  expect(shownKey()).toBeNull();
  expect(hover("#branch")).toBeNull();
  expect(find("#model").getAttribute("data-t3-shortcuts-inline")).toBeNull();
});
