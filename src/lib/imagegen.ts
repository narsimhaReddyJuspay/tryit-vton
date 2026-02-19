/**
 * imagegen.ts — the single entry point the rest of the app calls.
 *
 * Routing decisions (provider + model) live in  src/lib/orchestration/.
 * This file just wires the orchestration result to the provider registry.
 *
 * Usage:
 *   import { imagegen } from "@/lib/imagegen";
 *
 *   const results = await imagegen.generate({
 *     personImages: [base64],
 *     garmentImages: [base64],
 *     prompt: "casual summer look",
 *     mode: "upper_body",
 *   });
 */

import {
  bootProviders,
  ProviderRegistry,
  type GenerationResult,
  type TryOnMode,
} from "./providers";

import { resolveRoute } from "./orchestration";

// ── Input type ──────────────────────────────────────────────────────

export interface ImageGenInput {
  personImages: string[];
  garmentImages: string[];
  prompt?: string;
  /** Override provider (falls back to orchestration default → "vertex") */
  provider?: string;
  /** Override model (falls back to orchestration default) */
  model?: string;
  mode?: TryOnMode;
  /** Number of sampling steps (1-150, default 10). Higher = better quality, lower = faster */
  baseSteps?: number;
  extra?: Record<string, unknown>;
  /** Shop config overrides (from DB) */
  shopProvider?: string;
  shopModel?: string | null;
}

// ── Entry point ─────────────────────────────────────────────────────

class ImageGen {
  async generate(input: ImageGenInput): Promise<GenerationResult[]> {
    bootProviders();

    // Orchestration decides provider + model
    const route = resolveRoute({
      providerOverride: input.provider,
      modelOverride: input.model,
      shopProvider: input.shopProvider,
      shopModel: input.shopModel,
    });
    const provider = ProviderRegistry.get(route.provider);

    return provider.generate({
      personImages: input.personImages,
      garmentImages: input.garmentImages,
      prompt: input.prompt,
      mode: input.mode ?? "full_body",
      model: route.model,
      baseSteps: input.baseSteps,
      extra: input.extra,
    });
  }

  /** List registered providers. */
  providers(): string[] {
    bootProviders();
    return ProviderRegistry.available();
  }
}

export const imagegen = new ImageGen();
