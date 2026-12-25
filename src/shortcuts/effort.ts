// Picks an effort level in the open model picker: Option+1 is the first level. Outside macOS it's Alt.
import { isMac } from "./answer.ts";

/** T3's popovers, such as the model picker. One that is closing has `data-closed` instead. */
const openPopover = '[data-slot="popover-popup"][data-open]';
/** Only effort levels have this, not the options below them. T3 disables them while the message says "ultrathink". */
const effortLevels = "[data-effort-level]:not(:disabled)";

const hasModifier = (event: KeyboardEvent) =>
  event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.isComposing;

/** Reads the place of the key: on a Mac, Option+1 types "¡". The numpad is left out, as Alt types characters with it on Windows. */
const numberOf = ({ code }: KeyboardEvent) => Number(/^Digit(?<number>[1-9])$/.exec(code)?.groups?.["number"] ?? 0);

/** The levels in the popover that has the focus. `index.css` numbers the same ones. */
const findLevels = ({ target }: KeyboardEvent) => {
  const popover = target instanceof Element ? target.closest(openPopover) : null;
  return [...(popover?.querySelectorAll<HTMLButtonElement>(effortLevels) ?? [])];
};

export const startEffort = () => {
  // What `index.css` puts in front of each number. It is on the body because T3 copies its styles, but not
  // the body, to a thread's own window. This script hears no keys there, so no numbers may show either.
  document.body.style.setProperty("--t3-shortcuts-alt", isMac() ? '"⌥"' : '"Alt+"');

  window.addEventListener(
    "keydown",
    (event) => {
      const number = hasModifier(event) ? numberOf(event) : 0;
      if (number === 0) return;
      const levels = findLevels(event);
      if (levels.length === 0) return;
      if (!event.repeat) levels[number - 1]?.click();
      // Also when there is no such level: the character must not get into the model search.
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true },
  );
};
