# Changelog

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
