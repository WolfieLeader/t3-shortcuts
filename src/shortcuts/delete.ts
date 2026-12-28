// Deletes the open thread if it is settled: Cmd+Shift+Backspace, or Ctrl+Shift+Backspace outside macOS. T3 asks first.
import { readAddress, type Target } from "./address.ts";
import { hasMessage, hasModifier, isMac, onWindowFocus } from "./answer.ts";
import { deepActiveElement, isTypingElsewhere, openDialog, openOverlay, targetOf } from "./focus.ts";

declare global {
  interface Window {
    /** The patch adds both: what T3 knows about a thread, and what "Delete" does in T3's menu of a thread. */
    readonly t3ShortcutsThread?: (target: Target) => { readonly thread: { readonly settledOverride?: unknown } } | null;
    readonly t3ShortcutsDelete?: (target: Target) => Promise<{ readonly _tag: "Success" | "Failure" }>;
    /** The patch asks this for the key next to "Delete" in that menu. */
    t3ShortcutsDeleteKey?: () => string | undefined;
  }
}

/** T3 writes "Settled 2h ago · Un-settle" there, first for the open thread and then for one in a side panel. */
const statusLine = "[data-chat-thread-status-line]";
const hint = "data-t3-shortcuts-delete";
const unsettleHint = "data-t3-shortcuts-unsettle";

/** The open thread if it is settled, the window has the focus, and no overlay blocks T3's settle shortcut. */
const isSettled = (blocker = openDialog) => {
  if (!document.hasFocus() || document.querySelector(blocker) !== null) return undefined;
  const target = readAddress();
  const found = target && window.t3ShortcutsThread?.(target);
  return found?.thread.settledOverride === "settled" ? target : undefined;
};

const findSettled = () => (hasMessage() || isTypingElsewhere(deepActiveElement()) ? undefined : isSettled(openDialog));

/** The key, while it works. */
const readKey = () => findSettled() && (isMac() ? "⇧⌘⌫" : "Ctrl+Shift+⌫");

const askAndDelete = async (target: Target) => {
  const result = await window.t3ShortcutsDelete?.(target);
  if (result?._tag === "Failure") window.alert("T3 could not delete this thread.");
};

export const startDelete = () => {
  window.t3ShortcutsDeleteKey = readKey;
  let timer: number | undefined;
  const update = () => {
    window.clearTimeout(timer);
    timer = undefined;
    const line = document.querySelector(statusLine);
    const key = readKey();
    if (key === undefined) line?.removeAttribute(hint);
    else line?.setAttribute(hint, key);

    const button =
      line !== null && line.querySelector(".lucide-clock") === null
        ? line.querySelector<HTMLButtonElement>("button:not(:disabled)")
        : null;
    const separator = button?.previousElementSibling instanceof HTMLElement ? button.previousElementSibling : button;
    const unsettleKey =
      isSettled(openOverlay) !== undefined && button !== null ? window.t3ShortcutsKey?.("thread.settle") : null;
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
      const target = findSettled();
      if (target === undefined) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) void askAndDelete(target);
    },
    { capture: true },
  );
};
