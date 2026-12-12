import { Plugin } from "@opencode/plugin/tui";
import { Effect } from "effect";

import { ProviderTransportError } from "@/errors.ts";
import {
  createUsageLimitsPlugin,
  makeProductionDependencies,
} from "@/plugin.tsx";
import { UsageLimitsRpc } from "@/rpc.ts";
import { isRecord } from "@/utils.ts";

export default Plugin.define({
  id: "mynameistito.usage-limits",
  setup(context) {
    const dependencies = makeProductionDependencies(undefined, (timeoutMs) =>
      Effect.tryPromise({
        catch: () =>
          new ProviderTransportError({
            cause: "unknown",
            operation: "fetch-usage",
            providerID: "codex",
          }),
        try: async (signal) => {
          const result = await context.client
            .rpc(UsageLimitsRpc)
            .codexUsage({}, { location: context.location, signal });

          if (
            isRecord(result) &&
            (result.usage === null || isRecord(result.usage))
          ) {
            return result.usage;
          }

          throw new Error("Invalid Codex usage RPC response");
        },
      }).pipe(
        Effect.timeoutOrElse({
          duration: timeoutMs,
          orElse: () =>
            Effect.fail(
              new ProviderTransportError({
                cause: "unknown",
                operation: "fetch-usage",
                providerID: "codex",
              })
            ),
        })
      )
    );

    return createUsageLimitsPlugin(dependencies)(context);
  },
});
