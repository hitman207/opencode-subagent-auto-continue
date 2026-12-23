import { Plugin } from "@opencode/plugin"
import { AutoContinue } from "./rpc.js"
import {
  DEFAULT_SETTINGS,
  decideRetry,
  isLimitError,
  normalizeSettings,
} from "./policy.js"
import type { Settings } from "./policy.js"

export default Plugin.define({
  id: "auto-continue",
  async setup(ctx) {
    const stored = (await ctx.storage.get("settings")) as
      | Record<string, unknown>
      | undefined
    let settings: Settings = normalizeSettings({
      ...DEFAULT_SETTINGS,
      ...(ctx.options as Record<string, unknown> | undefined),
      ...stored,
    })

    await ctx.rpc.register(AutoContinue, {
      get: async () => settings,
      update: async (input) => {
        settings = normalizeSettings({ ...settings, ...(input as object) })
        await ctx.storage.set("settings", {
          enabled: settings.enabled,
          baseDelayMs: settings.baseDelayMs,
          maxDelayMs: settings.maxDelayMs,
        } satisfies Record<string, boolean | number>)
        return settings
      },
    })

    await ctx.session.hook("retry", (event) => {
      if (!settings.enabled) return
      if (!isLimitError(event.error)) return
      event.decision = decideRetry(event.attempt, event.decision, settings)
    })
  },
})
