// The keys that T3 has no default for: Mark unread, Regenerate title, Copy thread ID and Archive. They go into T3's own
// list of keys, below the ones in its settings, so a key that you gave to something else stays yours.
import { hasMessage, isMac } from "./answer.ts";
import { findThread } from "./delete.ts";
import { deepActiveElement, isTypingElsewhere, openOverlay, targetOf } from "./focus.ts";

/** A key the way T3 keeps it. `modKey` is Cmd, or Ctrl outside macOS. */
interface Keybinding {
  readonly command: string;
  readonly shortcut: {
    readonly key: string;
    readonly metaKey: boolean;
    readonly ctrlKey: boolean;
    readonly shiftKey: boolean;
    readonly altKey: boolean;
    readonly modKey: boolean;
  };
  readonly whenAst?: unknown;
}

/** T3's menu of a thread: its items, and what each of them does. */
interface ThreadMenu {
  readonly items: readonly { readonly id: string; readonly disabled?: boolean }[];
  readonly run: (id: string) => Promise<void>;
}

declare global {
  interface Window {
    /** The patch asks this for the keys of T3, and gives the ones in T3's settings. */
    t3ShortcutsKeybindings?: (yours: readonly Keybinding[]) => readonly Keybinding[];
    /** The patch adds this: T3's menu of each thread that was open, by `<environment>:<thread>`. */
    readonly t3ShortcutsMenus?: Partial<Record<string, () => ThreadMenu | null>>;
    /** The patch adds this: what T3 copies a link with. It says so, and also when it can't. */
    readonly t3ShortcutsCopy?: (
      text: {
        readonly value: string;
        readonly description: string;
        readonly clipboardTarget: string;
        readonly successTitle: string;
        readonly failureTitle: string;
      },
      options: { readonly notifySuccess: boolean },
    ) => Promise<void>;
  }
}

/** T3 has no command for these two, so `startThread` runs them. */
export const copyThreadId = "t3Shortcuts.copyThreadId";
export const archiveThread = "t3Shortcuts.archiveThread";

const withAlt = (command: string, key: string): Keybinding => ({
  command,
  shortcut: { key, metaKey: false, ctrlKey: false, shiftKey: false, altKey: true, modKey: true },
  whenAst: { type: "not", node: { type: "identifier", name: "terminalFocus" } },
});

const newKeys = () => [
  withAlt("thread.toggleRead", "u"),
  // Not R: KDE's clipboard had Ctrl+Alt+R, and Safari reloads the page with it.
  withAlt("thread.regenerateTitle", "g"),
  withAlt(copyThreadId, "c"),
  // Linux can end the whole session with Ctrl+Alt+Backspace, and macOS hides the other apps with H.
  withAlt(archiveThread, isMac() ? "backspace" : "h"),
];

const copyId = () => {
  const found = findThread(openOverlay);
  if (found === undefined || window.t3ShortcutsCopy === undefined) return undefined;
  const { threadId } = found.target;
  const text = {
    value: threadId,
    description: threadId,
    clipboardTarget: "thread ID",
    successTitle: "Thread ID copied",
    failureTitle: "Failed to copy thread ID",
  };
  return () => window.t3ShortcutsCopy?.(text, { notifySuccess: true });
};

/** T3 can't archive a thread that is working, and asks first if you chose that in its settings. */
const archive = (event: KeyboardEvent) => {
  if (hasMessage() || isTypingElsewhere(targetOf(event)) || isTypingElsewhere(deepActiveElement())) return undefined;
  const target = findThread(openOverlay)?.target;
  const menus = window.t3ShortcutsMenus;
  const key = target ? `${target.environmentId}:${target.threadId}` : "";
  const readMenu = target && menus && Object.hasOwn(menus, key) ? menus[key] : undefined;
  const menu = typeof readMenu === "function" ? readMenu() : null;
  const canArchive = menu?.items.some(({ id, disabled }) => id === "archive" && !disabled);
  return canArchive ? () => menu?.run("archive") : undefined;
};

export const startThread = () => {
  window.t3ShortcutsKeybindings = (yours) => [
    ...newKeys().filter(({ command }) => yours.every((it) => it.command !== command)),
    ...yours,
  ];

  window.addEventListener(
    "keydown",
    (event) => {
      const key = event.altKey ? window.t3ShortcutsPressed?.(event) : undefined;
      if (!key) return;
      const isFor = (command: string) => window.t3ShortcutsKey?.(command) === key;
      const run = isFor(copyThreadId) ? copyId() : isFor(archiveThread) ? archive(event) : undefined;
      if (run === undefined) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) void run();
    },
    { capture: true },
  );
};
