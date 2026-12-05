// Network Intelligence (Bidcore's internal business-development workspace): the pure rules shared by the gateway and its tests. No database, no network.
// Design: bidcoreai/docs/network-intelligence/PHASE1_DESIGN.md. A program may call /api/software/ni/* only when its SIGNED licence lists the feature
// `network-intel` (stored at activation). The feature `all` never implies it, and a trial never carries it. Everything else answers 404, so a customer's
// installation cannot tell that the feature exists.
export const NETWORK_INTEL = "network-intel";

/** The feature names of a licence payload: only strings, at most 40, each at most 40 characters. Anything else is dropped. */
export function featuresOf(payload: { features?: unknown } | null | undefined): string[] {
  const f = payload?.features;
  if (!Array.isArray(f)) return [];
  return f.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 40).slice(0, 40);
}

/** Who may use the Network Intelligence gateway: a licence-backed activation of an India program that lists `network-intel`. */
export function networkIntelEntitled(caller: { features?: string[] | null; trial: boolean; product: string }): boolean {
  if (caller.trial) return false;
  if (!["bidcore-india", "bidcore-tender-connect"].includes(caller.product)) return false;
  return Array.isArray(caller.features) && caller.features.includes(NETWORK_INTEL);
}

export const NI_LIMITS = { callsPerActivationPerHour: 600 };
