/**
 * Boot all providers and register them.
 * Import this once at app startup (e.g. in a layout or API route init).
 */

export type { ImageProvider, GenerationRequest, GenerationResult, TryOnMode } from "./base";
export { ProviderRegistry } from "./registry";

import { ProviderRegistry } from "./registry";
import { VertexProvider } from "./vertex";

// Auto-register built-in providers if their env vars exist
let _booted = false;

export function bootProviders() {
  if (_booted) return;
  _booted = true;

  if (process.env.VERTEX_PROJECT_ID) {
    ProviderRegistry.register(new VertexProvider());
  }
}
