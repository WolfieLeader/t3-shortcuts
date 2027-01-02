// Answers T3's own questions, such as "Delete thread …?": Cmd+Enter confirms, or Ctrl+Enter outside macOS.
// T3 itself cancels with Escape, and with Enter while Cancel has the focus. It usually starts there, but T3 starts some
// questions on the other button, such as the one before an app update.
import { hasModifier, hint, isMac, isVisible, onWindowFocus } from "./answer.ts";

/** The patch marks the row with the buttons. A question that fades out keeps its keys, so that it doesn't move. */
const openRow = '[data-slot="alert-dialog-popup"][data-open] [data-t3-shortcuts-confirm]';
const cancelButton = '[data-slot="alert-dialog-close"]';
const answers = `button:not(${cancelButton})`;

/** T3 can have a third answer between Cancel and this one, such as "Only this thread". */
const confirmIn = (row: Element) => [...row.querySelectorAll<HTMLButtonElement>(answers)].at(-1);

const show = (button: Element | null, label: string, key: string) => {
  button?.setAttribute(hint, label);
  button?.setAttribute("aria-keyshortcuts", key);
};

export const startConfirm = () => {
  const findConfirm = () => {
    const rows = document.hasFocus() ? [...document.querySelectorAll(openRow)] : [];
    return rows.map(confirmIn).find((it) => it && !it.disabled && isVisible(it));
  };

  let frame: number | undefined;
  let timer: number | undefined;
  /** Shows the keys, and keeps looking for as long as T3 asks. */
  const update = () => {
    frame = undefined;
    window.clearTimeout(timer);
    const button = findConfirm();
    const rows = document.querySelectorAll(openRow);
    for (const row of rows) {
      if (button && row.contains(button)) {
        show(row.querySelector(cancelButton), "Esc", "Escape");
        show(button, isMac() ? "⌘↵" : "Ctrl+↵", `${isMac() ? "Meta" : "Control"}+Enter`);
        continue;
      }
      for (const shown of row.querySelectorAll(`[${hint}]`)) {
        shown.removeAttribute(hint);
        shown.removeAttribute("aria-keyshortcuts");
      }
    }
    if (rows.length > 0) timer = window.setTimeout(update, 100);
  };
  new MutationObserver(() => {
    // Run right away so keys appear on the first frame when T3 mounts or toggles `data-open` on a dialog.
    update();
    frame ??= window.requestAnimationFrame(update);
  }).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-open", "disabled"],
  });
  onWindowFocus(update);

  let held = false;
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Enter" || !hasModifier(event)) return;
      if (!event.repeat) {
        const button = findConfirm();
        held = button !== undefined;
        button?.click();
      }
      // T3 must not see this press or its repeats while held, because it sends a message with this key.
      if (held) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    { capture: true },
  );
};
