# Changelog

## Unreleased

- **Works with T3 Code 0.1.19:** T3 builds its web client in a new way, and the patch now finds its places in both. Checked with the nightly of January 2, 2027. T3 Code 0.1.18 still works.
- **`⌘ Enter` always confirms:** T3 0.1.19 asks some questions with a third answer next to Confirm, and the key never gives that one.

## 0.3.0

- **Always allow this session without the menu:** it is a button next to Approve, and `⌥ ⇧ ⌘ Enter` (`Ctrl Alt Shift Enter` outside macOS) presses it. Cancel stays in the `…` menu.
- **The `…` menu of a request stays open:** in a narrow window it closed as soon as you let go of the mouse, because the keys on the buttons went away and `…` moved. Now the keys stay while the menu is open, and still work.
- **What each answer does:** rest the mouse on a button to read it.
- **Hardened thread-menu lookup:** stores thread menu readers on a null-prototype object and checks `Object.hasOwn` before invoking them.

## 0.2.0

Built for T3 Code 0.1.18.

- **Works with T3 Code 0.1.18:** updated the delete-thread patch for 0.1.18's helper function while keeping compatibility with 0.1.17.
- **Confirm T3's dialogs with the keyboard:** confirmation dialogs (such as "Delete thread …?") show `Esc` on Cancel and `⌘ Enter` (`Ctrl Enter` outside macOS) on Confirm, ready immediately while ignoring held-key repeats.
- **Copy thread ID without a submenu:** it is next to Copy link in the menu of a thread, no longer inside Copy other. A thread without a branch has Copy path there too, and no Copy other.
- **New keys for a thread:** `⌥ ⌘ C` copies its ID, `⌥ ⌘ U` marks it unread, `⌥ ⌘ G` regenerates its title and `⌥ ⌘ Backspace` archives it. Outside macOS they are `Ctrl Alt C`, `Ctrl Alt U`, `Ctrl Alt G` and `Ctrl Alt H`. They work on the open thread, and in the menu of any thread. A key that you gave to something else in T3's settings stays yours.
- **Keys in the menu of every thread:** right-click a working, done or settled thread to see the keys for Pin, Settle or Un-settle, Mark unread, Rename (`F2`), Regenerate title, Copy link, Copy thread ID, Archive and Delete. T3 shows them only for the open thread. While the menu is open, a key does what its item does, for the thread you clicked. This is for T3 on macOS and in a browser: on Windows and Linux, T3 uses the system's menu, which shows no keys. An item that is off shows no key.
- **Delete any open thread:** `⌘ ⇧ Backspace` (`Ctrl Shift Backspace` outside macOS) also works while the open thread is working or done, not only when it is settled. T3 asks first.
- **Instant approval & confirm shortcuts:** removed the 500 ms wait and faint state on approval banners and confirm dialogs so keys show bright and work right away.
- **Stacked and scrollable approval banners:** when more than one approval request is on screen, keys target the focused card or stay with the first visible card instead of turning off everywhere, wait while an answered request is finishing, never cross from a side chat into the main thread, and hand off cleanly to the next card.
- **Always-visible composer and Un-settle keys:** shows live shortcuts directly on the model picker, voice dictation, permissions mode, and Un-settle controls, and unifies number picking across permissions, model options, and question prompts.
- **Instant window focus sync:** hints across all modules update immediately when the window gains or loses focus, and picker numbers stay active on the top open popup even when focus falls to the page body.
- **Safer typing detection:** sees into shadow-root editors (such as T3's file editor), `contenteditable="plaintext-only"`, and `role="textbox"`, hides hints while typing elsewhere, and blocks approval keys while a modal dialog is open.

## 0.1.0

The first release, built for T3 Code 0.1.17.

- **Answer an approval request with the keyboard:** `⌘ Enter` approves it and `⌘ Backspace` declines it. Outside macOS it is `Ctrl`.
- **A key works only when it is clear which request you mean:** the only one on screen, there for at least half a second, with nothing in the message box. A button shows its key at once, faint until the key works.
- **Go to the next thread that waits for an approval:** `⌘ ⇧ Y` opens it, also while the sidebar is closed. Outside macOS it is `Ctrl`. The sidebar shows the key on that thread.
- **Delete a settled thread:** while it is open, `⌘ ⇧ Backspace` does what Delete does in T3's menu, and T3 asks first. The key is next to "Settled" above the message box, and next to Delete in that menu.
- **Pick the effort by number:** in the open model picker (`⌘ ⇧ M`), `⌥ 1` to `⌥ 9` pick a level, also while you search for a model. Outside macOS it is `Alt`. Each level shows its number.
- **Pick the provider by number:** there, `⌥ ⇧ 1` to `⌥ ⇧ 9` pick your favorites or a provider. Each one shows its number.
- **See the number of each thread:** the sidebar shows `⌘ 1` to `⌘ 9` all the time, not only while you hold `⌘`. The status and the time stay visible.
- **See T3's own keys on hover** where T3 doesn't show them: the model, Usage, Settle, Branch, and in the side panel Close tab, Refresh and the address.
- **`npx t3-shortcuts` installs it**, and a background job adds it again after each T3 update.
- **`npx t3-shortcuts rules` shows why Claude still asks in Full access:** it lists the `ask` rules in Claude's settings, and the file of each one. It only reads.
- **It works with [T3 Usage Sidebar](https://github.com/AdiY00/t3-usage-sidebar):** one custom frontend has both.
