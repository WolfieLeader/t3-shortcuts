// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { startAnswer } from "./answer.ts";
import { addFileEditor, addPlace, pressIn } from "./fixtures.ts";
import { startNext } from "./next.ts";

type Status = "approval" | "input" | "done";
type Thread = { name: string; status: Status; request: number };

const messageBox = '[data-testid="composer-editor"]';
/** T3's icons for "Approval" and "Input". */
const icons: Record<Status, string> = {
  approval: '<svg><mask><path d="M12 8v4M12 16h.01"></path></mask><g></g></svg>Approval',
  input: '<svg><mask><path d="M9.1 9a3 3 0 0 1 5.82 1c0 2-2.91 3-2.91 3M12 17h.01"></path></mask></svg>Input',
  done: "now",
};

let threads: Thread[] = [];
let open = "";
/** How long T3 takes to show a thread. */
let loading = 0;
let clicks: string[] = [];
let answers: { answer: string; time: number }[] = [];
let shown = { request: "", at: 0 };

const platform = vi.spyOn(navigator, "platform", "get");
const hasFocus = vi.spyOn(document, "hasFocus");
/** happy-dom has no layout, so each button says where it is: `accept` at 0 and `decline` at 1. */
document.elementFromPoint = (x) => document.querySelector(`[data-t3-shortcuts^="${x === 0 ? "accept" : "decline"}"]`);
vi.spyOn(HTMLButtonElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
  return new DOMRect(this.dataset["t3Shortcuts"]?.startsWith("accept") ? 0 : 1, 0, 0, 0);
});
vi.useFakeTimers();
startAnswer();
startNext();
let heard = false;
document.addEventListener("keydown", () => (heard = true), { capture: true });

const wait = (time: number) => vi.advanceTimersByTimeAsync(time);

const find = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
};

const row = ({ name, status }: Thread) =>
  `<li data-thread-item="${name}"><div role="button" tabindex="0" data-sidebar-row="${name}"
    ${name === open ? 'aria-current="page"' : ""}>${name}<span id="status-${name}">${icons[status]}</span></div></li>`;

/** Shows the sidebar, and the request of the open thread, in the same two buttons as the request before it. */
const render = () => {
  find("ul").innerHTML = threads.map(row).join("");
  const thread = threads.find(({ name }) => name === open);
  const request = thread?.status === "approval" ? `${thread.name}-${thread.request}` : "";
  if (request !== shown.request) shown = { request, at: performance.now() };
  if (request === "") {
    find("main").replaceChildren();
    return;
  }
  if (document.querySelector("main button") === null) find("main").innerHTML = "<button></button><button></button>";
  for (const [index, button] of document.querySelectorAll("main button").entries()) {
    button.setAttribute("data-t3-shortcuts", `${index === 0 ? "decline" : "accept"} ${request}`);
  }
};

const openThread = (name: string) => {
  history.pushState(null, "", `/local/${name}`);
  open = name;
  render();
};

/** Shows these threads, and opens the one with this name. */
const show = async (statuses: Record<string, Status>, name = "") => {
  threads = Object.entries(statuses).map(([thread, status]) => ({ name: thread, status, request: 1 }));
  openThread(name);
  await wait(1000);
};

/** Returns whether T3 and the browser still get the key. */
const press = (key: string, keys: KeyboardEventInit = {}, target = messageBox) => {
  heard = false;
  const event = new KeyboardEvent("keydown", { key, metaKey: true, bubbles: true, cancelable: true, ...keys });
  find(target).dispatchEvent(event);
  expect(event.defaultPrevented).toBe(!heard);
  return heard;
};

/** Chrome reports a small letter while Cmd is held on macOS, and a capital one with Ctrl. */
const next = (keys: KeyboardEventInit = {}, target = messageBox) =>
  press("y", { code: "KeyY", shiftKey: true, ...keys }, target);

const hints = () =>
  [...document.querySelectorAll("[data-t3-shortcuts-next]")].map(
    (status) => `${status.id} ${status.getAttribute("data-t3-shortcuts-next")}`,
  );

beforeEach(async () => {
  loading = 0;
  platform.mockReturnValue("MacIntel");
  hasFocus.mockReturnValue(true);
  document.body.innerHTML = `<div id="sidebar"><nav data-app-sidebar><ul></ul></nav></div><main></main>
    <input id="search" /><div data-terminal-owner="drawer"><textarea id="terminal"></textarea></div>
    <form data-chat-composer-form="true">
      <div contenteditable="true" data-testid="composer-editor"></div><button type="submit" disabled>Send</button>
    </form>`;
  find("ul").addEventListener("click", ({ target }) => {
    const name =
      target instanceof Element ? target.closest<HTMLElement>("[data-sidebar-row]")?.dataset["sidebarRow"] : "";
    if (name === undefined || name === "") return;
    clicks.push(name);
    if (loading === 0) openThread(name);
    else window.setTimeout(() => openThread(name), loading);
  });
  // T3 removes a request once it is answered, and here the thread asks for the next one at once.
  find("main").addEventListener("click", ({ target }) => {
    if (!(target instanceof HTMLButtonElement)) return;
    answers.push({ answer: target.dataset["t3Shortcuts"] ?? "", time: performance.now() - shown.at });
    const thread = threads.find(({ name }) => name === open);
    if (thread !== undefined) thread.request += 1;
    render();
  });
  await wait(1000);
  clicks = [];
  answers = [];
});

