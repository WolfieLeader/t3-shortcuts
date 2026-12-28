// Answers the request on screen: Cmd+Enter approves it, Cmd+Backspace declines it, and Option+Shift+Cmd+Enter always
// allows it in this session. Outside macOS it's Ctrl, and Alt for Option.
import { closestOf, deepActiveElement, isTypingElsewhere, messageBox, openDialog, targetOf } from "./focus.ts";

/** The patch marks T3's answer buttons with what they send: `accept`, `acceptForSession` or `decline`, and the request. */
const answerButtons = "[data-t3-shortcuts]";
export const hint = "data-t3-shortcuts-answer";
/** T3 enables this only when there is something to send, which can also be just an image. */
const sendButton = '[data-chat-composer-form] [type="submit"]:not([disabled])';
/** What T3 draws a request in: a row of the chat, or a card above the message box for one of a child agent. */
const requestCard = '[data-v2-item-type="approval_request"], section';
const sidePane = "[data-side-chat-pane]";
/** The "..." button of a request, which opens the menu with the other answers. */
const moreButton = '[aria-haspopup="menu"]';
const openMoreButton = `${moreButton}[data-popup-open]`;

export const isMac = () => navigator.platform.startsWith("Mac");

const findAll = (selector: string) => [...document.querySelectorAll<HTMLButtonElement>(selector)];

const answerOf = (button: HTMLButtonElement) => button.getAttribute("data-t3-shortcuts") ?? "";

const requestOf = (button: HTMLButtonElement) => answerOf(button).replace(/^\S+ /, "");

interface Answer {
  readonly key: "Enter" | "Backspace";
  /** Also Option and Shift. T3 itself has Cmd+Shift+Enter and Cmd+Option+Enter, which send a message. */
  readonly withOptionShift?: true;
  readonly title: string;
}

const answers: Partial<Record<string, Answer>> = {
  accept: { key: "Enter", title: "Allow only this call" },
  acceptForSession: {
    key: "Enter",
    withOptionShift: true,
    title: "Allow this call and later ones without asking. The agent decides which: it can be every command",
  },
  decline: { key: "Backspace", title: "Refuse this call and let the agent continue" },
};

const kindOf = (button: HTMLButtonElement) => answers[answerOf(button).split(" ", 1).join()];

const labelOf = ({ key, withOptionShift }: Answer) => {
  const modifiers = isMac() ? `${withOptionShift ? "⌥⇧" : ""}⌘` : `Ctrl+${withOptionShift ? "Alt+Shift+" : ""}`;
  return `${modifiers}${key === "Enter" ? "↵" : "⌫"}`;
};

const ariaKeyOf = ({ key, withOptionShift }: Answer) =>
  `${isMac() ? "Meta" : "Control"}+${withOptionShift ? "Alt+Shift+" : ""}${key}`;

export const isVisible = (button: Element) => {
  const { left, top, width, height } = button.getBoundingClientRect();
  return button.contains(document.elementFromPoint(left + width / 2, top + height / 2));
};

/** Then both keys already do something: T3 declines the request and sends the text, or the text is deleted. */
export const hasMessage = () =>
  findAll(sendButton).length > 0 || findAll(messageBox).some((box) => box.textContent.trim() !== "");

const cardOf = (button: HTMLButtonElement) => button.closest(requestCard) ?? button.parentElement;

/** While the menu of a request is open, T3 covers the page with a backdrop, so look through it for the button. */
const isReachable = (button: HTMLButtonElement) => {
  if (isVisible(button)) return true;
  if (!cardOf(button)?.querySelector(openMoreButton)) return false;
  const { left, top, width, height } = button.getBoundingClientRect();
  return document.elementsFromPoint(left + width / 2, top + height / 2).some((element) => button.contains(element));
};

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
    (button) => !button.disabled && (pane === null || paneOf(button) === pane) && isReachable(button),
  );
  return (
    buttons.find((button) => cardOf(button)?.contains(focus)) ??
    (last?.pane === pane ? onScreen.find((button) => requestOf(button) === last.request) : undefined) ??
    onScreen.find((button) => paneOf(button) === pane) ??
    onScreen[0]
  );
};

export const hasModifier = (event: KeyboardEvent, withShift = false, withAlt = false) =>
  event.shiftKey === withShift &&
  event.altKey === withAlt &&
  !event.isComposing &&
  !event.getModifierState("AltGraph") &&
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
        isReachable(button),
    );
  };

  let frame: number | undefined;
  let timer: number | undefined;
  /**
   * Whether the mouse is down on "...". The keys can move that button when they come or go, and T3 closes the menu again
   * if the mouse is not over the button when you let go. So they stay as they are until then.
   */
  let pressing = false;
  /** Shows the key on each button while it works, and keeps looking for as long as T3 shows a request. */
  const update = () => {
    frame = undefined;
    window.clearTimeout(timer);
    if (pressing) return;
    const buttons = findButtons();
    const all = findAll(answerButtons);
    for (const button of all) {
      const kind = kindOf(button);
      // T3 has a tooltip of its own for a warning.
      if (kind && !button.hasAttribute("aria-description")) button.title = kind.title;
      if (kind && buttons.includes(button)) {
        button.setAttribute(hint, labelOf(kind));
        button.setAttribute("aria-keyshortcuts", ariaKeyOf(kind));
      } else {
        button.removeAttribute(hint);
        button.removeAttribute("aria-keyshortcuts");
      }
    }
    if (all.length > 0) timer = window.setTimeout(update, 100);
  };
  // Before the button is painted, so that it doesn't grow a moment later.
  const schedule = () => {
    frame ??= window.requestAnimationFrame(update);
  };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("focusin", update, { capture: true });
  // The focus is nowhere until `focusin`, so this waits to see where it goes.
  document.addEventListener("focusout", schedule, { capture: true });
  const release = () => {
    if (!pressing) return;
    pressing = false;
    schedule();
  };
  window.addEventListener(
    "pointerdown",
    (event) => {
      const more = closestOf(targetOf(event), moreButton);
      const onMore =
        event.button === 0 && findAll(answerButtons).some((button) => more !== null && cardOf(button)?.contains(more));
      if (onMore) pressing = true;
      else release();
    },
    { capture: true },
  );
  window.addEventListener("pointerup", release, { capture: true });
  window.addEventListener("pointercancel", release, { capture: true });
  window.addEventListener("blur", release);
  onWindowFocus(update);

  let answered = false;
  window.addEventListener(
    "keydown",
    (event) => {
      if (pressing) return;
      const withOptionShift = hasModifier(event, true, true);
      if (!withOptionShift && !hasModifier(event)) return;
      if (!event.repeat) {
        const target = targetOf(event);
        const button =
          isTypingElsewhere(target) || closestOf(target, '[role="menuitem"]') !== null
            ? undefined
            : findButtons().find((ready) => {
                const kind = kindOf(ready);
                return kind?.key === event.key && Boolean(kind.withOptionShift) === withOptionShift;
              });
        answered = button !== undefined;
        if (button) {
          answering = requestOf(button);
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
