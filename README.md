<div align="center">
<img src="https://raw.githubusercontent.com/WolfieLeader/t3-shortcuts/main/assets/t3-shortcuts-banner.svg" align="center" alt="banner" />

<h1 align="center">t3-shortcuts</h1>

<p align="center">
  Answer T3 Code's approval requests without the mouse.<br/>
  An unofficial patch that runs only on your computer.
</p>

<a href="https://opensource.org/licenses/MIT" rel="nofollow"><img src="https://img.shields.io/github/license/WolfieLeader/t3-shortcuts?color=DC343B" alt="License"></a>
<a href="https://www.npmjs.com/package/t3-shortcuts" rel="nofollow"><img src="https://img.shields.io/npm/v/t3-shortcuts?color=0078D4" alt="npm version"></a>
<a href="https://www.npmjs.com/package/t3-shortcuts" rel="nofollow"><img src="https://img.shields.io/npm/dt/t3-shortcuts.svg?color=03C03C" alt="npm downloads"></a>
<a href="https://github.com/WolfieLeader/t3-shortcuts" rel="nofollow"><img src="https://img.shields.io/github/stars/WolfieLeader/t3-shortcuts" alt="stars"></a>

</div>

![An approval request with the keys on its Decline and Approve buttons](https://raw.githubusercontent.com/WolfieLeader/t3-shortcuts/main/assets/screenshot.png)

<p align="center">
  <img src="https://raw.githubusercontent.com/WolfieLeader/t3-shortcuts/main/assets/menu.png" width="230" alt="Thread context menu with keyboard shortcuts on every action and Copy thread ID at top level" />
  &nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/WolfieLeader/t3-shortcuts/main/assets/confirm.png" width="460" alt="Confirmation dialog showing Esc on Cancel and Command+Enter on Confirm" />
</p>

## Highlights ✨

- **Approve and decline by key** — `⌘ Enter` and `⌘ Backspace`, or `Ctrl` on Windows and Linux
- **Always allow this session in one step** — it is a button next to Approve, not in the `…` menu, and its key is `⌘ ⌥ ⇧ Enter`
- **Confirm T3's own questions by key** — `⌘ Enter` on "Delete thread …?" and the like, and `Esc` cancels
- **Go to the next thread that waits for you** — `⌘ ⇧ Y`, then answer it
- **Delete the open thread** — `⌘ ⇧ Backspace`, whether it is working, done or settled (T3 asks first). `Un-settle` shows its key next to it
- **Copy the thread ID** — `⌘ ⌥ C`, or right-click a thread: Copy thread ID is next to Copy link, not in a submenu
- **Archive, mark unread and regenerate the title by key** — `⌘ ⌥ Backspace`, `⌘ ⌥ U` and `⌘ ⌥ G`
- **Keys in the menu of every thread** — right-click any thread to see the keys, and a key pressed there is for that thread
- **Pick effort, provider, permissions and options by number** — `⌘ ⇧ M`, then `⌥ 1` or `⌥ ⇧ 1`; `1`–`9` or `⌥ 1`–`⌥ 9` in option and permissions menus; `⌥ 1`–`⌥ 9` stays working across multiple-choice questions even after focus leaves the message box
- **See the number of each thread** — `⌘ 1` to `⌘ 9`, without holding `⌘`
- **T3's own keys on buttons and on hover** — shown on the model, voice, Un-settle and (when visible) permissions buttons, plus on hover for Usage, Settle, Branch and more
- **Always honest** — a key is shown only while it works
- **Works with [T3 Usage Sidebar](https://github.com/AdiY00/t3-usage-sidebar)** — one custom frontend has both
- **Stays after T3 updates** — it adds itself again
- **Private** — it presses T3's own buttons and sends nothing anywhere

## Installation 📦

Requires Node.js 22 or later, and T3 Code. Built for T3 Code 0.1.18.

```bash
npx t3-shortcuts
```

| System | Before you run the command |
| --- | --- |
| macOS | Nothing. With more than one T3 app, set `T3_APP=/path/to/T3.app`. |
| Linux | Open T3. An AppImage has files only while it is open. |
| Windows | Open a WSL project in T3. Run the command in WSL with systemd, with `T3_WINDOWS_HOME=/mnt/c/Users/YOU` in front. |

## Quick Start 🚀

1. In T3, choose **View → Use Custom Frontend…**
2. Select the folder that the command printed.
3. Choose **Trust and Use**.

That is all: the shortcuts stay after each T3 update.

## Shortcuts ⌨️

| macOS | Windows and Linux | What it does |
| --- | --- | --- |
| `⌘ Enter` | `Ctrl Enter` | Approves the request |
| `⌘ Backspace` | `Ctrl Backspace` | Declines it |
| `⌘ ⌥ ⇧ Enter` | `Ctrl Alt Shift Enter` | Always allows it in this session. T3 has its own `⌘ ⇧ Enter` and `⌘ ⌥ Enter`, so this needs both |
| `⌘ Enter` | `Ctrl Enter` | Confirms a question of T3, such as "Delete thread …?". `Esc` cancels it, which is T3's own key |
| `⌘ ⇧ Y` | `Ctrl Shift Y` | Opens the next thread that waits for an approval. The sidebar shows the key on that thread |
| `⌘ ⇧ Backspace` | `Ctrl Shift Backspace` | Deletes the open thread, whether it is working, done or settled. T3 asks first, unless you turned that off in its settings |
| `⌘ ⌥ Backspace` | `Ctrl Alt H` | Archives the open thread, unless it is working. T3 asks first if you chose that in its settings |
| `⌘ ⌥ C` | `Ctrl Alt C` | Copies the ID of the open thread. T3's own `⌘ ⇧ C` copies a link |
| `⌘ ⌥ U` | `Ctrl Alt U` | Marks the open thread unread, or read again |
| `⌘ ⌥ G` | `Ctrl Alt G` | Regenerates the title of the open thread |
| `F2` | `F2` | Renames a thread, in its open menu. In the sidebar it is T3's own key |
| `⌥ 1` to `⌥ 9` | `Alt 1` to `Alt 9` | Picks an effort level in the open model picker (`⌘ ⇧ M`), an item in permissions or option menus, or an option in a multiple-choice question (even after focus leaves the message box) |
| `1` to `9` | `1` to `9` | Also picks an item in permissions and option menus (and effort levels once focus leaves search) |
| `⌥ ⇧ 1` to `⌥ ⇧ 9` | `Alt Shift 1` to `Alt Shift 9` | Picks a provider there. The first is your favorites |

**What each answer does.** Rest the mouse on a button to read it there too:

| Answer | What it does |
| --- | --- |
| **Approve** | Allows only this call |
| **Always allow this session** | Allows this call and matching ones for the rest of the session. The agent decides what matches: for Codex that can be every later command |
| **Decline** | Refuses this call, and the agent continues |
| **Cancel**, in the `…` menu | Refuses this call and stops the current turn. It has no key |

T3 has keys of its own, and shows most of them only when you rest the mouse on a button. The shortcuts show T3's live keys directly on the model, voice, permissions (`Full access`) and `Un-settle` buttons while they work, and add hover keys for Usage, Settle, Branch, Close tab, Refresh and the address. The sidebar shows the number of each thread all the time, not only while you hold `⌘`. If you change a key in T3's settings, you see the new one.

**In the menu of a thread**, T3 shows keys only for the open thread, because its keys always change that one. With the shortcuts, the menu of every thread shows them, and while it is open they are for the thread you clicked:

| | Its menu is open | No menu is open |
| --- | --- | --- |
| The open thread | Its keys work | They all work, except `F2` |
| Any other thread | Its keys work, for that thread | The keys are for the open thread |

T3 has commands for Mark unread and Regenerate title, but no keys. If you choose your own in T3's settings, those work instead. A key that you gave to something else there stays yours, and the menu doesn't show it. Archive is `H` outside macOS because `Ctrl Alt Backspace` can end your session on Linux.

T3 on Windows and Linux uses the system's menu, which shows no keys.

## When a Key Does Nothing 🛡️

An answer can run a command on your computer, so a key works only when it is clear which request you mean:

| On screen | What happens |
| --- | --- |
| More than one request | It answers the one that shows the keys: the one with the focus, or else the first on screen. That one keeps them until you answer it, scroll it away or focus another one, also when a new request appears above it |
| T3 is still sending your answer | Nothing, however often you press. The next request gets the keys once this one is gone |
| The focus is in a side chat | It answers only a request in that side chat, never one in the main thread. With the focus elsewhere, the main thread goes first |
| You are typing in a search, a file or the terminal | Nothing, and the buttons show no keys |
| A dialog of T3 is open | No request is answered. If it is a question, `⌘ Enter` confirms that |
| A warning on the button | Use the mouse for that button |
| Text or an image in the message box | What T3 always does. `⌘ ⇧ Backspace` deletes no thread then, and `⌘ ⌥ Backspace` archives none |

A queued message waits: while a request is on screen, `⌘ Enter` answers the request first.

## When Claude Still Asks 🙋

T3's **Full access** starts Claude in its bypass mode. Claude still asks when a command matches an `ask` rule in its own settings. This lists those rules and the file of each one, for the folder you run it in:

```bash
npx t3-shortcuts rules
```

- **To get fewer requests, make a rule narrower.** With `Bash(gh release *)` even `gh release view` asks. With `Bash(gh release create *)` it doesn't.
- **An `allow` rule doesn't help,** because Claude checks `ask` rules first.
- **It only reads,** and prints nothing but the rules.

On Windows it reads the settings in WSL. For Claude on Windows itself, set `CLAUDE_CONFIG_DIR` to the `.claude` folder in your Windows home folder.

## With T3 Usage Sidebar 📊

T3 loads only one custom frontend. If you also use [T3 Usage Sidebar](https://github.com/AdiY00/t3-usage-sidebar), the shortcuts are added on top of it, and one folder has both.

- **Keep the `t3-shortcuts` folder selected in T3**, also when you install the sidebar later.
- **After a T3 update** the sidebar goes first and the shortcuts follow, which takes up to ten minutes.
- **If you uninstall the sidebar**, it also leaves this folder within five minutes.

## If Something Is Wrong 🩹

- **T3 looks broken:** choose **Restore Bundled Frontend** in T3, or select the build before it, `~/.t3/frontends/t3-shortcuts-previous`.
- **Something is off after a T3 update:** run `npx t3-shortcuts@latest`.
- **See what the background job did:** `~/.local/share/t3-shortcuts/update.log` on macOS, `journalctl --user -u t3-shortcuts` on Linux.
- **Remove it:** `npx t3-shortcuts uninstall`. Then choose **Restore Bundled Frontend** in T3, or select the sidebar's own folder.

## How It Works 🔧

This is an unofficial patch. It copies T3's web client on your computer, changes a few places in the copy, and writes the result as a [custom frontend](https://t3.codes/docs/custom-frontends). It marks the answer buttons and the ones under T3's questions, takes Always allow this session out of the `…` menu, gives the shortcuts T3's own way to delete a thread, to archive it, to copy and to look up a key, adds the new keys to T3's list, gives the menu of every thread its keys and Copy thread ID, shows the numbers in the sidebar, and loads the shortcuts. The installed app stays as it is.

If T3 changes the buttons, the patch stops and your current build stays. If it changes one of the other places, only what needs that place is left out. The background job (launchd or systemd) checks for a new T3 every five minutes. It never downloads anything.

## Development 🛠️

Requires Node.js 26 and [pnpm](https://pnpm.io/installation).

```bash
pnpm install
pnpm verify
node dist/cli.mjs
```

| Part | What it is |
| --- | --- |
| [`src/shortcuts`](https://github.com/WolfieLeader/t3-shortcuts/tree/main/src/shortcuts) | What runs in T3: plain TypeScript |
| [`src/patch.ts`](https://github.com/WolfieLeader/t3-shortcuts/blob/main/src/patch.ts) | Finds the places in T3's code. Look here first when a T3 update breaks something |
| [`src/publish.ts`](https://github.com/WolfieLeader/t3-shortcuts/blob/main/src/publish.ts) | Writes the patched copy, and keeps the build before it |
| [`src/t3.ts`](https://github.com/WolfieLeader/t3-shortcuts/blob/main/src/t3.ts) | Finds T3 and the usage sidebar on macOS, Linux and Windows |
| [`src/rules.ts`](https://github.com/WolfieLeader/t3-shortcuts/blob/main/src/rules.ts) | Lists Claude's `ask` rules |
| [`src/job`](https://github.com/WolfieLeader/t3-shortcuts/tree/main/src/job) | The background job, for launchd and systemd |

The installer uses [Effect](https://effect.website), and [coding-kit](https://github.com/WolfieLeader/coding-kit) sets up the checks.

## Contributions 🤝

- Open an [issue](https://github.com/WolfieLeader/t3-shortcuts/issues) or feature request
- Submit a PR to improve the package
- Star the repo if you find it useful

<div align="center">
<br/>

Crafted carefully by [WolfieLeader](https://github.com/WolfieLeader)

This project is licensed under the [MIT License](https://opensource.org/licenses/MIT).

</div>
