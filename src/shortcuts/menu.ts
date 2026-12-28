// The keys in T3's menu of a thread. T3 shows them only for the open thread, because that is the one its keys change.
// While a menu is open, a key in it does what its item does, to the thread of that menu. So the menu of every thread
// can show them.
import { hasModifier } from "./answer.ts";
import { deleteKey } from "./delete.ts";
import { contextMenu } from "./focus.ts";
import { archiveThread, copyThreadId } from "./thread.ts";

interface MenuItem {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly separatorBefore?: boolean;
  readonly children?: readonly MenuItem[];
}

declare global {
  interface Window {
    /** The patch adds this: T3's label for the key that was pressed, or null if it runs no command. */
    readonly t3ShortcutsPressed?: (event: KeyboardEvent) => string | null | undefined;
    /** The patch asks this for the key of an item. It gives T3's label for the key of a command, and T3's command. */
    t3ShortcutsMenuKey?: (
      item: Pick<MenuItem, "id" | "disabled">,
      labelOf: (command: string) => string | null,
      command?: string,
    ) => string | undefined;
    /** The patch asks this for the items of the menu. */
    t3ShortcutsMenuItems?: (items: readonly MenuItem[]) => readonly MenuItem[];
  }
}

/** T3 renames a thread with this in the sidebar too, but has no command for it. */
const renameKey = "F2";

/** The commands that T3 doesn't name in its menu. */
const commands: Partial<Record<string, string>> = {
  archive: archiveThread,
  "copy-thread": "thread.copyReference",
  "copy-thread-id": copyThreadId,
  "mark-unread": "thread.toggleRead",
};

/** T3 writes "⌥⌘Backspace". */
const shorten = (label: string | null | undefined) => label?.replace("Backspace", "⌫");

const keyOf = (event: KeyboardEvent) => {
  if (event.key === "Backspace" && hasModifier(event, true)) return deleteKey();
  const isPlain = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
  return event.key === renameKey && isPlain ? renameKey : shorten(window.t3ShortcutsPressed?.(event));
};

/** T3 names an item that shows a key "Pin, ⇧⌘P". */
const findItem = (key: string) =>
  [...document.querySelectorAll<HTMLButtonElement>(`${contextMenu} button:not(:disabled)`)].find((item) =>
    item.getAttribute("aria-label")?.endsWith(`, ${key}`),
  );

/** Outside its menu, "Thread ID" has to say what it does. In another language, the name of the menu says it. */
const nameOutside = ({ label }: MenuItem, menu: MenuItem) =>
  ({ "Thread ID": "Copy thread ID", Path: "Copy path" })[label] ?? `${menu.label}: ${label}`;

/** Takes "Thread ID" out of the menu "Copy other", and also what is left there if that is only one item. */
const takeOutThreadId = (menu: MenuItem): readonly MenuItem[] => {
  const threadId = menu.children?.find(({ id }) => id === "copy-thread-id");
  if (threadId === undefined) return [menu];
  const others = (menu.children ?? [])
    .filter((item) => item !== threadId)
    .map((item, index) => (index === 0 ? { ...item, separatorBefore: false } : item));
  const outside = [threadId, ...(others.length === 1 ? others : [])];
  return [
    ...outside.map((item) => ({ ...item, label: nameOutside(item, menu) })),
    ...(others.length > 1 ? [{ ...menu, children: others }] : []),
  ];
};

export const startMenu = () => {
  window.t3ShortcutsMenuItems = (items) => items.flatMap(takeOutThreadId);

  window.t3ShortcutsMenuKey = ({ id, disabled }, labelOf, command = commands[id]) => {
    if (disabled) return undefined;
    if (id === "delete") return deleteKey();
    if (id === "rename") return renameKey;
    return command && shorten(labelOf(command));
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