describe("the next thread", () => {
  it.each<[string, Record<string, Status>, string, string]>([
    ["below the open one", { a: "approval", b: "done", c: "approval", d: "approval" }, "b", "c"],
    ["from the top after the last one", { a: "done", b: "approval", c: "done", d: "done" }, "c", "b"],
    ["below the open one when that waits too", { a: "approval", b: "approval", c: "approval" }, "b", "c"],
    ["from the top when the open one is the last", { a: "approval", b: "approval" }, "b", "a"],
    ["from the top when the open one isn't in the list", { a: "done", b: "approval", c: "approval" }, "", "b"],
    ["past a question, which has no answer keys", { a: "done", b: "input", c: "approval" }, "a", "c"],
  ])("is the first that waits %s", async (_, statuses, name, expected) => {
    await show(statuses, name);
    expect(hints()).toStrictEqual([`status-${expected} ⇧⌘Y`]);
    expect(next()).toBe(false);
    expect(clicks).toStrictEqual([expected]);
  });

  it.each<[string, Record<string, Status>]>([
    ["no thread waits", { a: "done", b: "input" }],
    ["only the open one waits", { a: "approval", b: "done" }],
  ])("is none when %s", async (_, statuses) => {
    await show(statuses, "a");
    expect(hints()).toStrictEqual([]);
    expect(next()).toBe(true);
    expect(clicks).toStrictEqual([]);
  });

  it("is never the heading of a group, or an example in the settings", async () => {
    await show({ a: "done" }, "a");
    find("ul").insertAdjacentHTML("beforeend", `<li><button data-sidebar-row="group">${icons.approval}</button></li>`);
    const example = document.createElement("ul");
    example.innerHTML = row({ name: "example", status: "approval", request: 1 });
    example.addEventListener("click", () => clicks.push("example"));
    document.body.append(example);
    await wait(1000);
    expect(hints()).toStrictEqual([]);
    expect(next()).toBe(true);
    expect(clicks).toStrictEqual([]);
  });

  it("opens while the sidebar is closed", async () => {
    await show({ a: "done", b: "approval" }, "a");
    find("#sidebar").setAttribute("inert", "");
    expect(next()).toBe(false);
    expect(clicks).toStrictEqual(["b"]);
  });
});

