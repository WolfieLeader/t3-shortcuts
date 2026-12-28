// Where the focus is, and what is open on top of the page.

export const messageBox = '[data-testid="composer-editor"]';
/** Where a key belongs to the text. The message box matches too, but there our keys work. */
const typingPlaces =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"], [role="textbox"], [data-terminal-owner]';

/** T3's own list of recent threads doesn't open on top of these either. */
export const openDialog = ["dialog", "alert-dialog", "command-dialog", "sheet"]
  .map((name) => `[data-slot="${name}-popup"]:is([data-open], [data-ending-style])`)
  .join();
/** T3's menu of a thread or a project, which opens where you click. */
export const contextMenu = "[data-context-menu]";
/** Full overlay set that blocks T3's thread shortcuts such as settle/un-settle. */
export const openOverlay = [
  openDialog,
  contextMenu,
  ...["menu", "select", "popover", "combobox", "autocomplete"].map(
    (name) => `[data-slot="${name}-popup"]:is([data-open], [data-ending-style])`,
  ),
  '[data-slot="sidebar"][data-mobile="true"]:is([data-open], [data-ending-style])',
].join();

/** What has the focus, also in a shadow root: T3's file editor is in one, and the page sees only what holds it. */
export const deepActiveElement = () => {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
};

/** Where a key was pressed, also in a shadow root. */
export const targetOf = (event: Event) => {
  const [target = event.target] = event.composedPath();
  return target instanceof Element ? target : null;
};

/** `element.closest(selector)`, which also looks outside the shadow root that the element is in. */
export const closestOf = (element: Element | null, selector: string): Element | null => {
  if (element === null) return null;
  const root = element.getRootNode();
  return element.closest(selector) ?? (root instanceof ShadowRoot ? closestOf(root.host, selector) : null);
};

export const isTypingElsewhere = (element: Element | null) => {
  const place = closestOf(element, typingPlaces);
  return place !== null && !place.matches(messageBox);
};
