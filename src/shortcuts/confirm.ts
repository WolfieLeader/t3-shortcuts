// Answers T3's own questions, such as "Delete thread …?": Cmd+Enter confirms, or Ctrl+Enter outside macOS.
// T3 itself cancels with Escape, and with Enter while Cancel has the focus. It usually starts there, but T3 starts some
// questions on the other button, such as the one before an app update.
import { delay, hasModifier, hint, isMac, isVisible, onWindowFocus } from "./answer.ts";

/** The patch marks the row with the two buttons. A question that fades out keeps its keys, so that it doesn't move. */
const openRow = '[data-slot="alert-dialog-popup"][data-open] [data-t3-shortcuts-confirm]';
const cancelButton = '[data-slot="alert-dialog-close"]';
const confirmButton = `button:not(${cancelButton}, :disabled)`;

const show = (button: Element | null, label: string, key: string, works: boolean) => {
  button?.setAttribute(hint, label);
  if (works) button?.setAttribute("aria-keyshortcuts", key);
  else button?.removeAttribute("aria-keyshortcuts");
};

export const startConfirm = () => {
  /** The question on screen, and since when. T3 can use the same buttons for the next question. */
  let asked: { popup: Element | null; text: string; since: number } = { popup: null, text: "", since: 0 };
  const look = () => {
    const rows = document.hasFocus() ? [...document.querySelectorAll(openRow)] : [];
    const button = rows
      .map((row) => row.querySelector<HTMLButtonElement>(confirmButton))
      .find((it) => it && isVisible(it));
    const popup = button?.closest('[data-slot="alert-dialog-popup"]') ?? null;
    const text = popup?.textContent ?? "";
    if (popup !== asked.popup || text !== asked.text) asked = { popup, text, since: performance.now() };
    return { button, ready: performance.now() - asked.since >= delay };
  };

  let frame: number | undefined;
  let timer: number | undefined;
  /** Shows the keys, and keeps looking for as long as T3 asks. */
  const update = () => {
    frame = undefined;
    window.clearTimeout(timer);
    const { button, ready } = look();
    const rows = document.querySelectorAll(openRow);
    for (const row of rows) {
      if (button && row.contains(button)) {
        show(row.querySelector(cancelButton), "Esc", "Escape", true);
        show(button, isMac() ? "⌘↵" : "Ctrl+↵", `${isMac() ? "Meta" : "Control"}+Enter`, ready);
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
        const { button, ready } = look();
        held = button !== undefined;
        if (ready) button?.click();
        // The next question has to be on screen for the whole time again, even when it is the same one.
        if (ready) asked = { popup: null, text: "", since: 0 };
      }
      // Too early it does nothing: outside macOS, the browser would press the button with the focus. T3 must not see
      // the repeats either, because it sends a message with this key.
      if (held) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    { capture: true },
  );
};
