# AGENTS.md

Keyboard shortcuts for T3 Code, as an unofficial patch of its web client. The [README](README.md) says what they do and where the code is.

- `pnpm verify` runs every check, and the pre-push hook runs it again. It doesn't open T3, so also run `pnpm run try` and press the keys there.
- **An answer can run a command on somebody's computer.** When it isn't clear which request a key means, the key does nothing. Test each such case.
- **Show a key only while it works.**
- **Change T3's code as little as possible.** Mark an element there, and do the rest in `src/shortcuts`. The patterns in `src/build.ts` have to match exactly once.
- **Look it up in T3's source** before you take a key: its default keybindings, and the places that handle the key themselves.
- This repository is public: no private names, paths or ticket numbers.
