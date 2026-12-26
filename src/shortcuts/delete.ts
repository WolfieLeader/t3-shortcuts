// Deletes the open thread if it is settled: Cmd+Shift+Backspace, or Ctrl+Shift+Backspace outside macOS. T3 asks first.
import { readAddress, type Target } from "./address.ts";
import { hasMessage, hasModifier, isMac, isTypingElsewhere } from "./answer.ts";
import { openDialog } from "./next.ts";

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

const findSettled = () => {
  if (hasMessage() || document.querySelector(openDialog) !== null) return undefined;
  const target = readAddress();
  const found = target && window.t3ShortcutsThread?.(target);
  return found?.thread.settledOverride === "settled" ? target : undefined;
};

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
    timer = undefined;
    const line = document.querySelector(statusLine);
    const key = readKey();
    if (key === undefined) line?.removeAttribute(hint);
    else line?.setAttribute(hint, key);
  };
  new MutationObserver(() => {
    timer ??= window.setTimeout(update, 100);
  }).observe(document.body, { childList: true, subtree: true });

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Backspace" || !hasModifier(event, true) || isTypingElsewhere(event.target)) return;
      const target = findSettled();
      if (target === undefined) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) void askAndDelete(target);
    },
    { capture: true },
  );
};