describe("the key", () => {
  beforeEach(() => show({ a: "done", b: "approval", c: "approval" }, "a"));

  it("is Ctrl outside macOS", async () => {
    platform.mockReturnValue("Linux x86_64");
    await wait(200);
    expect(hints()).toStrictEqual(["status-b Ctrl+Shift+Y"]);
    expect(next()).toBe(true);
    expect(press("Y", { code: "KeyY", metaKey: false, ctrlKey: true, shiftKey: true })).toBe(false);
    expect(clicks).toStrictEqual(["b"]);
  });

  it.each([
    ["German", "y", "KeyZ"],
    ["Russian", "Н", "KeyY"],
  ])("is the letter Y on a %s keyboard", (_, key, code) => {
    expect(press(key, { code, shiftKey: true })).toBe(false);
    expect(clicks).toStrictEqual(["b"]);
  });

  it("is no other key", () => {
    expect(press("z", { code: "KeyY", shiftKey: true })).toBe(true);
    expect(press("u", { code: "KeyU", shiftKey: true })).toBe(true);
    for (const modifier of ["altKey", "ctrlKey", "isComposing"]) expect(next({ [modifier]: true })).toBe(true);
    expect(next({ shiftKey: false })).toBe(true);
    expect(next({ metaKey: false })).toBe(true);
    expect(clicks).toStrictEqual([]);
  });

  it("opens one thread per press, also when it is held", async () => {
    expect(next()).toBe(false);
    await wait(500);
    expect(next({ repeat: true })).toBe(false);
    expect(clicks).toStrictEqual(["b"]);
    expect(next()).toBe(false);
    expect(clicks).toStrictEqual(["b", "c"]);
  });

  it("works with text in the message box", () => {
    find(messageBox).textContent = "a long message";
    expect(next()).toBe(false);
    expect(clicks).toStrictEqual(["b"]);
  });

  it.each(["#search", "#terminal"])("does nothing in %s, and isn't shown", async (place) => {
    expect(hints()).toStrictEqual(["status-b ⇧⌘Y"]);
    find(place).focus();
    await wait(200);
    expect(hints()).toStrictEqual([]);
    expect(next({}, place)).toBe(true);
    expect(clicks).toStrictEqual([]);
  });

  it.each<[string, () => HTMLElement]>([
    ["a text box", () => addPlace("role", "textbox")],
    ["plain text", () => addPlace("contenteditable", "plaintext-only")],
    ["T3's file editor, which is in a shadow root", addFileEditor],
  ])("does nothing in %s, and isn't shown", async (_, add) => {
    const place = add();
    place.focus();
    await wait(200);
    expect(hints()).toStrictEqual([]);
    expect(pressIn(place, { key: "y", code: "KeyY", metaKey: true, shiftKey: true })).toBe(true);
    expect(clicks).toStrictEqual([]);
    find(messageBox).setAttribute("role", "textbox");
    find(messageBox).focus();
    await wait(200);
    expect(hints()).toStrictEqual(["status-b ⇧⌘Y"]);
    expect(next()).toBe(false);
  });

  it.each(["dialog", "alert-dialog", "sheet"])("does nothing behind an open %s, and isn't shown", async (name) => {
    document.body.insertAdjacentHTML("beforeend", `<div data-slot="${name}-popup"></div>`);
    await wait(200);
    expect(hints()).toStrictEqual(["status-b ⇧⌘Y"]);
    find(`[data-slot="${name}-popup"]`).setAttribute("data-open", "");
    await wait(200);
    expect(hints()).toStrictEqual([]);
    expect(next()).toBe(true);
    expect(clicks).toStrictEqual([]);
  });

  it("does nothing in a window without focus, and isn't shown", async () => {
    hasFocus.mockReturnValue(false);
    await wait(200);
    expect(hints()).toStrictEqual([]);
    expect(next()).toBe(true);
    expect(clicks).toStrictEqual([]);
    // It is back without a click, and without a wait.
    hasFocus.mockReturnValue(true);
    window.dispatchEvent(new Event("focus"));
    expect(hints()).toStrictEqual(["status-b ⇧⌘Y"]);
    hasFocus.mockReturnValue(false);
    window.dispatchEvent(new Event("blur"));
    expect(hints()).toStrictEqual([]);
  });

  it("moves to the next thread, and goes away with the last request", async () => {
    next();
    await wait(200);
    expect(hints()).toStrictEqual(["status-c ⇧⌘Y"]);
    for (const thread of threads) thread.status = "done";
    render();
    await wait(200);
    expect(hints()).toStrictEqual([]);
  });
});

describe("with the answer keys", () => {
  it("approves one request after another", async () => {
    await show({ a: "done", b: "approval", c: "approval" }, "a");
    for (const expected of ["accept b-1", "accept c-1"]) {
      next();
      await wait(700);
      expect(press("Enter")).toBe(false);
      expect(answers.at(-1)?.answer).toBe(expected);
    }
  });

  it("waits again when you come back to a request at once", async () => {
    await show({ a: "approval", b: "approval" }, "a");
    next();
    await wait(20);
    next();
    await wait(20);
    expect(clicks).toStrictEqual(["b", "a"]);
    press("Enter");
    expect(answers).toStrictEqual([]);
    await wait(700);
    press("Enter");
    expect(answers.map(({ answer }) => answer)).toStrictEqual(["accept a-1"]);
  });

  // It takes 3 seconds, and more on a busy computer.
  it(
    "never answers a request that was on screen for less than half a second, however fast you press",
    { timeout: 30_000 },
    async () => {
      // The same random numbers in each run, so that a failure repeats.
      let seed = 1;
      const random = (limit: number) => {
        seed = (seed * 48_271) % 2_147_483_647;
        return seed % limit;
      };
      for (let round = 0; round < 40; round += 1) {
        await show({ a: "approval", b: "done", c: "approval", d: round % 2 === 0 ? "approval" : "done" }, "a");
        loading = random(3) * 40;
        for (let step = 0; step < 25; step += 1) {
          const repeat = random(4) === 0;
          if (random(2) === 0) next({ repeat });
          else press(random(3) === 0 ? "Backspace" : "Enter", { repeat });
          // Often a few keys at once, and sometimes long enough for an answer.
          await wait(random([1, 20, 20, 150, 900][random(5)] ?? 1));
        }
      }
      expect(clicks.length).toBeGreaterThan(100);
      expect(answers.length).toBeGreaterThan(10);
      expect(Math.min(...answers.map(({ time }) => time))).toBeGreaterThanOrEqual(500);
    },
  );
});
