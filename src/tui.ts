import { Plugin } from "@opencode/plugin/tui"
import { AutoContinue } from "./rpc.js"
import { normalizeSettings } from "./policy.js"
import type { Settings } from "./policy.js"

export default Plugin.define({
  id: "auto-continue.tui",
  async setup(context) {
    const read = async (): Promise<Settings | undefined> => {
      try {
        return normalizeSettings(await context.client.rpc(AutoContinue).get({}))
      } catch {
        return undefined
      }
    }

    const write = async (
      patch: Partial<Settings>,
    ): Promise<Settings | undefined> => {
      try {
        return normalizeSettings(await context.client.rpc(AutoContinue).update(patch))
      } catch {
        return undefined
      }
    }

    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "auto-continue.toggle",
          title: "Auto-continue: toggle",
          group: "Auto-continue",
          palette: true,
          slash: { name: "auto-continue" },
          run: async () => {
            const current = await read()
            if (!current) {
              context.ui.toast.show({
                message: "Auto-continue server is not reachable",
                variant: "error",
              })
              return
            }
            const next = await write({ enabled: !current.enabled })
            if (!next) {
              context.ui.toast.show({
                message: "Auto-continue update failed",
                variant: "error",
              })
              return
            }
            context.ui.toast.show({
              message: `Auto-continue ${next.enabled ? "on" : "off"}`,
              variant: "success",
            })
          },
        },
        {
          id: "auto-continue.settings",
          title: "Auto-continue: settings",
          group: "Auto-continue",
          palette: true,
          run: async () => {
            const current = await read()
            if (!current) {
              context.ui.toast.show({
                message: "Auto-continue server is not reachable",
                variant: "error",
              })
              return
            }
            const pick = await context.ui.dialog.select({
              title: "Auto-continue",
              current: current.enabled ? "on" : "off",
              options: [
                {
                  title: "On",
                  value: "on",
                  description: "Wait out limit windows and retry the turn",
                },
                {
                  title: "Off",
                  value: "off",
                  description: "Use the built-in retry policy",
                },
                {
                  title: "Faster retries",
                  value: "fast",
                  description: "10 s base wait, 5 min cap",
                },
                {
                  title: "Slower retries",
                  value: "slow",
                  description: "2 min base wait, 30 min cap",
                },
              ],
            })
            const patches: Record<string, Partial<Settings>> = {
              on: { enabled: true },
              off: { enabled: false },
              fast: { baseDelayMs: 10_000, maxDelayMs: 300_000 },
              slow: { baseDelayMs: 120_000, maxDelayMs: 1_800_000 },
            }
            const patch = pick === undefined ? undefined : patches[pick]
            if (!patch) return
            const next = await write(patch)
            if (!next) {
              context.ui.toast.show({
                message: "Auto-continue update failed",
                variant: "error",
              })
              return
            }
            context.ui.toast.show({
              message: `Auto-continue: ${next.enabled ? "on" : "off"} (base ${Math.round(next.baseDelayMs / 1000)}s, cap ${Math.round(next.maxDelayMs / 1000)}s)`,
              variant: "success",
            })
          },
        },
      ],
    }))
  },
})
