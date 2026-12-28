// Answers the request on screen: Cmd+Enter approves it and Cmd+Backspace declines it. Outside macOS it's Ctrl.

/** The patch marks T3's two answer buttons with what they send: `accept <request>` or `decline <request>`. */
const answerButtons = "[data-t3-shortcuts]";
const messageBox = '[data-testid="composer-editor"]';
export const hint = "data-t3-shortcuts-answer";
/** T3 enables this only when there is something to send, which can also be just an image. */
const sendButton = '[data-chat-composer-form] [type="submit"]:not([disabled])';
/** What T3 draws a request in: a row of the chat, or a card above the message box for one of a child agent. */
const requestCard = '[data-v2-item-type="approval_request"], section';
const sidePane = "[data-side-chat-pane]";
const typingPlaces = 'input, textarea, select, [contenteditable="true"], [data-terminal-owner]';

/** How long a request has to be on screen, so that a key pressed for something else never answers it. */
export const delay = 500;

export const isMac = () => navigator.platform.startsWith("Mac");

const findAll = (selector: string) => [...document.querySelectorAll<HTMLButtonElement>(selector)];

const answerOf = (button: HTMLButtonElement) => button.getAttribute("data-t3-shortcuts") ?? "";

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

/**
 * The one request that the keys answer, which is the only one that shows them. With more than one, that is the request
 * with the focus, or else the first one on screen, in the same pane as the focus if there is one.
 */
const findCard = (buttons: readonly HTMLButtonElement[]) => {
  const focus = document.activeElement;
  const focused = buttons.map(cardOf).find((card) => card?.contains(focus));
  if (focused) return focused;
  const cards = buttons.filter((button) => !button.disabled && isVisible(button)).map(cardOf);
  const pane = focus?.closest(sidePane) ?? null;
  return cards.find((card) => card?.closest(sidePane) === pane) ?? cards[0];
};

/** The buttons that a key can press: those of one request, unless T3 shows a warning on them. */
const findButtons = () => {
  if (!document.hasFocus() || hasMessage()) return [];
  const buttons = findAll(answerButtons);
  const card = findCard(buttons);
  return buttons.filter(
    (button) =>
      cardOf(button) === card && !button.disabled && !button.hasAttribute("aria-description") && isVisible(button),
  );
};

export const hasModifier = (event: KeyboardEvent, withShift = false) =>
  event.shiftKey === withShift &&
  !event.altKey &&
  !event.isComposing &&
  (isMac() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey);

export const isTypingElsewhere = (target: EventTarget | null) => {
  const place = target instanceof Element ? target.closest(typingPlaces) : null;
  return place !== null && !place.matches(messageBox);
};

/** Runs `update` when the window gets or loses the focus. No element does then, so `focusin` doesn't tell. */
export const onWindowFocus = (update: () => void) => {
  window.addEventListener("focus", update);
  window.addEventListener("blur", update);
  document.addEventListener("visibilitychange", update);
};

export const startAnswer = () => {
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
  let page = location.href;
  new MutationObserver(() => {
    // Another thread, and back within a moment: its request has to be on screen for the whole time again.
    if (location.href !== page) since = new Map();
    page = location.href;
    // Before the button is painted, so that it doesn't grow a moment later.
    frame ??= window.requestAnimationFrame(update);
  }).observe(document.body, { childList: true, subtree: true });
  onWindowFocus(update);

  let answered = false;
  window.addEventListener(
    "keydown",
    (event) => {
      if (!hasModifier(event)) return;
      if (!event.repeat) {
        const button = isTypingElsewhere(event.target)
          ? undefined
          : look().ready.find((ready) => keyOf(ready) === event.key);
        button?.click();
        answered = button !== undefined;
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
