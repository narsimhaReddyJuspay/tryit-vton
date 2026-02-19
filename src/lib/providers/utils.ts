/**
 * Provider-specific helpers.
 *
 * Generic image / download utilities have been moved to `@/lib/utils`.
 * This file re-exports what the providers need and keeps only the
 * provider-specific helpers (e.g. modeToPromptHint).
 */

// Re-export common helpers so existing provider imports keep working.
export { parseDataUri as parseImageInput } from "../utils/image";
export { normalizeImageInput } from "../utils/download";

/**
 * Convert a TryOnMode into a human-readable prompt hint for the AI model.
 */
export function modeToPromptHint(mode: string): string {
  const map: Record<string, string> = {
    full_body: "Full body outfit replacement",
    upper_body: "Upper body / top garment only",
    lower_body: "Lower body / bottom garment only",
    accessory: "Accessory try-on (hat, glasses, bag, etc.)",
  };
  return map[mode] ?? "";
}
