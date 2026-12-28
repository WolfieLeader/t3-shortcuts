// For the tests: places to type in, and keys pressed there the way a browser does it.

/** Adds T3's file editor, which is in a shadow root. */
export const addFileEditor = () => {
  const host = document.createElement("div");
  const editor = document.createElement("div");
  editor.contentEditable = "true";
  editor.tabIndex = 0;
  host.attachShadow({ mode: "open" }).append(editor);
  document.body.append(host);
  return editor;
};

export const addPlace = (attribute: string, value: string) => {
  const place = document.createElement("div");
  place.setAttribute(attribute, value);
  place.tabIndex = 0;
  document.body.append(place);
  return place;
};

/** Returns whether the browser still gets the key. */
export const pressIn = (place: Element, keys: KeyboardEventInit) => {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, composed: true, ...keys });
  const root = place.getRootNode();
  // Outside a shadow root, a browser reports what holds it. happy-dom reports the element inside.
  if (root instanceof ShadowRoot) Object.defineProperty(event, "target", { value: root.host });
  place.dispatchEvent(event);
  return !event.defaultPrevented;
};
