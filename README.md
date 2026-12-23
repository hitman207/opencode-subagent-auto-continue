# opencode-subagent-auto-continue

An OpenCode V2 plugin that waits out provider limit windows and keeps the turn
going, with quick controls in the TUI.

When a provider answers with a usage or rate limit, OpenCode normally retries
with its own short schedule and then gives up. This plugin replaces that delay
with exponential backoff, so a turn survives a real limit window instead of
dying on it.

## Features

- **Auto-continue with backoff** - when a failure looks like a usage or rate
  limit (HTTP 429, or a message/type matching `usage limit`, `rate limit`,
  `quota`, `free limit`, `go limit`, `too many requests`), the retry delay
  becomes exponential: 30 s base, 10 min cap, doubling per attempt. If the host
  already proposed a longer delay, that one is kept.
- **Quick controls** - TUI palette commands and a `/auto-continue` slash
  command to toggle the plugin or switch presets.
- **Persisted settings** - changes made from the TUI are stored by the server
  part and survive restarts.

## Install

From npm:

```jsonc
// ~/.config/opencode/opencode.json(c)
{
  "plugins": ["opencode-subagent-auto-continue"]
}
```

From a local checkout:

```jsonc
{
  "plugins": [
    {
      "package": "/absolute/path/opencode-auto-continue",
      "options": { "enabled": true, "baseDelayMs": 30000, "maxDelayMs": 600000 }
    }
  ]
}
```

## Configuration

All options are optional; the defaults are shown.

| Option | Default | Range | Meaning |
| --- | --- | --- | --- |
| `enabled` | `true` | boolean | Master switch. Off = the plugin does nothing and OpenCode's retry policy applies. |
| `baseDelayMs` | `30000` | 1 s - 1 h | First backoff delay. Doubles per attempt. |
| `maxDelayMs` | `600000` | base - 24 h | Upper bound of the backoff delay. |

Values from `opencode.json` options are merged under anything saved from the
TUI, so a TUI change wins until you change it back.

## TUI controls

- `Auto-continue: toggle` (palette, or `/auto-continue`) - turns the plugin on
  or off.
- `Auto-continue: settings` (palette) - pick On, Off, **Faster retries**
  (10 s base, 5 min cap) or **Slower retries** (2 min base, 30 min cap).

## How it works

The server part registers a `retry` session hook. OpenCode runs it after it
classifies a provider failure and before it schedules the next attempt, so the
plugin can rewrite the decision:

```ts
await ctx.session.hook("retry", (event) => {
  if (!settings.enabled) return
  if (!isLimitError(event.error)) return
  event.decision = decideRetry(event.attempt, event.decision, settings)
})
```

`isLimitError` matches `status === 429` or the limit terms above in the error
type or message. `decideRetry` computes `baseDelayMs * 2^(attempt-2)`, clamped
to `maxDelayMs`, and only replaces the host's decision when the backoff is
longer. OpenCode's built-in maximum attempt count still applies.

## Project layout

```
src/index.ts        server part: RPC contract and session retry hook
src/rpc.ts          typed RPC contract used by the TUI part
src/tui.ts          TUI part: palette commands and settings presets
src/policy.ts       pure retry policy logic
src/policy.test.ts  Node tests for the policy
```

## Development

```sh
npm install
npm test        # 12 tests for the policy
npm run typecheck
```

## Requirements

- OpenCode V2, plugin-capable release.
- Node 22+ to run the tests (Node 26 runs TypeScript natively).

## License

MIT
