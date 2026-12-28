// Picks by number in open pickers, option menus, and multiple-choice questions.
// In the model picker: Option+1 is the first effort level, and with Shift the first provider.
// In permissions and option menus (and once focus leaves search), bare 1-9 and Option+1-9 both work.
// In question prompts, Option+1-9 keeps working even after focus leaves the composer.
// Outside macOS, Option is Alt.
import { isMac, isVisible, onWindowFocus } from "./answer.ts";
import { closestOf, deepActiveElement, openDialog, targetOf } from "./focus.ts";

/** T3's popovers and menus, such as the model picker, permissions menu, and model option menus. */
const openPopup = ':is([data-slot="popover-popup"], [data-slot="menu-popup"])[data-open]';
/** Only effort levels have this, not the options below them. T3 disables them while the message says "ultrathink". */
const effortLevels = "[data-effort-level]:not(:disabled)";
/** Radio items inside the permissions menu or a model picker option submenu. */
const menuOptions =
  ':is([data-composer-permissions], [data-model-picker-option-menu]) [role="menuitemradio"]:not(:disabled, [data-disabled], [aria-disabled="true"])';
/** The favorites and each provider. T3 disables one that can't be used. */
const providers = "[data-model-picker-provider] button:not(:disabled)";
const hint = "data-t3-shortcuts-picker";
/** Enabled option buttons of an expanded multiple-choice question prompt (excluding Markdown preview buttons). */
const questionOptions = '[data-pending-user-input-options] [role="group"] > div > button:not(:disabled)';
/** Typing fields where bare digits must enter text instead of picking an option. */
const textInput = 'input, textarea, select, [role="textbox"], [contenteditable]:not([contenteditable="false"])';
/** Contexts where question Option+number must not fire (T3 handles the composer itself and ignores side panes). */
const outsideQuestion = `${textInput}, [data-testid="composer-editor"], [data-side-chat-pane], [data-terminal-owner], [role="dialog"], [aria-modal="true"], [role="menu"], [role="combobox"], [data-slot$="popup"]`;

const hasAlt = (event: KeyboardEvent) => event.altKey && !event.metaKey && !event.ctrlKey && !event.isComposing;
const hasNoModifier = (event: KeyboardEvent) =>
  !event.altKey && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.isComposing;

/** Reads the place of the key: on a Mac, Option+1 types "¡". The numpad is left out, as Alt types characters with it on Windows. */
const numberOf = ({ code }: KeyboardEvent) => Number(/^Digit(?<number>[1-9])$/.exec(code)?.groups?.["number"] ?? 0);

/**
 * The popup that the numbers pick in, which is the one with the focus. The focus is nowhere after T3 takes away what had
 * it. Then it is the last popup that opened, so that you don't have to click it first.
 */
const findPopup = (focus: Element | null) => {
  if (focus !== null && focus !== document.body) return closestOf(focus, openPopup);
  if (document.querySelector(openDialog) !== null) return null;
  const popups = [...document.querySelectorAll(openPopup)];
  return popups.findLast((popup) => popup.querySelector(`${effortLevels}, ${menuOptions}, ${providers}`)) ?? null;
};

/** What a number picks in the open popup that has focus, or in a question prompt outside the composer. */
const findChoices = (event: KeyboardEvent): HTMLElement[] => {
  const alt = hasAlt(event);
  const bare = hasNoModifier(event);
  if (!alt && !bare) return [];

  const element = targetOf(event);
  const popup = findPopup(element);
  if (popup !== null) {
    if (alt && event.shiftKey) return [...popup.querySelectorAll<HTMLElement>(providers)];
    if (bare && closestOf(element, textInput) !== null) return [];
    const options = [...popup.querySelectorAll<HTMLElement>(menuOptions)];
    return options.length > 0 ? options : [...popup.querySelectorAll<HTMLElement>(effortLevels)];
  }

  if (!alt || event.shiftKey) return [];
  if (element === null || closestOf(element, outsideQuestion) !== null || document.querySelector(openDialog) !== null)
    return [];
  return [...document.querySelectorAll<HTMLElement>(questionOptions)].filter(isVisible);
};

export const startPicker = () => {
  // What `index.css` puts in front of each number. It is on the body because T3 copies its styles, but not
  // the body, to a thread's own window. This script hears no keys there, so no numbers may show either.
  document.body.style.setProperty("--t3-shortcuts-alt", isMac() ? '"⌥"' : '"Alt+"');
  document.body.style.setProperty("--t3-shortcuts-only", '""');

  let timer: number | undefined;
  /** Marks the popup that shows its numbers. */
  const update = () => {
    window.clearTimeout(timer);
    timer = undefined;
    const popup = document.hasFocus() ? findPopup(deepActiveElement()) : null;
    for (const shown of document.querySelectorAll(`[${hint}]`)) {
      if (shown !== popup) shown.removeAttribute(hint);
    }
    popup?.setAttribute(hint, "");
  };
  new MutationObserver(() => {
    timer ??= window.setTimeout(update, 100);
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-open"] });
  document.addEventListener("focusin", update, { capture: true });
  document.addEventListener("focusout", update, { capture: true });
  onWindowFocus(update);

  window.addEventListener(
    "keydown",
    (event) => {
      const number = numberOf(event);
      if (number === 0) return;
      const choices = findChoices(event);
      if (choices.length === 0) return;
      if (!event.repeat) choices[number - 1]?.click();
      // Also when there is no such choice: the character must not get into the model search.
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true },
  );
};
