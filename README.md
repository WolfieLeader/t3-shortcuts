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

## Highlights ✨

- **Approve and decline by key** — `⌘ Enter` and `⌘ Backspace`, or `Ctrl` on Windows and Linux
- **Always honest** — a button shows its key only while the key works
- **Hard to press by accident** — a request has to be on screen for half a second first
- **Works with [T3 Usage Sidebar](https://github.com/AdiY00/t3-usage-sidebar)** — one custom frontend has both
- **Private** — it presses T3's own buttons and sends nothing anywhere

## Installation 📦

Requires Node.js 26, [pnpm](https://pnpm.io/installation), and T3 Usage Sidebar. Built for T3 Code 0.1.17. There is no installer yet:

```bash
git clone https://github.com/WolfieLeader/t3-shortcuts
cd t3-shortcuts
pnpm install
pnpm run try
```

## Quick Start 🚀

1. In T3, choose **View → Use Custom Frontend…**
2. Select the folder that the command printed.
3. Choose **Trust and Use**.

Run `pnpm run try` again after each T3 update. To go back, select `~/.t3/frontends/sidebar-usage`, or choose **Restore Bundled Frontend**.

## Shortcuts ⌨️

| macOS | Windows and Linux | What it does |
| --- | --- | --- |
| `⌘ Enter` | `Ctrl Enter` | Approves the request |
| `⌘ Backspace` | `Ctrl Backspace` | Declines it |

## When a Key Does Nothing 🛡️

An answer can run a command on your computer, so a key works only when it is clear which request you mean:

| On screen | What happens |
| --- | --- |
| The request appeared less than half a second ago | Nothing |
| More than one request | Nothing, until one is left |
| A warning on the button | Use the mouse for that button |
| Text or an image in the message box | What T3 always does |

A queued message waits: while a request is on screen, `⌘ Enter` answers the request first.

## How It Works 🔧

It copies T3's web client on your computer and changes two places in the copy: it marks the two buttons, and it loads the shortcuts. The installed app stays as it is. If T3 changes one of those places, the build stops and says so.

## Development 🛠️

```bash
pnpm install
pnpm verify
```

| Part | What it is |
| --- | --- |
| [`src/shortcuts`](https://github.com/WolfieLeader/t3-shortcuts/tree/main/src/shortcuts) | What runs in T3: plain TypeScript |
| [`src/build.ts`](https://github.com/WolfieLeader/t3-shortcuts/blob/main/src/build.ts) | Adds it to a copy of T3's web client, with [Effect](https://effect.website) |

[coding-kit](https://github.com/WolfieLeader/coding-kit) sets up the checks.

## Contributions 🤝

- Open an [issue](https://github.com/WolfieLeader/t3-shortcuts/issues) or feature request
- Submit a PR to improve the package
- Star the repo if you find it useful

<div align="center">
<br/>

Crafted carefully by [WolfieLeader](https://github.com/WolfieLeader)

This project is licensed under the [MIT License](https://opensource.org/licenses/MIT).

</div>
