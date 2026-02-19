/**
 * Nautilus Client for TryIt VTON
 *
 * Handles communication with Nautilus for:
 * - App installation verification (with API key + domain validation)
 * - Webhook delivery
 */

interface NautilusConfig {
  baseUrl: string;
  apiKey: string;
  webhookSecret: string;
  timeout?: number;
}

interface VerifyResponse {
  installed: boolean;
  shopId?: string;
  plan?: string;
  error?: string;
}

class NautilusClient {
  private config: NautilusConfig | null = null;
  private enabled: boolean = false;
  private verificationCache = new Map<string, { installed: boolean; shopId?: string; expiry: number }>();
  private readonly CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

  constructor() {
    this.initialize();
  }

  private initialize() {
    const enableAuth = process.env.ENABLE_NAUTILUS_AUTH === "true";

    if (!enableAuth) {
      console.log("[Nautilus] Auth disabled (ENABLE_NAUTILUS_AUTH != 'true')");
      return;
    }

    const baseUrl = process.env.NAUTILUS_URL;
    const apiKey = process.env.NAUTILUS_TOKEN;
    const webhookSecret = process.env.NAUTILUS_WEBHOOK_SECRET;

    if (baseUrl && apiKey && webhookSecret) {
      this.config = { baseUrl, apiKey, webhookSecret, timeout: 5000 };
      this.enabled = true;
      console.log("[Nautilus] Client initialized with URL:", baseUrl);
    } else {
      console.log("[Nautilus] Auth enabled but missing env vars - set NAUTILUS_URL, NAUTILUS_TOKEN, and NAUTILUS_WEBHOOK_SECRET");
    }
  }

  /**
   * Verify if TryIt VTON app is installed for a shop domain
   * Validates both API key and shop domain with Nautilus
   */
  async verifyInstallation(shopDomain: string, requestApiKey?: string): Promise<{ installed: boolean; shopId?: string }> {
    if (!this.enabled || !this.config) {
      // In development without Nautilus, allow all requests
      const isDev = process.env.NODE_ENV === "development";
      if (isDev) {
        console.log("[Nautilus] Dev mode - allowing request for:", shopDomain);
        return { installed: true, shopId: "dev-shop" };
      }
      return { installed: false };
    }

    // Use request API key if provided, otherwise use configured key
    const apiKey = requestApiKey ?? this.config.apiKey;

    // Check cache (keyed by domain + api key hash)
    const cacheKey = `${shopDomain}:${apiKey.slice(-8)}`;
    const cached = this.verificationCache.get(cacheKey);
    if (cached && Date.now() < cached.expiry) {
      return { installed: cached.installed, shopId: cached.shopId };
    }

    try {
      const response = await fetch(`${this.config.baseUrl}/api/tryit-vton/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopDomain, apiKey }),
        signal: AbortSignal.timeout(this.config.timeout ?? 5000),
      });

      if (!response.ok) {
        console.warn("[Nautilus] Verify failed:", response.status);
        return { installed: false };
      }

      const data = (await response.json()) as VerifyResponse;

      // Cache result
      this.verificationCache.set(cacheKey, {
        installed: data.installed,
        shopId: data.shopId,
        expiry: Date.now() + this.CACHE_TTL_MS,
      });

      return { installed: data.installed, shopId: data.shopId };
    } catch (error) {
      console.error("[Nautilus] Verify error:", error);
      return { installed: false };
    }
  }

  /**
   * Extract shop domain from request headers (origin/referer)
   */
  extractShopDomain(origin: string | null, referer: string | null): string {
    let hostname: string | null = null;

    if (origin) {
      try {
        hostname = new URL(origin).hostname.toLowerCase();
      } catch {
        // Invalid origin
      }
    }

    if (!hostname && referer) {
      try {
        hostname = new URL(referer).hostname.toLowerCase();
      } catch {
        // Invalid referer
      }
    }

    return hostname ?? "unknown";
  }

  /**
   * Check if domain is allowed (development domains)
   */
  isDevelopmentDomain(domain: string): boolean {
    const isDev = process.env.NODE_ENV === "development";
    if (!isDev) return false;

    return (
      domain.includes("localhost") ||
      domain.includes("127.0.0.1") ||
      domain.includes("ngrok") ||
      domain.includes("tryit-vton") ||
      domain.includes("run.app")
    );
  }

  /**
   * Clear verification cache for a domain
   */
  clearCache(shopDomain?: string): void {
    if (shopDomain) {
      // Remove all entries for this shop domain
      for (const key of this.verificationCache.keys()) {
        if (key.startsWith(shopDomain)) {
          this.verificationCache.delete(key);
        }
      }
    } else {
      this.verificationCache.clear();
    }
  }
}

// Singleton instance
export const nautilusClient = new NautilusClient();
