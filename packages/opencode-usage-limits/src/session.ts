import {
  pluginProviderForOpenCode,
  PROVIDER_REGISTRY,
} from "@/providers/index.ts";
import type {
  ProviderDisplayConfig,
  ProviderID,
  FooterWindow,
  ProviderState,
  ProviderUsage,
  UsageWindow,
} from "@/types.ts";
import type { UsageWindowKind } from "@/usage.ts";
import { isRecord, isString } from "@/utils.ts";
import type { JsonValue } from "@/utils.ts";

const getProviderFromMessage = (message: JsonValue): string | undefined => {
  if (!isRecord(message)) {
    return undefined;
  }

  const info = isRecord(message.info) ? message.info : message;

  if (isString(info.providerID)) {
    return info.providerID;
  }

  if (isRecord(info.model) && isString(info.model.providerID)) {
    return info.model.providerID;
  }

  if (isString(message.providerID)) {
    return message.providerID;
  }

  if (isRecord(message.model) && isString(message.model.providerID)) {
    return message.model.providerID;
  }

  return undefined;
};

/**
 * Finds the provider ID on the newest session message that includes one.
 *
 * @param messages - Session messages ordered from oldest to newest.
 * @returns The most recent provider ID, or `undefined` if none is present.
 */
export const currentProviderID = (
  messages: readonly JsonValue[]
): string | undefined => {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const providerID = getProviderFromMessage(messages[index]);

    if (providerID) {
      return providerID;
    }
  }

  return undefined;
};

const windowFromState = (
  state: ProviderState | undefined
): ProviderUsage | undefined => {
  if (!state) {
    return undefined;
  }

  if (state.status === "ready") {
    return state.data;
  }

  if (state.status === "error") {
    return state.previous;
  }

  return undefined;
};

/**
 * Selects the usage window that should be shown in the prompt footer.
 *
 * OpenCode provider IDs are mapped to this plugin's provider IDs, then the most
 * useful window is selected from the current provider state. If the latest fetch
 * failed, the last successful data attached to the error state is used.
 *
 * @param states - Current provider states maintained by the plugin.
 * @param providerID - OpenCode provider identifier for the active session.
 * @returns The best usage window for the active provider, or `null` if none can
 *   be shown.
 */
const selectUsageForProvider = (
  states: readonly ProviderState[],
  providerID: string | undefined,
  providerDisplays: Readonly<
    Partial<Record<ProviderID, ProviderDisplayConfig>>
  > = {}
): { providerID: ProviderID; windows: readonly UsageWindow[] } | null => {
  const usageID = providerID ? pluginProviderForOpenCode(providerID) : null;

  const resolveWindows = (id: ProviderID): readonly UsageWindow[] => {
    const state = states.find((item) => item.id === id);
    const data = windowFromState(state);

    if (!data) {
      return [];
    }

    const displayConfig = providerDisplays[id];
    const requestedWindow: FooterWindow = displayConfig?.footerWindow ?? "auto";
    const footerWindowKind = PROVIDER_REGISTRY[id]?.footerWindowKind;

    if (requestedWindow === "both") {
      return data.windows.slice(0, 2);
    }

    const findForKind = (kind: UsageWindowKind) =>
      (kind === "rolling"
        ? data.windows.find((window) => window.label === "5h")
        : undefined) ?? data.windows.find((window) => window.kind === kind);

    const requestedKind =
      requestedWindow === "auto" ? footerWindowKind : requestedWindow;

    const requested = findForKind(requestedKind);

    if (requested) {
      return [requested];
    }

    if (requestedWindow !== "auto") {
      const footer = findForKind(footerWindowKind);

      if (footer) {
        return [footer];
      }
    }

    return data.windows.slice(0, 1);
  };

  if (!usageID) {
    return null;
  }

  const windows = resolveWindows(usageID);

  return windows.length > 0 ? { providerID: usageID, windows } : null;
};

/**
 * Resolves the plugin provider that supplies usage for the active session.
 *
 * @param states - Latest state for each configured provider.
 * @param providerID - OpenCode provider ID associated with the session.
 * @param providerDisplays - Optional per-provider footer window preferences.
 * @returns Matching plugin provider ID, or `null` if usage is unavailable.
 */
export const usageProviderFor = (
  states: readonly ProviderState[],
  providerID: string | undefined,
  providerDisplays: Readonly<
    Partial<Record<ProviderID, ProviderDisplayConfig>>
  > = {}
): ProviderID | null =>
  selectUsageForProvider(states, providerID, providerDisplays)?.providerID ??
  null;

/**
 * Selects the active provider's preferred usage window for the footer.
 *
 * @param states - Latest state for each configured provider.
 * @param providerID - OpenCode provider ID associated with the session.
 * @param providerDisplays - Optional per-provider footer window preferences.
 * @returns Selected quota window, or `null` when no window can be shown.
 */
export const usageForProvider = (
  states: readonly ProviderState[],
  providerID: string | undefined,
  providerDisplays: Readonly<
    Partial<Record<ProviderID, ProviderDisplayConfig>>
  > = {}
): UsageWindow | null =>
  selectUsageForProvider(states, providerID, providerDisplays)?.windows[0] ??
  null;

/** Selects the active provider's windows to render in the prompt footer. */
export const usageWindowsForProvider = (
  states: readonly ProviderState[],
  providerID: string | undefined,
  providerDisplays: Readonly<
    Partial<Record<ProviderID, ProviderDisplayConfig>>
  > = {}
): readonly UsageWindow[] =>
  selectUsageForProvider(states, providerID, providerDisplays)?.windows ?? [];
