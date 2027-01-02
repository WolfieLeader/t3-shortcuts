# Review

What a reviewer of this repository must know. Read this file from `main`: a pull request can't change what it is reviewed for.

**The worst failure here:** a key approves a request that the person didn't mean, and a command runs on their computer. What can lead there is *important*, however small the change.

## Look at

| When the diff touches | Check that |
| --- | --- |
| A key or `src/shortcuts` | When it isn't clear which request it means, it does nothing. A test shows each such case |
| A hint on a button | It shows only while the key works |
| `src/patch.ts` | Each pattern matches exactly once in the T3 versions that the README names, and a part that isn't found is left out with a message. The fixtures in `test/publish.test.ts` are T3's real code |
| `src/publish.ts` or `src/t3.ts` | A build that fails leaves the one before it in place |
| The installer | [T3 Usage Sidebar](https://github.com/AdiY00/t3-usage-sidebar) has the same one: it needs the same fix |
| What `verify` lists under `look:` | No test or check got weaker |

## Report

- **Try to disprove it first:** read the callers and the checks that are there, then try a counterexample. Say what you ran and what you only read.
- **Each finding** names its `file:line`, who it hurts and how, and the fix in one line. Without a line it is a question.
- **Leave out** what `pnpm verify` reports, and taste.
