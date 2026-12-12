import { Rpc } from "@opencode/plugin/rpc";

export const UsageLimitsRpc = Rpc.define({
  events: {},
  id: "mynameistito.usage-limits",
  methods: {
    codexUsage: {
      input: {
        additionalProperties: false,
        type: "object",
      },
      output: {
        additionalProperties: false,
        properties: {
          usage: { type: ["object", "null"] },
        },
        required: ["usage"],
        type: "object",
      },
    },
  },
});
