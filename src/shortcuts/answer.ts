// Answers the request on screen: Cmd+Enter approves it and Cmd+Backspace declines it. Outside macOS it's Ctrl.
import { deepActiveElement, isTypingElsewhere, messageBox, openDialog, targetOf } from "./focus.ts";

/** The patch marks T3's two answer buttons with what they send: `accept <request>` or `decline <request>`. */
const answerButtons = "[data-t3-shortcuts]";
export const hint = "data-t3-shortcuts-answer";
/** T3 enables this only when there is something to send, which can also be just an image. */
const sendButton = '[data-chat-composer-form] [type="submit"]:not([disabled])';
/** What T3 draws a request in: a row of the chat, or a card above the message box for one of a child agent. */
const requestCard = '[data-v2-item-type="approval_request"], section';
const sidePane = "[data-side-chat-pane]";

/** How long a request has to be on screen, so that a key pressed for something else never answers it. */
export const delay = 500;

export const isMac = () => navigator.platform.startsWith("Mac");

const findAll = (selector: string) => [...document.querySelectorAll<HTMLButtonElement>(selector)];

const answerOf = (button: HTMLButtonElement) => button.getAttribute("data-t3-shortcuts") ?? "";

const requestOf = (button: HTMLButtonElement) => answerOf(button).replace(/^\S+ /, "");

const keyOf = (button: HTMLButtonElement) => (answerOf(button).startsWith("accept ") ? "Enter" : "Backspace");

const labelOf = (button: HTMLButtonElement) => `${isMac() ? "⌘" : "Ctrl+"}${keyOf(button) === "Enter" ? "↵" : "⌫"}`;

export const isVisible = (button: Element) => {
  const { left, top, width, height } = button.getBoundingClientRect();
  return button.contains(document.elementFromPoint(left + width / 2, top + height / 2));
};

/** Then both keys already do something: T3 declines the request and sends the text, or the text is deleted. */
export const hasMessage = () =>
  findAll(sendButton).length > 0 || findAll(messageBox).some((box) => box.textContent.trim() !== "");

const cardOf = (button: HTMLButtonElement) => button.closest(requestCard) ?? button.parentElement;

/** The request that the keys answer, and the side pane that had the focus then. */
interface Target {
  readonly request: string;
  readonly pane: Element | null;
}

const paneOf = (element: Element | null) => element?.closest(sidePane) ?? null;

/**
 * A button of the one request that the keys answer, which is the only one that shows them. With more than one, that is
 * the request with the focus, or else the one that had the keys before, or else the first one on screen. While the focus
 * is in a side pane, it is never a request outside that pane.
 */
const findTarget = (buttons: readonly HTMLButtonElement[], last: Target | undefined) => {
  const focus = document.activeElement;
  const pane = paneOf(focus);
  const onScreen = buttons.filter(
    (button) => !button.disabled && (pane === null || paneOf(button) === pane) && isVisible(button),
  );
  return (
    buttons.find((button) => cardOf(button)?.contains(focus)) ??
    (last?.pane === pane ? onScreen.find((button) => requestOf(button) === last.request) : undefined) ??
    onScreen.find((button) => paneOf(button) === pane) ??
    onScreen[0]
  );
};

export const hasModifier = (event: KeyboardEvent, withShift = false) =>
  event.shiftKey === withShift &&
  !event.altKey &&
  !event.isComposing &&
  (isMac() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey);

/** Runs `update` when the window gets or loses the focus. No element does then, so `focusin` doesn't tell. */
export const onWindowFocus = (update: () => void) => {
  window.addEventListener("focus", update);
  window.addEventListener("blur", update);
  document.addEventListener("visibilitychange", update);
};

export const startAnswer = () => {
  let target: Target | undefined;
  /** The request that a key answered last. */
  let answering: string | undefined;
  /** The buttons that a key can press: those of one request, unless T3 shows a warning on them. */
  const findButtons = () => {
    if (!document.hasFocus() || hasMessage() || isTypingElsewhere(deepActiveElement())) return [];
    if (document.querySelector(openDialog) !== null) return [];
    const buttons = findAll(answerButtons);
    // T3 turns the buttons off until the answer arrives. A second press by then is still for the same request.
    if (buttons.some((button) => button.disabled && requestOf(button) === answering)) return [];
    const found = findTarget(buttons, target);
    target = found && { request: requestOf(found), pane: paneOf(document.activeElement) };
    return buttons.filter(
      (button) =>
        found !== undefined &&
        cardOf(button) === cardOf(found) &&
        !button.disabled &&
        !button.hasAttribute("aria-description") &&
        isVisible(button),
    );
  };

  /** Since when a key can give each answer. T3 can use the same button for the next request. */
  let since = new Map<string, number>();
  const look = () => {
    const now = performance.now();
    const buttons = findButtons();
    since = new Map(buttons.map((button) => [answerOf(button), since.get(answerOf(button)) ?? now]));
    return { buttons, ready: buttons.filter((button) => now - (since.get(answerOf(button)) ?? now) >= delay) };
  };

  let frame: number | undefined;
  let timer: number | undefined;
  /** Shows the key on each button, faint until it works, and keeps looking for as long as T3 shows a request. */
  const update = () => {
    frame = undefined;
    window.clearTimeout(timer);
    const { buttons, ready } = look();
    const all = findAll(answerButtons);
    for (const button of all) {
      if (buttons.includes(button)) button.setAttribute(hint, labelOf(button));
      else button.removeAttribute(hint);
      if (ready.includes(button)) {
        button.setAttribute("aria-keyshortcuts", `${isMac() ? "Meta" : "Control"}+${keyOf(button)}`);
      } else {
        button.removeAttribute("aria-keyshortcuts");
      }
    }
    if (all.length > 0) timer = window.setTimeout(update, 100);
  };
  // Before the button is painted, so that it doesn't grow a moment later.
  const schedule = () => {
    frame ??= window.requestAnimationFrame(update);
  };
  let page = location.href;
  new MutationObserver(() => {
    // Another thread, and back within a moment: its request has to be on screen for the whole time again.
    if (location.href !== page) since = new Map();
    page = location.href;
    schedule();
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("focusin", update, { capture: true });
  // The focus is nowhere until `focusin`, so this waits to see where it goes.
  document.addEventListener("focusout", schedule, { capture: true });
  onWindowFocus(update);

  let answered = false;
  window.addEventListener(
    "keydown",
    (event) => {
      if (!hasModifier(event)) return;
      if (!event.repeat) {
        const button = isTypingElsewhere(targetOf(event))
          ? undefined
          : look().ready.find((ready) => keyOf(ready) === event.key);
        answered = button !== undefined;
        if (button) {
          answering = requestOf(button);
          // If T3 can't send the answer, the same request has to wait again.
          since = new Map();
          button.click();
          schedule();
        }
      }
      // T3 must not see this press, nor its repeats while the key is held.
      if (answered) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    { capture: true },
  );
};
