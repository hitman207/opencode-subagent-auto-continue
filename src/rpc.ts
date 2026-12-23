// RPC contract for the auto-continue settings plugin.
import { Rpc } from "@opencode/plugin/rpc"

const settingsSchema = {
  type: "object",
  properties: {
    enabled: { type: "boolean" },
    baseDelayMs: { type: "number" },
    maxDelayMs: { type: "number" },
  },
  required: ["enabled", "baseDelayMs", "maxDelayMs"],
  additionalProperties: false,
} as const

export const AutoContinue = Rpc.define({
  id: "auto-continue.settings",
  methods: {
    get: {
      input: { type: "object", additionalProperties: false },
      output: settingsSchema,
    },
    update: {
      input: {
        type: "object",
        properties: settingsSchema.properties,
        additionalProperties: false,
      },
      output: settingsSchema,
    },
  },
  events: {},
})
