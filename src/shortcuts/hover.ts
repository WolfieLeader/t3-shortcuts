// Adds T3's own keys to the hover text of buttons that have a key and don't say so,
// and shows live inline keys on the main composer controls while they work.
import { readAddress } from "./address.ts";
import { onWindowFocus } from "./answer.ts";
import { openDialog } from "./focus.ts";

declare global {
  interface Window {
    /** The patch adds this. It gives T3's label for the key of a command, or null if no key runs it where the focus is. */
    t3ShortcutsKey?: (command: string) => string | null | undefined;
  }
}

/** T3's label for the key of a command, while the key works. */
const keyOf = (command: string) => (document.hasFocus() ? window.t3ShortcutsKey?.(command) : undefined);

const messageBox = '[data-slot="composer-shell"]';
const inlineHint = "data-t3-shortcuts-inline";

/** Composer controls that show T3's live key directly on the button while it works. */
const inlineButtons = [
  ["modelPicker.toggle", `${messageBox} button[data-chat-provider-model-picker="true"]:not(:disabled)`],
  [
    "composer.dictation",
    `${messageBox} button:not(:disabled):not([aria-disabled="true"]):has(svg.lucide-mic, svg.text-destructive rect)`,
  ],
  [
    "composer.mode",
    [
      "button[data-composer-permissions-trigger]:not(:disabled)",
      `${messageBox} button[data-composer-shortcut="composer.mode"]:not(:disabled):has([data-composer-control-label]:not(.sr-only))`,
      `${messageBox} button[data-composer-context-control][aria-label^="Permissions:"]:not(:disabled)`,
    ].join(", "),
  ],
] as const;

/** Excludes side-pane composers and icon-only collapsed composer blocks (happy-dom ignores complex `:not()` selectors). */
const isEligibleInline = (button: Element) =>
  button.closest('[data-side-chat-pane], [data-composer-block-icon-only="true"]') === null;

/** Buttons with a tooltip. `index.css` adds the key to its text. */
const withTooltip = [
  ["usage.open", '[data-slot="sidebar-footer"] button:has(.lucide-chart-no-axes-column)'],
  ["thread.settle", "[data-sidebar-row] button:has(.lucide-check, .lucide-undo-2)"],
  // While a page loads, the same button stops it. The key doesn't.
  ["preview.refresh", ':has(> [data-loading="false"]) > [data-surface-subheader] button:has(.lucide-refresh-cw)'],
] as const;

/** Buttons without one, which get a `title`. */
const withoutTooltip = [
  ["composer.branch", `${messageBox} [data-slot="combobox-trigger"]:has(.lucide-git-branch)`],
  ["preview.focusUrl", "[data-preview-url-input]"],
  ["rightPanel.close", '[data-active-tab="true"] > button:has(.lucide-x)'],
] as const;

const commandOf = (button: Element, buttons: typeof withTooltip | typeof withoutTooltip) =>
  buttons.find(([, selector]) => button.matches(selector))?.[0];

/** The key settles the thread in the address. T3 also marks the parent of an open subagent as the current row. */
const isOpenThread = (button: Element) => {
  const open = readAddress();
  const row = button.closest("[data-sidebar-row]")?.getAttribute("data-sidebar-row");
  return open !== undefined && row === `${open.environmentId}:${open.threadId}`;
};

/** T3 has one tooltip for all buttons. The button that it is for names it, and no button does while it fades out. */
const updateTooltip = (tooltip: Element) => {
  const button = document.querySelector(`[aria-describedby~="${tooltip.id}"]`);
  if (button === null) return;
  const command = commandOf(button, withTooltip);
  const works = command !== undefined && (command !== "thread.settle" || isOpenThread(button));
  const key = works ? keyOf(command) : undefined;
  const text = tooltip.querySelector('[data-slot="tooltip-viewport"]');
  if (key) text?.setAttribute("data-t3-shortcuts-key", key);
  else text?.removeAttribute("data-t3-shortcuts-key");
};

const updateTitle = ({ target }: Event) => {
  const button = target instanceof Element ? target.closest("button, input") : null;
  const command = button === null ? undefined : commandOf(button, withoutTooltip);
  if (button === null || command === undefined) return;
  const name = button.getAttribute("aria-label") ?? "";
  const key = keyOf(command);
  // T3 writes "Permissions · ⇧⌘A" in the message box, and "Go back (⌘[)" everywhere else.
  if (key) button.setAttribute("title", button.matches(`${messageBox} *`) ? `${name} · ${key}` : `${name} (${key})`);
  else button.removeAttribute("title");
};

const updateInline = () => {
  const active = new Map<Element, string>();
  if (document.querySelector(openDialog) === null) {
    for (const [command, selector] of inlineButtons) {
      const key = keyOf(command);
      if (!key) continue;
      for (const button of document.querySelectorAll(selector)) {
        if (isEligibleInline(button)) active.set(button, key);
      }
    }
  }
  for (const shown of document.querySelectorAll(`[${inlineHint}]`)) {
    if (!active.has(shown)) shown.removeAttribute(inlineHint);
  }
  for (const [button, key] of active) {
    if (button.getAttribute(inlineHint) !== key) button.setAttribute(inlineHint, key);
  }
};

export const startHover = () => {
  let timer: number | undefined;
  /** Keeps looking while a tooltip is open, because its key can stop working, and refreshes inline composer keys. */
  const update = () => {
    window.clearTimeout(timer);
    updateInline();
    const tooltips = document.querySelectorAll('[data-slot="tooltip-popup"]');
    for (const tooltip of tooltips) updateTooltip(tooltip);
    timer = tooltips.length > 0 ? window.setTimeout(update, 100) : undefined;
  };
  new MutationObserver((records) => {
    if (records.some((record) => record.attributeName === "aria-describedby")) {
      update();
      // T3 can name a tooltip just before it adds it.
      timer ??= window.setTimeout(update);
      return;
    }
    timer ??= window.setTimeout(update, 100);
  }).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "aria-describedby",
      "disabled",
      "aria-disabled",
      "data-open",
      "data-ending-style",
      "data-composer-block-icon-only",
    ],
  });

  updateInline();
  document.addEventListener("focusin", updateInline, { capture: true });
  document.addEventListener("focusout", updateInline, { capture: true });
  onWindowFocus(update);
  document.addEventListener("pointerover", updateTitle, { capture: true });
};
