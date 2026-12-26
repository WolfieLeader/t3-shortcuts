// Answers the request on screen: Cmd+Enter approves it and Cmd+Backspace declines it. Outside macOS it's Ctrl.

/** The patch marks T3's two answer buttons with what they send: `accept <request>` or `decline <request>`. */
const answerButtons = "[data-t3-shortcuts]";
const messageBox = '[data-testid="composer-editor"]';
const hint = "data-t3-shortcuts-answer";
/** T3 enables this only when there is something to send, which can also be just an image. */
const sendButton = '[data-chat-composer-form] [type="submit"]:not([disabled])';
const typingPlaces = 'input, textarea, select, [contenteditable="true"], [data-terminal-owner]';

/** How long a request has to be on screen, so that a key pressed for something else never answers it. */
const delay = 500;

export const isMac = () => navigator.platform.startsWith("Mac");

const findAll = (selector: string) => [...document.querySelectorAll<HTMLButtonElement>(selector)];

const answerOf = (button: HTMLButtonElement) => button.getAttribute("data-t3-shortcuts") ?? "";

const keyOf = (button: HTMLButtonElement) => (answerOf(button).startsWith("accept ") ? "Enter" : "Backspace");

const labelOf = (button: HTMLButtonElement) => `${isMac() ? "⌘" : "Ctrl+"}${keyOf(button) === "Enter" ? "↵" : "⌫"}`;

const isVisible = (button: HTMLButtonElement) => {
  const { left, top, width, height } = button.getBoundingClientRect();
  return button.contains(document.elementFromPoint(left + width / 2, top + height / 2));
};

/** Then both keys already do something: T3 declines the request and sends the text, or the text is deleted. */
export const hasMessage = () =>
  findAll(sendButton).length > 0 || findAll(messageBox).some((box) => box.textContent.trim() !== "");

/** The buttons that a key can press: those of the only request on screen, unless T3 shows a warning on them. */
const findButtons = () => {
  if (!document.hasFocus() || hasMessage()) return [];
  const buttons = findAll(answerButtons);
  return buttons.filter(
    (button) =>
      buttons.filter((other) => keyOf(other) === keyOf(button)).length === 1 &&
      !button.disabled &&
      !button.hasAttribute("aria-description") &&
      isVisible(button),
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

export const startAnswer = () => {
  /** Since when a key can give each answer. T3 can use the same button for the next request. */
  let since = new Map<string, number>();
  const readyButtons = () => {
    const now = performance.now();
    const buttons = findButtons();
    since = new Map(buttons.map((button) => [answerOf(button), since.get(answerOf(button)) ?? now]));
    return buttons.filter((button) => now - (since.get(answerOf(button)) ?? now) >= delay);
  };

  let frame: number | undefined;
  let timer: number | undefined;
  /** Shows the key on each button, faint until it works, and keeps looking for as long as T3 shows a request. */
  const update = () => {
    frame = undefined;
    window.clearTimeout(timer);
    const ready = readyButtons();
    const buttons = findAll(answerButtons);
    for (const button of buttons) {
      if (since.has(answerOf(button))) button.setAttribute(hint, labelOf(button));
      else button.removeAttribute(hint);
      if (ready.includes(button)) {
        button.setAttribute("aria-keyshortcuts", `${isMac() ? "Meta" : "Control"}+${keyOf(button)}`);
      } else {
        button.removeAttribute("aria-keyshortcuts");
      }
    }
    if (buttons.length > 0) timer = window.setTimeout(update, 100);
  };
  let page = location.href;
  new MutationObserver(() => {
    // Another thread, and back within a moment: its request has to be on screen for the whole time again.
    if (location.href !== page) since = new Map();
    page = location.href;
    // Before the button is painted, so that it doesn't grow a moment later.
    frame ??= window.requestAnimationFrame(update);
  }).observe(document.body, { childList: true, subtree: true });

  let answered = false;
  window.addEventListener(
    "keydown",
    (event) => {
      if (!hasModifier(event)) return;
      if (!event.repeat) {
        const button = isTypingElsewhere(event.target)
          ? undefined
          : readyButtons().find((ready) => keyOf(ready) === event.key);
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
