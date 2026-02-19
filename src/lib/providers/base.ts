/**
 * Abstract base for every image-generation provider.
 *
 * To add a NEW provider:
 *   1. Create a file in  src/lib/providers/  (e.g. my-provider.ts)
 *   2. Implement  ImageProvider
 *   3. Register it in  src/lib/providers/index.ts
 */

// ── Types ───────────────────────────────────────────────────────────

export type TryOnMode =
  | "full_body"
  | "upper_body"
  | "lower_body"
  | "accessory";

export interface GenerationRequest {
  /** Person image(s) — base64 data URIs or public URLs */
  personImages: string[];
  /** Garment image(s) — base64 data URIs or public URLs */
  garmentImages: string[];
  /** Extra text prompt / styling instructions (optional, unused by Virtual Try-On API) */
  prompt?: string;
  /** Which body area the garment maps to */
  mode: TryOnMode;
  /** Model to use — resolved by the orchestrator, not the provider */
  model: string;
  /** Number of sampling steps (1-150, default 10). Higher = better quality, lower = faster */
  baseSteps?: number;
  /** Arbitrary provider-specific overrides */
  extra?: Record<string, unknown>;
}

export interface GenerationResult {
  /** Public URL of the result image (after GCS upload) */
  imageUrl?: string;
  /** Raw base64 if caller wants it */
  imageBase64?: string;
  /** Which provider produced this */
  provider: string;
  /** Any extra metadata from the provider */
  metadata?: Record<string, unknown>;
}

// ── Interface ───────────────────────────────────────────────────────

export interface ImageProvider {
  /** Unique slug for this provider (e.g. "gemini_api", "vertex") */
  readonly name: string;

  /** Run virtual try-on and return result image(s). */
  generate(request: GenerationRequest): Promise<GenerationResult[]>;

  /** Quick reachability / config check. */
  healthCheck(): Promise<boolean>;
}
