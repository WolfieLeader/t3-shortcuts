// Deletes the open thread: Cmd+Shift+Backspace, or Ctrl+Shift+Backspace outside macOS. T3 asks first.
import { readAddress, type Target } from "./address.ts";
import { hasMessage, hasModifier, isMac, onWindowFocus } from "./answer.ts";
import { contextMenu, deepActiveElement, isTypingElsewhere, openDialog, openOverlay, targetOf } from "./focus.ts";

declare global {
  interface Window {
    /** The patch adds both: what T3 knows about a thread, and what "Delete" does in T3's menu of a thread. */
    readonly t3ShortcutsThread?: (target: Target) => { readonly thread: { readonly settledOverride?: unknown } } | null;
    readonly t3ShortcutsDelete?: (target: Target) => Promise<{ readonly _tag: "Success" | "Failure" }>;
  }
}

/** T3 writes "Settled 2h ago · Un-settle" there, first for the open thread and then for one in a side panel. */
const statusLine = "[data-chat-thread-status-line]";
const hint = "data-t3-shortcuts-delete";
const unsettleHint = "data-t3-shortcuts-unsettle";

/** The open thread, while the window has the focus and nothing in `blocker` is open. */
export const findThread = (blocker: string) => {
  if (!document.hasFocus() || document.querySelector(blocker) !== null) return undefined;
  const target = readAddress();
  const found = target && window.t3ShortcutsThread?.(target);
  return found ? { target, isSettled: found.thread.settledOverride === "settled" } : undefined;
};

/** The thread that the key deletes. In an open menu, the key is for the thread of that menu: see `menu.ts`. */
const findDeletable = () =>
  hasMessage() || isTypingElsewhere(deepActiveElement()) ? undefined : findThread(`${openDialog}, ${contextMenu}`);

export const deleteKey = () => (isMac() ? "⇧⌘⌫" : "Ctrl+Shift+⌫");

const askAndDelete = async (target: Target) => {
  const result = await window.t3ShortcutsDelete?.(target);
  if (result?._tag === "Failure") window.alert("T3 could not delete this thread.");
};

export const startDelete = () => {
  let timer: number | undefined;
  const update = () => {
    window.clearTimeout(timer);
    timer = undefined;
    const line = document.querySelector(statusLine);
    // The line of a settled thread. For any other thread, the first line can be the one of a side panel.
    if (findDeletable()?.isSettled) line?.setAttribute(hint, deleteKey());
    else line?.removeAttribute(hint);

    const button =
      line !== null && line.querySelector(".lucide-clock") === null
        ? line.querySelector<HTMLButtonElement>("button:not(:disabled)")
        : null;
    const separator = button?.previousElementSibling instanceof HTMLElement ? button.previousElementSibling : button;
    const unsettleKey =
      findThread(openOverlay)?.isSettled && button !== null ? window.t3ShortcutsKey?.("thread.settle") : null;
    for (const shown of document.querySelectorAll(`[${unsettleHint}]`)) {
      if (shown !== separator || !unsettleKey) shown.removeAttribute(unsettleHint);
    }
    if (unsettleKey && separator !== null && separator.getAttribute(unsettleHint) !== unsettleKey) {
      separator.setAttribute(unsettleHint, unsettleKey);
    }
  };
  const schedule = () => {
    timer ??= window.setTimeout(update, 100);
  };
  new MutationObserver(schedule).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["disabled", "data-open", "data-ending-style"],
  });
  document.addEventListener("focusin", schedule, { capture: true });
  document.addEventListener("focusout", schedule, { capture: true });
  onWindowFocus(update);

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Backspace" || !hasModifier(event, true) || isTypingElsewhere(targetOf(event))) return;
      const found = findDeletable();
      if (found === undefined) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) void askAndDelete(found.target);
    },
    { capture: true },
  );
};
