// Adds T3's own keys to the hover text of buttons that have a key and don't say so.
import { readAddress } from "./address.ts";

declare global {
  interface Window {
    /** The patch adds this. It gives T3's label for the key of a command, or null if no key runs it where the focus is. */
    t3ShortcutsKey?: (command: string) => string | null | undefined;
  }
}

const messageBox = '[data-slot="composer-shell"]';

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
  const key = works ? window.t3ShortcutsKey?.(command) : undefined;
  const text = tooltip.querySelector('[data-slot="tooltip-viewport"]');
  if (key) text?.setAttribute("data-t3-shortcuts-key", key);
  else text?.removeAttribute("data-t3-shortcuts-key");
};

const updateTitle = ({ target }: Event) => {
  const button = target instanceof Element ? target.closest("button, input") : null;
  const command = button === null ? undefined : commandOf(button, withoutTooltip);
  if (button === null || command === undefined) return;
  const name = button.getAttribute("aria-label") ?? "";
  const key = window.t3ShortcutsKey?.(command);
  // T3 writes "Permissions · ⇧⌘A" in the message box, and "Go back (⌘[)" everywhere else.
  if (key) button.setAttribute("title", button.matches(`${messageBox} *`) ? `${name} · ${key}` : `${name} (${key})`);
  else button.removeAttribute("title");
};

export const startHover = () => {
  let timer: number | undefined;
  /** Keeps looking while a tooltip is open, because its key can stop working. */
  const update = () => {
    window.clearTimeout(timer);
    const tooltips = document.querySelectorAll('[data-slot="tooltip-popup"]');
    for (const tooltip of tooltips) updateTooltip(tooltip);
    timer = tooltips.length > 0 ? window.setTimeout(update, 100) : undefined;
  };
  new MutationObserver(() => {
    update();
    // T3 can name a tooltip just before it adds it.
    timer ??= window.setTimeout(update);
  }).observe(document.body, { attributeFilter: ["aria-describedby"], subtree: true });

  document.addEventListener("pointerover", updateTitle, { capture: true });
};
