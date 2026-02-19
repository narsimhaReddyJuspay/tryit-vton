import type { ImageProvider } from "./base";

/**
 * Central provider registry.
 *
 *   registry.register(new GeminiApiProvider());
 *   const p = registry.get("gemini_api");
 */
class _ProviderRegistry {
  private providers = new Map<string, ImageProvider>();

  register(provider: ImageProvider): void {
    this.providers.set(provider.name, provider);
  }

  get(name: string): ImageProvider {
    const p = this.providers.get(name);
    if (!p) {
      throw new Error(
        `Provider "${name}" not registered. Available: [${this.available().join(", ")}]`
      );
    }
    return p;
  }

  available(): string[] {
    return [...this.providers.keys()];
  }

  has(name: string): boolean {
    return this.providers.has(name);
  }
}

// Singleton
export const ProviderRegistry = new _ProviderRegistry();
