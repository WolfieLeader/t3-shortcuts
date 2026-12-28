// Opens the next thread that waits for an approval: Cmd+Shift+Y, or Ctrl+Shift+Y outside macOS.
import { hasModifier, isMac, isTypingElsewhere, onWindowFocus } from "./answer.ts";

/** The threads in T3's sidebar, not the headings of groups. T3 keeps them in the page while the sidebar is closed. */
const threadRows = "[data-app-sidebar] [data-thread-item] [data-sidebar-row]";
/** The hole in the shield next to "Approval". T3 translates the word, and has this shape only here. */
const approvalIcon = 'mask path[d="M12 8v4M12 16h.01"]';
/** T3's own list of recent threads doesn't open on top of these either. */
export const openDialog = ["dialog", "alert-dialog", "command-dialog", "sheet"]
  .map((name) => `[data-slot="${name}-popup"]:is([data-open], [data-ending-style])`)
  .join();
/** Full overlay set that blocks T3's thread shortcuts such as settle/un-settle. */
export const openOverlay = [
  openDialog,
  ...["menu", "select", "popover", "combobox", "autocomplete"].map(
    (name) => `[data-slot="${name}-popup"]:is([data-open], [data-ending-style])`,
  ),
  '[data-slot="sidebar"][data-mobile="true"]:is([data-open], [data-ending-style])',
].join();
const hint = "data-t3-shortcuts-next";

/** The first waiting thread below the open one, or else the first one from the top. */
const findNext = () => {
  if (!document.hasFocus() || document.querySelector(openDialog) !== null) return undefined;
  const rows = [...document.querySelectorAll<HTMLElement>(threadRows)];
  const open = rows.findIndex((row) => row.getAttribute("aria-current") === "page");
  // Without an open thread the first part has all of them.
  return [...rows.slice(open + 1), ...rows.slice(0, open)].find((row) => row.querySelector(approvalIcon) !== null);
};

/** A keyboard for another alphabet types its own letter with this key, such as "Н". */
const isLetterY = ({ key, code }: KeyboardEvent) =>
  key.toLowerCase() === "y" || (code === "KeyY" && !/^[a-z]$/i.test(key));

export const startNext = () => {
  let timer: number | undefined;
  /** Shows the key on the thread that it opens, and keeps looking for as long as a thread waits. */
  const update = () => {
    window.clearTimeout(timer);
    timer = undefined;
    const next = isTypingElsewhere(document.activeElement) ? undefined : findNext();
    const status = next?.querySelector(approvalIcon)?.closest("svg")?.parentElement;
    for (const shown of document.querySelectorAll(`[${hint}]`)) {
      if (shown !== status) shown.removeAttribute(hint);
    }
    status?.setAttribute(hint, isMac() ? "⇧⌘Y" : "Ctrl+Shift+Y");
    if (document.querySelector(approvalIcon) !== null) timer = window.setTimeout(update, 100);
  };
  new MutationObserver(() => {
    timer ??= window.setTimeout(update, 100);
  }).observe(document.body, { childList: true, subtree: true });
  onWindowFocus(update);

  let opened = false;
  window.addEventListener(
    "keydown",
    (event) => {
      if (!hasModifier(event, true) || !isLetterY(event)) return;
      if (!event.repeat) {
        const next = isTypingElsewhere(event.target) ? undefined : findNext();
        next?.click();
        opened = next !== undefined;
      }
      // T3 must not see this press, nor its repeats while the key is held.
      if (opened) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    { capture: true },
  );
};
