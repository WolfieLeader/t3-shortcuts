// The keys in T3's menu of a thread. T3 shows them only for the open thread, because that is the one its keys change.
// While a menu is open, a key in it does what its item does, to the thread of that menu. So the menu of every thread
// can show them.
import { hasModifier } from "./answer.ts";
import { deleteKey } from "./delete.ts";
import { contextMenu } from "./focus.ts";

declare global {
  interface Window {
    /** The patch adds this: T3's label for the key that was pressed, or null if it runs no command. */
    readonly t3ShortcutsPressed?: (event: KeyboardEvent) => string | null | undefined;
    /** The patch asks this for the key of an item that has no command in T3. */
    t3ShortcutsMenuKey?: (item: { readonly id: string; readonly disabled?: boolean }) => string | undefined;
  }
}

/** T3 renames a thread with this in the sidebar too, but has no command for it. */
const renameKey = "F2";

const keyOf = (event: KeyboardEvent) => {
  if (event.key === "Backspace" && hasModifier(event, true)) return deleteKey();
  const isPlain = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
  return event.key === renameKey && isPlain ? renameKey : window.t3ShortcutsPressed?.(event);
};

/** T3 names an item that shows a key "Pin, ⇧⌘P". */
const findItem = (key: string) =>
  [...document.querySelectorAll<HTMLButtonElement>(`${contextMenu} button:not(:disabled)`)].find((item) =>
    item.getAttribute("aria-label")?.endsWith(`, ${key}`),
  );

export const startMenu = () => {
  window.t3ShortcutsMenuKey = ({ id, disabled }) => {
    if (disabled) return undefined;
    return { delete: deleteKey(), rename: renameKey }[id];
  };

  window.addEventListener(
    "keydown",
    (event) => {
      if (document.querySelector(contextMenu) === null) return;
      const key = keyOf(event);
      const item = key ? findItem(key) : undefined;
      if (item === undefined) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) item.click();
    },
    { capture: true },
  );
};
