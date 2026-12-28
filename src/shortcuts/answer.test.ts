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
vi.spyOn(HTMLButtonElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
  return new DOMRect(places().indexOf(this), 0, 0, 0);
});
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

/** The keys that the buttons show, which are faint until `hints` has them. */
const labels = () =>
  [...document.querySelectorAll("[data-t3-shortcuts-answer]")].map((button) =>
    button.getAttribute("data-t3-shortcuts-answer"),
  );

/** The answers whose buttons show a key, also a faint one. */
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

  it("ignores a request that has just appeared", async () => {
    await request("one");
    await wait(400);
    expect(press(key)).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("waits again when T3 uses the same button for the next request", async () => {
    await request("one");
    await wait(1000);
    find(`[data-t3-shortcuts^="${decision}"]`).setAttribute("data-t3-shortcuts", `${decision} two`);
    expect(press(key)).toBe(true);
    expect(answers).toStrictEqual([]);
    await wait(1000);
    expect(press(key)).toBe(false);
    expect(answers).toStrictEqual([`${decision} two`]);
  });

  it("answers one request per press, also when the key is held", async () => {
    await request("one");
    await wait(1000);
    press(key);
    await request("two");
    await wait(1000);
    expect(press(key, { repeat: true })).toBe(false);
    expect(answers).toStrictEqual([`${decision} one`]);
    press(key);
    expect(answers).toStrictEqual([`${decision} one`, `${decision} two`]);
  });

  it("answers a stack of requests one by one, each after half a second", async () => {
    for (const name of ["one", "two", "three"]) await request(name);
    await wait(1000);
    for (const [index, name] of ["one", "two", "three"].entries()) {
      expect(shown()).toStrictEqual([`decline ${name}`, `accept ${name}`]);
      expect(press(key)).toBe(false);
      await wait(400);
      expect(press(key)).toBe(true);
      expect(answers).toHaveLength(index + 1);
      expect(answers.at(-1)).toBe(`${decision} ${name}`);
      await wait(600);
    }
  });

  it.each([
    ["text", () => (find(messageBox).textContent = "do something else")],
    ["only an image", () => find("[type=submit]").removeAttribute("disabled")],
  ])("leaves the key to T3 when there is %s to send", async (_, add) => {
    add();
    await request("one");
    await wait(1000);
    expect([...labels(), ...hints()]).toStrictEqual([]);
    expect(press(key)).toBe(true);
    expect(answers).toStrictEqual([]);
  });

  it("waits again once the message box is empty", async () => {
    await request("one");
    await wait(1000);
    find(messageBox).textContent = "a long message";
    await wait(100);
    expect([...labels(), ...hints()]).toStrictEqual([]);
    expect(press(key)).toBe(true);
    find(messageBox).textContent = "";
    expect(press(key)).toBe(true);
    expect(answers).toStrictEqual([]);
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
])("shows the keys in the first frame on %s, and marks them once they work", async (system, faint, keys) => {
  platform.mockReturnValue(system);
  await request("one");
  await wait(16);
  expect(labels()).toStrictEqual(faint);
  await wait(400);
  expect(hints()).toStrictEqual([]);
  await wait(200);
  expect(hints()).toStrictEqual(keys);
  expect(labels()).toStrictEqual(faint);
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

  it("means the first one on screen, and waits again after you scroll", async () => {
    await request("one");
    await request("two");
    await wait(1000);
    find("#one").setAttribute("data-scrolled-away", "");
    expect(press("Enter")).toBe(true);
    await wait(100);
    expect(shown()).toStrictEqual(["decline two", "accept two"]);
    expect(press("Enter")).toBe(true);
    await wait(1000);
    press("Enter");
    expect(answers).toStrictEqual(["accept two"]);
  });

  it("stays with the one that has the keys when a new one takes the first place", async () => {
    await request("one");
    await wait(1000);
    await request("two", { first: true });
    expect(shown()).toStrictEqual(["decline one", "accept one"]);
    await wait(1000);
    expect(shown()).toStrictEqual(["decline one", "accept one"]);
    expect(press("Enter")).toBe(false);
    expect(answers).toStrictEqual(["accept one"]);
    expect(press("Enter")).toBe(true);
    await wait(1000);
    press("Enter");
    expect(answers).toStrictEqual(["accept one", "accept two"]);
  });

  it("stays with the one that had the focus last", async () => {
    await request("one");
    await request("two");
    find("#two code").focus();
    await wait(1000);
    find(messageBox).focus();
    await wait(100);
    press("Enter");
    expect(answers).toStrictEqual(["accept two"]);
  });

  it("never means the next one while T3 sends the answer that a key gave, however often you press", async () => {
    sending = 3000;
    await request("one");
    await request("two");
    await wait(1000);
    press("Enter");
    for (const time of [16, 100, 600, 1200]) {
      await wait(time);
      expect([...shown(), ...hints()]).toStrictEqual([]);
      expect(press("Enter")).toBe(true);
    }
    expect(answers).toStrictEqual(["accept one"]);
    await wait(1200);
    expect(shown()).toStrictEqual(["decline two", "accept two"]);
    expect(press("Enter")).toBe(true);
    await wait(600);
    press("Enter");
    expect(answers).toStrictEqual(["accept one", "accept two"]);
  });

  it("means the same one again, after half a second, when T3 could not send the answer", async () => {
    sending = 60_000;
    await request("one");
    await request("two");
    await wait(1000);
    press("Enter");
    await wait(1000);
    for (const button of document.querySelectorAll<HTMLButtonElement>("#one button")) button.disabled = false;
    expect(press("Enter")).toBe(true);
    await wait(600);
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

  it("never answers one that didn't show the key, whatever moves", async () => {
    // The same random numbers in each run, so that a failure repeats.
    let seed = 7;
    const random = (limit: number) => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed % limit;
    };
    let target = { name: "", since: 0 };
    const answered: { answer: string; shown: string; time: number }[] = [];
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
        // Only a key answers here, so while a button is off, T3 is still sending an answer.
        if (answer)
          answered.push({
            answer: busy ? `${answer} too early` : answer,
            shown: target.name,
            time: performance.now() - target.since,
          });
      }
      await wait(20);
      const name = shown()[0]?.split(" ")[1] ?? "";
      if (name !== target.name) target = { name, since: performance.now() };
    }
    expect(answered.length).toBeGreaterThan(20);
    expect(answered.filter(({ answer, shown: name }) => answer !== name)).toStrictEqual([]);
    // The key is drawn up to 100 ms after it starts to count.
    expect(Math.min(...answered.map(({ time }) => time))).toBeGreaterThanOrEqual(400);
  });
});

it("shows the keys as soon as the window gets the focus, without a click, and hides them when it loses it", async () => {
  hasFocus.mockReturnValue(false);
  await request("one");
  await wait(1000);
  expect(labels()).toStrictEqual([]);
  hasFocus.mockReturnValue(true);
  window.dispatchEvent(new Event("focus"));
  expect(labels()).toStrictEqual(["⌘⌫", "⌘↵"]);
  // The press that brought you here must not answer.
  expect(press("Enter")).toBe(true);
  await wait(600);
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
  ])("in %s, the keys are gone at once, and wait again after it", async (_, add) => {
    await request("one");
    await wait(1000);
    const place = add();
    place.focus();
    expect([...labels(), ...hints()]).toStrictEqual([]);
    await wait(1000);
    expect([...labels(), ...hints()]).toStrictEqual([]);
    for (const key of ["Enter", "Backspace"]) expect(pressIn(place, { key, metaKey: true })).toBe(true);
    expect(answers).toStrictEqual([]);

    find(messageBox).focus();
    await wait(16);
    expect(labels()).toStrictEqual(["⌘⌫", "⌘↵"]);
    expect(press("Enter")).toBe(true);
    expect(answers).toStrictEqual([]);
    await wait(600);
    press("Enter");
    expect(answers).toStrictEqual(["accept one"]);
  });

  it("the message box is a text box too, but its keys work", async () => {
    find(messageBox).setAttribute("role", "textbox");
    find(messageBox).focus();
    await request("one");
    await wait(1000);
    expect(hints()).toStrictEqual(["Meta+Backspace", "Meta+Enter"]);
    press("Enter");
    expect(answers).toStrictEqual(["accept one"]);
  });
});

