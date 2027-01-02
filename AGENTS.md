# AGENTS.md

Keyboard shortcuts for T3 Code, as an unofficial patch of its web client. The [README](README.md) says what they do and where the code is.

- `pnpm verify` runs every check, and the pre-push hook runs it again. It doesn't open T3, so also run `node dist/cli.mjs update`, select the folder in T3, and press the keys.
- **An answer can run a command on somebody's computer.** When it isn't clear which request a key means, the key does nothing. Test each such case.
- **Show a key only while it works.**
- **The checks come from `coding-kit` v0.7.0 (1ba8e4cd).** `security.yml` scans for secrets (with `.betterleaks.toml`), vulnerable dependencies, unsafe workflows and dead code, and `codeql.yml` scans the code. Both also run weekly. `tools/tools.tsv` pins the tools of `security.yml`.
- **Change T3's code as little as possible.** Mark an element there, and do the rest in `src/shortcuts`. The patterns in `src/patch.ts` have to match exactly once.
- **Look it up in T3's source** before you take a key: its default keybindings, and the places that handle the key themselves.
- This repository is public: no private names, paths or ticket numbers.
- **To release,** a pull request sets the version in `package.json` and adds `## <version>` to `CHANGELOG.md`. After the merge, run the **Publish** workflow on `main` (`gh workflow run publish.yml`). That publishes to npm via OIDC and creates the tag and GitHub Release. Never trigger Publish or run `npm publish` yourself.
- **The installer is the one of [T3 Usage Sidebar](https://github.com/AdiY00/t3-usage-sidebar)**: `src/run.ts`, `src/errors.ts`, `src/job`, and most of `src/cli.ts`, `src/publish.ts` and `src/t3.ts`. Fix a bug in both. `findBase` in `src/t3.ts` depends on two of its paths.
