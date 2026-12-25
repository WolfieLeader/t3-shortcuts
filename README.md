# T3 Shortcuts

Answer [T3 Code](https://t3.codes)'s approval requests without the mouse.

![An approval request with the keys on its Decline and Approve buttons](screenshot.png)

| Key | What it does |
| --- | --- |
| `⌘ Enter` | Approves the request |
| `⌘ Backspace` | Declines it |

On Windows and Linux, use `Ctrl` instead of `⌘`.

**The button shows the key while the key works.** It doesn't work when:

- the request appeared less than half a second ago
- more than one request is on screen
- T3 shows a warning on that button
- there is text or an image in the message box: T3 then does what it always does

A queued message waits: while a request is on screen, `⌘ Enter` answers the request first.

## Try it

There is no installer yet. You need Node.js 26, [pnpm](https://pnpm.io/installation), and [T3 Usage Sidebar](https://github.com/AdiY00/t3-usage-sidebar), because T3 loads only one custom frontend and this one builds on top of it.

```sh
pnpm install
pnpm run try
```

Then, in T3, choose **View → Use Custom Frontend…**, select the folder that the command prints, and choose **Trust and Use**.

Run `pnpm run try` again after each T3 update. To go back, select `~/.t3/frontends/sidebar-usage`, or choose **Restore bundled frontend**.

## How it works

This is an unofficial patch, built for T3 Code 0.1.17. It copies T3's web client on your computer and changes two places in the copy: it marks the two buttons, and it loads the shortcuts. If T3 changes one of those places, the build stops and says so.

The shortcuts press T3's own buttons. They send nothing anywhere.

## Develop

| Part | What it is |
| --- | --- |
| [`src/shortcuts`](src/shortcuts) | What runs in T3: plain TypeScript |
| [`src/build.ts`](src/build.ts) | Adds it to a copy of T3's web client |
| [`scripts/try.ts`](scripts/try.ts) | `pnpm run try` |

`pnpm verify` runs every check. The build uses [Effect](https://effect.website), and [coding-kit](https://github.com/WolfieLeader/coding-kit) sets up the checks.