it("confirms a question of T3 before a request, which waits until the question is gone", async () => {
  await request("one");
  await wait(1000);
  const confirmed = vi.fn<() => void>();
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div data-slot="alert-dialog-popup" data-open>Delete?
      <div data-t3-shortcuts-confirm><button data-slot="alert-dialog-close">Cancel</button><button id="confirm">Confirm</button></div>
    </div>`,
  );
  find("#confirm").addEventListener("click", confirmed);
  // At once, before anything is drawn again.
  expect(press("Enter")).toBe(false);
  expect(press("Backspace")).toBe(true);
  expect(confirmed).not.toHaveBeenCalled();
  await wait(600);
  expect(shown()).toStrictEqual([null, null]);
  expect(document.querySelectorAll("section [data-t3-shortcuts-answer]")).toHaveLength(0);
  expect(press("Enter")).toBe(false);
  expect(confirmed).toHaveBeenCalledTimes(1);
  // It fades out.
  find("[data-open]").setAttribute("data-ending-style", "");
  find("[data-open]").removeAttribute("data-open");
  await wait(600);
  expect(press("Enter")).toBe(true);
  expect(answers).toStrictEqual([]);
  find("[data-ending-style]").remove();
  await wait(600);
  press("Enter");
  expect(answers).toStrictEqual(["accept one"]);
});
