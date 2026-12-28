// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { startAnswer } from "./answer.ts";
import { startConfirm } from "./confirm.ts";
import { addFileEditor, addPlace, pressIn } from "./fixtures.ts";

const messageBox = "[data-testid]";
let answers: string[] = [];
let covered = false;
/** How long T3 takes to send an answer. Until then the buttons are off. */
let sending = 0;
const platform = vi.spyOn(navigator, "platform", "get");
const hasFocus = vi.spyOn(document, "hasFocus");
/** happy-dom has no layout, so each button is at its place in the page. One that is scrolled away has another on top. */
const places = () => [...document.querySelectorAll("[data-t3-shortcuts]")];
document.elementFromPoint = (x) => {
  if (x === -1) return document.querySelector("#confirm");
  const button = places()[x];
  return covered || button?.closest("[data-scrolled-away]") ? document.body : (button ?? null);
};
document.elementsFromPoint = (x) => {
  if (x === -1) {
    const confirm = document.querySelector("#confirm");
    return confirm ? [confirm, document.body] : [document.body];
  }
  const button = places()[x];
  if (!button || button.closest("[data-scrolled-away]")) return [document.body];
  return covered ? [document.body, button] : [button, document.body];
};
vi.spyOn(HTMLButtonElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
  return new DOMRect(places().indexOf(this), 0, 0, 0);
});
// happy-dom maps getModifierState("AltGraph") to altKey, unlike Chromium where AltGraph is only true for AltGr.
const modifierState = vi.spyOn(KeyboardEvent.prototype, "getModifierState");
vi.useFakeTimers();
startAnswer();
startConfirm();
let heard = false;
document.addEventListener("keydown", () => (heard = true), { capture: true });

const wait = (time: number) => vi.advanceTimersByTimeAsync(time);

const find = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
};

/** Adds a request the way T3 does, which removes it once it is answered. */
const request = async (name: string, { accept = "", decline = "", parent = "main", first = false } = {}) => {
  const row = document.createElement("section");
  row.id = name;
  row.innerHTML = `<code tabindex="0">a command</code><button data-t3-shortcuts="decline ${name}" ${decline}>Decline</button>
    <button data-t3-shortcuts="accept ${name}" ${accept}>Approve</button>`;
  row.addEventListener("click", ({ target }) => {
    if (!(target instanceof HTMLButtonElement)) return;
    answers.push(target.dataset["t3Shortcuts"] ?? "");
    if (sending === 0) {
      row.remove();
      return;
    }
    for (const button of row.querySelectorAll("button")) button.disabled = true;
    window.setTimeout(() => row.remove(), sending);
  });
  if (first) find(parent).prepend(row);
  else find(parent).append(row);
  await wait(0);
};

const hints = () =>
  [...document.querySelectorAll("[aria-keyshortcuts]")].map((button) => button.getAttribute("aria-keyshortcuts"));

/** The keys that the buttons show. */
const labels = () =>
  [...document.querySelectorAll("[data-t3-shortcuts-answer]")].map((button) =>
    button.getAttribute("data-t3-shortcuts-answer"),
  );

/** The answers whose buttons show a key. */
const shown = () =>
  [...document.querySelectorAll("[data-t3-shortcuts-answer]")].map((button) =>
    button.getAttribute("data-t3-shortcuts"),
  );

/** Returns whether T3 and the browser still get the key. */
const press = (key: string, keys: KeyboardEventInit = {}, target = messageBox) => {
  heard = false;
  const event = new KeyboardEvent("keydown", { key, metaKey: true, bubbles: true, cancelable: true, ...keys });
  find(target).dispatchEvent(event);
  expect(event.defaultPrevented).toBe(!heard);
  return heard;
};

beforeEach(async () => {
  answers = [];
  covered = false;
  sending = 0;
  platform.mockReturnValue("MacIntel");
  hasFocus.mockReturnValue(true);
  modifierState.mockReturnValue(false);
  document.body.innerHTML = `<main></main><input id="search" />
    <form data-chat-composer-form="true">
      <div contenteditable="true" data-testid="composer-editor"></div><button type="submit" disabled>Send</button>
    </form>`;
  await wait(1000);
});

