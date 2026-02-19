/**
 * Orchestration — resolves which provider + model to use for a request.
 *
 * This is the ONLY place that makes routing decisions.
 * Providers are dumb executors — they run whatever combo the orchestrator tells them.
 *
 * Resolution priority:
 *   1. Request override (passed by caller)
 *   2. Shop config (from DB, passed by caller)
 *   3. Env vars (DEFAULT_PROVIDER, DEFAULT_MODEL)
 *   4. Hardcoded fallbacks
 */

// ── Hardcoded fallbacks (lowest priority) ────────────────────────────

export const FALLBACK_PROVIDER = "vertex";
export const FALLBACK_MODEL = "gemini-2.5-flash-image";

// ── Resolver ────────────────────────────────────────────────────────

export interface ResolvedRoute {
  provider: string;
  model: string;
}

export interface RouteOptions {
  /** Override from the API request */
  providerOverride?: string;
  modelOverride?: string;
  /** From shop config in DB */
  shopProvider?: string;
  shopModel?: string | null;
}

/**
 * Resolve the final (provider, model) to use.
 *
 * Priority (highest to lowest):
 *   1. providerOverride / modelOverride (from request)
 *   2. shopProvider / shopModel (from DB)
 *   3. env vars: DEFAULT_PROVIDER, DEFAULT_MODEL
 *   4. FALLBACK_PROVIDER, FALLBACK_MODEL
 */
export function resolveRoute(options: RouteOptions = {}): ResolvedRoute {
  const provider =
    options.providerOverride ??
    options.shopProvider ??
    process.env.DEFAULT_PROVIDER ??
    FALLBACK_PROVIDER;

  const model =
    options.modelOverride ??
    options.shopModel ??
    process.env.DEFAULT_MODEL ??
    FALLBACK_MODEL;

  return { provider, model };
}
