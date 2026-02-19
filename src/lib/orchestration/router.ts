/**
 * Orchestration — resolves which provider + model to use for a request.
 *
 * This is the ONLY place that makes routing decisions.
 * Providers are dumb executors — they run whatever combo the orchestrator tells them.
 *
 * Resolution priority:
 *   1. Request override (passed by caller)
 *   2. Env vars (DEFAULT_PROVIDER, DEFAULT_MODEL)
 *   3. Hardcoded fallbacks
 */

// ── Hardcoded fallbacks (lowest priority) ────────────────────────────

export const FALLBACK_PROVIDER = "vertex";
export const FALLBACK_MODEL = "virtual-try-on-001";

// ── Resolver ────────────────────────────────────────────────────────

export interface ResolvedRoute {
  provider: string;
  model: string;
}

export interface RouteOptions {
  /** Override from the API request */
  providerOverride?: string;
  modelOverride?: string;
}

/**
 * Resolve the final (provider, model) to use.
 *
 * Priority (highest to lowest):
 *   1. providerOverride / modelOverride (from request)
 *   2. env vars: DEFAULT_PROVIDER, DEFAULT_MODEL
 *   3. FALLBACK_PROVIDER, FALLBACK_MODEL
 */
export function resolveRoute(options: RouteOptions = {}): ResolvedRoute {
  const provider =
    options.providerOverride ??
    process.env.DEFAULT_PROVIDER ??
    FALLBACK_PROVIDER;

  const model =
    options.modelOverride ??
    process.env.DEFAULT_MODEL ??
    FALLBACK_MODEL;

  return { provider, model };
}