describe.each([
  ["accept", "Enter"],
  ["decline", "Backspace"],
])("%s with Cmd+%s", (decision, key) => {
  it("answers the request on screen", async () => {
    await request("one");
    await wait(1000);
    expect(press(key)).toBe(false);
    expect(answers).toStrictEqual([`${decision} one`]);
    expect(press(key)).toBe(true);
  });

  it("is Ctrl outside macOS", async () => {
    platform.mockReturnValue("Linux x86_64");
    await request("one");
    await wait(1000);
    expect(press(key)).toBe(true);
    expect(press(key, { metaKey: false, ctrlKey: true })).toBe(false);
    expect(answers).toStrictEqual([`${decision} one`]);
  });

  it("answers a request as soon as it appears", async () => {
    await request("one");
    expect(press(key)).toBe(false);
    expect(answers).toStrictEqual([`${decision} one`]);
  });

  it("answers one request per press, also when the key is held", async () => {
    await request("one");
    press(key);
    await request("two");
    expect(press(key, { repeat: true })).toBe(false);
    expect(answers).toStrictEqual([`${decision} one`]);
    press(key);
    expect(answers).toStrictEqual([`${decision} one`, `${decision} two`]);
  });

  it("answers a stack of requests one by one", async () => {
    for (const name of ["one", "two", "three"]) await request(name);
    await wait(16);
    for (const [index, name] of ["one", "two", "three"].entries()) {
      expect(shown()).toStrictEqual([`decline ${name}`, `accept ${name}`]);
      expect(press(key)).toBe(false);
      expect(answers).toHaveLength(index + 1);
      expect(answers.at(-1)).toBe(`${decision} ${name}`);
      await wait(16);
    }
  });

  it.each([
    ["text", () => (find(messageBox).textContent = "do something else")],
    ["only an image", () => find("[type=submit]").removeAttribute("disabled")],
  ])("leaves the key to T3 when there is %s to send", async (_, add) => {
    add();
    await request("one");
    await wait(16);
    expect([...labels(), ...hints()]).toStrictEqual([]);
    expect(press(key)).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("works again as soon as the message box is empty", async () => {
    await request("one");
    find(messageBox).textContent = "a long message";
    await wait(100);
    expect([...labels(), ...hints()]).toStrictEqual([]);
    expect(press(key)).toBe(true);
    find(messageBox).textContent = "";
    expect(press(key)).toBe(false);
    expect(answers).toStrictEqual([`${decision} one`]);
  });

  it.each([
    ["covered", "", () => (covered = true)],
    ["off", "disabled", () => undefined],
    ["in a window without focus", "", () => hasFocus.mockReturnValue(false)],
  ])("does nothing when the button is %s", async (_, attributes, change) => {
    change();
    await request("one", { accept: attributes, decline: attributes });
    await wait(1000);
    expect(press(key)).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("does nothing while you type somewhere else, or with other keys", async () => {
    await request("one");
    await wait(1000);
    expect(press(key, {}, "#search")).toBe(true);
    for (const modifier of ["shiftKey", "altKey", "ctrlKey", "isComposing"]) {
      expect(press(key, { [modifier]: true })).toBe(true);
    }
    expect(press(key, { metaKey: false })).toBe(true);
    expect(press("y")).toBe(true);
    expect(answers).toStrictEqual([]);
  });
});

it.each([
  ["MacIntel", ["⌘⌫", "⌘↵"], ["Meta+Backspace", "Meta+Enter"]],
  ["Win32", ["Ctrl+⌫", "Ctrl+↵"], ["Control+Backspace", "Control+Enter"]],
])("shows and activates the keys in the first frame on %s", async (system, shownLabels, keys) => {
  platform.mockReturnValue(system);
  await request("one");
  await wait(16);
  expect(labels()).toStrictEqual(shownLabels);
  expect(hints()).toStrictEqual(keys);
});

it("leaves an answer with a warning to the mouse, but not the other one", async () => {
  await request("one", { accept: 'aria-description="This also allows every later command"' });
  await wait(1000);
  expect(labels()).toStrictEqual(["⌘⌫"]);
  expect(hints()).toStrictEqual(["Meta+Backspace"]);
  expect(press("Enter")).toBe(true);
  expect(press("Backspace")).toBe(false);
  expect(answers).toStrictEqual(["decline one"]);
});

describe("with more than one request", () => {
  it("means the one with the focus, also when that is in its command", async () => {
    await request("one");
    await request("two");
    find("#two code").focus();
    await wait(1000);
    expect(shown()).toStrictEqual(["decline two", "accept two"]);
    press("Enter", {}, "#two code");
    expect(answers).toStrictEqual(["accept two"]);
  });

  it("does nothing while the buttons of the one with the focus are scrolled away", async () => {
    await request("one");
    await request("two");
    find("#two code").focus();
    find("#two").setAttribute("data-scrolled-away", "");
    await wait(1000);
    expect(shown()).toStrictEqual([]);
    expect(press("Enter", {}, "#two code")).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("means the first one on screen after you scroll the previous one away", async () => {
    await request("one");
    await request("two");
    await wait(16);
    find("#one").setAttribute("data-scrolled-away", "");
    await wait(100);
    expect(shown()).toStrictEqual(["decline two", "accept two"]);
    press("Enter");
    expect(answers).toStrictEqual(["accept two"]);
  });

  it("stays with the one that has the keys when a new one takes the first place", async () => {
    await request("one");
    await wait(16);
    await request("two", { first: true });
    await wait(16);
    expect(shown()).toStrictEqual(["decline one", "accept one"]);
    expect(press("Enter")).toBe(false);
    expect(answers).toStrictEqual(["accept one"]);
    await wait(16);
    expect(shown()).toStrictEqual(["decline two", "accept two"]);
    expect(press("Enter")).toBe(false);
    expect(answers).toStrictEqual(["accept one", "accept two"]);
  });

  it("stays with the one that had the focus last", async () => {
    await request("one");
    await request("two");
    find("#two code").focus();
    await wait(16);
    find(messageBox).focus();
    await wait(100);
    press("Enter");
    expect(answers).toStrictEqual(["accept two"]);
  });

  it("never means the next one while T3 sends the answer that a key gave, however often you press", async () => {
    sending = 3000;
    await request("one");
    await request("two");
    await wait(16);
    press("Enter");
    for (const time of [16, 100, 600, 1200]) {
      await wait(time);
      expect([...shown(), ...hints()]).toStrictEqual([]);
      expect(press("Enter")).toBe(true);
    }
    expect(answers).toStrictEqual(["accept one"]);
    await wait(1200);
    expect(shown()).toStrictEqual(["decline two", "accept two"]);
    expect(press("Enter")).toBe(false);
    expect(answers).toStrictEqual(["accept one", "accept two"]);
  });

  it("means the same one again when T3 could not send the answer", async () => {
    sending = 60_000;
    await request("one");
    await request("two");
    await wait(16);
    press("Enter");
    await wait(100);
    for (const button of document.querySelectorAll<HTMLButtonElement>("#one button")) button.disabled = false;
    await wait(100);
    expect(shown()).toStrictEqual(["decline one", "accept one"]);
    press("Enter");
    expect(answers).toStrictEqual(["accept one", "accept one"]);
  });

  it("skips one that no key answered while its buttons are off, but not one with a warning", async () => {
    await request("off", { accept: "disabled", decline: "disabled" });
    await request("two", { accept: 'aria-description="This also allows every later command"' });
    await request("three");
    await wait(1000);
    expect(shown()).toStrictEqual(["decline two"]);
    expect(press("Enter")).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("means the one in the pane with the focus", async () => {
    find("main").insertAdjacentHTML(
      "afterend",
      '<aside data-side-chat-pane><div tabindex="0" id="side"></div></aside>',
    );
    await request("one");
    await request("two", { parent: "aside" });
    await wait(1000);
    expect(shown()).toStrictEqual(["decline one", "accept one"]);
    find("#side").focus();
    await wait(1000);
    expect(shown()).toStrictEqual(["decline two", "accept two"]);
    find(messageBox).focus();
    await wait(1000);
    expect(shown()).toStrictEqual(["decline one", "accept one"]);
  });

  it("does nothing while the focus is in a side pane without a request", async () => {
    find("main").insertAdjacentHTML(
      "afterend",
      '<aside data-side-chat-pane><div contenteditable="true" role="textbox" data-testid="composer-editor" id="side"></div></aside>',
    );
    await request("one");
    await request("two");
    find("#side").focus();
    await wait(1000);
    expect([...shown(), ...hints()]).toStrictEqual([]);
    expect(press("Enter", {}, "#side")).toBe(true);
    expect(press("Backspace", {}, "#side")).toBe(true);
    expect(answers).toStrictEqual([]);
    // The one in the pane gets the keys, also when the page shows the same request twice.
    await request("one", { parent: "aside" });
    await wait(1000);
    expect(document.querySelectorAll("aside [data-t3-shortcuts-answer]")).toHaveLength(2);
    expect(shown()).toHaveLength(2);
  });

  it("means the only one, in a side pane, while the focus is outside", async () => {
    find("main").insertAdjacentHTML("afterend", "<aside data-side-chat-pane></aside>");
    await request("one", { parent: "aside" });
    await wait(1000);
    press("Enter");
    expect(answers).toStrictEqual(["accept one"]);
  });

  it("never answers while a previous answer is still sending, whatever moves", async () => {
    // The same random numbers in each run, so that a failure repeats.
    let seed = 7;
    const random = (limit: number) => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed % limit;
    };
    const answered: string[] = [];
    for (let step = 0; step < 4000; step += 1) {
      const cards = [...document.querySelectorAll<HTMLElement>("main section")];
      const card = cards[random(cards.length || 1)];
      const action = random(60);
      sending = random(3) * 400;
      const busy = document.querySelector("main button:disabled") !== null;
      if (cards.length < 2 || (action === 0 && cards.length < 5))
        await request(`r${step}`, { first: action % 2 === 0 });
      else if (action === 1) card?.toggleAttribute("data-scrolled-away");
      else if (action === 2) card?.querySelector("code")?.focus();
      else if (action === 3) find(random(3) === 0 ? "#search" : messageBox).focus();
      else if (action < 8) {
        const before = answers.length;
        press(action < 6 ? "Enter" : "Backspace");
        const answer = answers[before]?.split(" ")[1];
        if (answer) answered.push(busy ? `${answer} too early` : answer);
      }
      await wait(20);
    }
    expect(answered.length).toBeGreaterThan(20);
    expect(answered.filter((item) => item.endsWith("too early"))).toStrictEqual([]);
  });
});

it("shows the keys as soon as the window gets the focus, without a click, and hides them when it loses it", async () => {
  hasFocus.mockReturnValue(false);
  await request("one");
  await wait(16);
  expect(labels()).toStrictEqual([]);
  hasFocus.mockReturnValue(true);
  window.dispatchEvent(new Event("focus"));
  expect(labels()).toStrictEqual(["⌘⌫", "⌘↵"]);
  expect(hints()).toStrictEqual(["Meta+Backspace", "Meta+Enter"]);
  hasFocus.mockReturnValue(false);
  window.dispatchEvent(new Event("blur"));
  expect([...labels(), ...hints()]).toStrictEqual([]);
});

describe("while you type somewhere else", () => {
  it.each<[string, () => HTMLElement]>([
    ["a search", () => find("#search")],
    ["a text box", () => addPlace("role", "textbox")],
    ["rich text", () => addPlace("contenteditable", "")],
    ["plain text", () => addPlace("contenteditable", "plaintext-only")],
    ["T3's file editor, which is in a shadow root", addFileEditor],
  ])("in %s, the keys are gone at once, and work again after leaving it", async (_, add) => {
    await request("one");
    await wait(16);
    const place = add();
    place.focus();
    expect([...labels(), ...hints()]).toStrictEqual([]);
    for (const key of ["Enter", "Backspace"]) expect(pressIn(place, { key, metaKey: true })).toBe(true);
    expect(answers).toStrictEqual([]);

    find(messageBox).focus();
    await wait(16);
    expect(labels()).toStrictEqual(["⌘⌫", "⌘↵"]);
    expect(hints()).toStrictEqual(["Meta+Backspace", "Meta+Enter"]);
    press("Enter");
    expect(answers).toStrictEqual(["accept one"]);
  });

  it("the message box is a text box too, but its keys work", async () => {
    find(messageBox).setAttribute("role", "textbox");
    find(messageBox).focus();
    await request("one");
    await wait(16);
    expect(hints()).toStrictEqual(["Meta+Backspace", "Meta+Enter"]);
    press("Enter");
    expect(answers).toStrictEqual(["accept one"]);
  });
});

it("confirms a question of T3 before a request, which stays blocked until the question is gone", async () => {
  await request("one");
  await wait(16);
  const confirmed = vi.fn<() => void>();
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div data-slot="alert-dialog-popup" data-open>Delete?
      <div data-t3-shortcuts-confirm><button data-slot="alert-dialog-close">Cancel</button><button id="confirm">Confirm</button></div>
    </div>`,
  );
  find("#confirm").addEventListener("click", confirmed);
  expect(press("Backspace")).toBe(true);
  expect(press("Enter")).toBe(false);
  expect(confirmed).toHaveBeenCalledTimes(1);
  expect(answers).toStrictEqual([]);
  // It fades out.
  find("[data-open]").setAttribute("data-ending-style", "");
  find("[data-open]").removeAttribute("data-open");
  expect(press("Enter")).toBe(true);
  expect(answers).toStrictEqual([]);
  find("[data-ending-style]").remove();
  await wait(16);
  press("Enter");
  expect(answers).toStrictEqual(["accept one"]);
});

describe("with Always allow this session and the menu next to it", () => {
  const always = { metaKey: true, altKey: true, shiftKey: true };
  /** Adds what the patch and T3 show: a third button, and "..." for the other answers. */
  const requestWithMenu = async (name: string, attributes = "") => {
    await request(name);
    find(`#${name}`).insertAdjacentHTML(
      "beforeend",
      `<button data-t3-shortcuts="acceptForSession ${name}" ${attributes}>Always allow this session</button>
      <button class="more" aria-haspopup="menu">...</button>`,
    );
    await wait(16);
  };
  const point = (type: string, target: string) =>
    find(target).dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0 }));
  /** T3 covers the page while a menu is open. */
  const openMenu = (name: string) => {
    find(`#${name} .more`).setAttribute("data-popup-open", "");
    covered = true;
  };

  it.each([
    ["MacIntel", "⌥⇧⌘↵", "Meta+Alt+Shift+Enter", always],
    ["Win32", "Ctrl+Alt+Shift+↵", "Control+Alt+Shift+Enter", { ...always, metaKey: false, ctrlKey: true }],
  ])("shows its key and answers once on %s", async (system, label, aria, keys) => {
    platform.mockReturnValue(system);
    await requestWithMenu("one");
    expect(labels().at(-1)).toBe(label);
    expect(hints().at(-1)).toBe(aria);
    expect(press("Enter", keys)).toBe(false);
    await request("two");
    expect(press("Enter", { ...keys, repeat: true })).toBe(false);
    expect(answers).toStrictEqual(["acceptForSession one"]);
  });

  it("leaves T3's own keys with Enter, and any other mix of keys, alone", async () => {
    await requestWithMenu("one");
    for (const keys of [
      { shiftKey: true },
      { altKey: true },
      { ...always, metaKey: false },
      { ...always, ctrlKey: true },
    ])
      expect(press("Enter", keys)).toBe(true);
    expect(press("Backspace", always)).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("does nothing when T3 doesn't offer it, has a warning on it, or there is a message", async () => {
    await request("one");
    expect(press("Enter", always)).toBe(true);
    find("#one").remove();
    await requestWithMenu("two", 'aria-description="This allows everything"');
    expect(labels()).toStrictEqual(["⌘⌫", "⌘↵"]);
    expect(press("Enter", always)).toBe(true);
    find("#two").remove();
    await requestWithMenu("three");
    find(messageBox).textContent = "wait";
    expect(press("Enter", always)).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("says what each button does, unless T3 has a warning there", async () => {
    await requestWithMenu("one", 'aria-description="This allows everything"');
    const titles = [...document.querySelectorAll<HTMLButtonElement>("#one button")].map(({ title }) => title);
    expect(titles).toStrictEqual(["Refuse this call and let the agent continue", "Allow only this call", "", ""]);
  });

  it("keeps the keys of the request whose menu is open, and they work", async () => {
    await requestWithMenu("one");
    await requestWithMenu("two");
    openMenu("two");
    await wait(100);
    expect(shown()).toStrictEqual(["decline two", "accept two", "acceptForSession two"]);
    expect(press("Backspace")).toBe(false);
    expect(answers).toStrictEqual(["decline two"]);
  });

  it.each(["pointerup", "pointercancel"])("moves nothing while the mouse is down on ..., until %s", async (end) => {
    await requestWithMenu("one");
    await requestWithMenu("two");
    const before = shown();
    point("pointerdown", "#two .more");
    find("#two .more").focus();
    openMenu("two");
    await wait(1000);
    expect(shown()).toStrictEqual(before);
    point(end, "body");
    await wait(16);
    expect(shown()).toStrictEqual(["decline two", "accept two", "acceptForSession two"]);
  });

  it("still moves the keys at once when the mouse is down elsewhere", async () => {
    await requestWithMenu("one");
    point("pointerdown", "#search");
    find("#search").focus();
    expect(shown()).toStrictEqual([]);
  });

  it("lets a highlighted menu item handle Enter instead of approving", async () => {
    await requestWithMenu("one");
    openMenu("one");
    const menuItem = addPlace("role", "menuitem");
    menuItem.focus();
    expect(pressIn(menuItem, { key: "Enter", metaKey: true })).toBe(true);
    expect(pressIn(menuItem, { key: "Enter", ...always })).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("does not answer a scrolled-away request just because its menu is open", async () => {
    await requestWithMenu("one");
    openMenu("one");
    find("#one").setAttribute("data-scrolled-away", "");
    await wait(100);
    expect(shown()).toStrictEqual([]);
    expect(press("Enter")).toBe(true);
    expect(press("Enter", always)).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("ignores answer keys while the mouse is down on ..., and resumes polling after a click elsewhere", async () => {
    await requestWithMenu("one");
    await requestWithMenu("two");
    point("pointerdown", "#two .more");
    find("#two .more").focus();
    expect(press("Enter")).toBe(true);
    expect(answers).toStrictEqual([]);
    point("pointerdown", "#search");
    await wait(16);
    expect(shown()).toStrictEqual(["decline two", "accept two", "acceptForSession two"]);
  });

  it("ignores AltGr+Shift+Enter on Windows", async () => {
    platform.mockReturnValue("Win32");
    await requestWithMenu("one");
    const event = new KeyboardEvent("keydown", {
      key: "Enter",
      ctrlKey: true,
      altKey: true,
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    modifierState.mockImplementation((key) => key === "AltGraph");
    find(messageBox).dispatchEvent(event);
    expect(answers).toStrictEqual([]);
  });
});
