/**
 * Webhook Client for TryIt VTON → Nautilus integration
 *
 * Sends webhooks to Nautilus for dashboard analytics.
 * Fire-and-forget: webhook failures do not block the main request.
 */

import crypto from "crypto";
import type {
  WebhookTopic,
  WebhookContext,
  TryItWebhookPayload,
  GenerationStartedData,
  GenerationCompletedData,
  GenerationErrorData,
  UploadCompletedData,
  UploadErrorData,
} from "./types";

interface WebhookConfig {
  url: string;
  secret: string;
  timeout?: number;
}

class WebhookClient {
  private config: WebhookConfig | null = null;
  private enabled: boolean = false;

  constructor() {
    this.initialize();
  }

  private initialize() {
    const enableWebhooks = process.env.ENABLE_NAUTILUS_WEBHOOKS === "true";

    if (!enableWebhooks) {
      console.log("[Webhooks] Disabled (ENABLE_NAUTILUS_WEBHOOKS != 'true')");
      return;
    }

    const url = process.env.NAUTILUS_WEBHOOK_URL;
    const secret = process.env.NAUTILUS_WEBHOOK_SECRET;

    if (url && secret) {
      this.config = { url, secret, timeout: 5000 };
      this.enabled = true;
      console.log("[Webhooks] Initialized with URL:", url);
    } else {
      console.log("[Webhooks] Webhooks enabled but missing env vars");
      console.log(
        "[Webhooks] Set NAUTILUS_WEBHOOK_URL and NAUTILUS_WEBHOOK_SECRET"
      );
    }
  }

  /**
   * Generate HMAC-SHA256 signature for webhook payload
   */
  private generateSignature(payload: object): string {
    if (!this.config) {
      throw new Error("Webhook client not configured");
    }
    return crypto
      .createHmac("sha256", Buffer.from(this.config.secret, "utf8"))
      .update(Buffer.from(JSON.stringify(payload), "utf8"))
      .digest("base64");
  }

  /**
   * Send a webhook to Nautilus
   * Returns success/failure but does not throw (fire-and-forget)
   */
  async send(
    topic: WebhookTopic,
    shopDomain: string,
    data: Record<string, unknown>,
    context: WebhookContext
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.enabled || !this.config) {
      // Silently skip if not configured
      return { success: true };
    }

    const payload: TryItWebhookPayload = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      version: "1.0",
      source: "tryit-vton",
      topic,
      shopDomain,
      data,
      context,
    };

    const signature = this.generateSignature(payload);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(
        () => controller.abort(),
        this.config.timeout
      );

      const response = await fetch(this.config.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-TryIt-Signature": signature,
          "X-TryIt-Timestamp": payload.timestamp,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        console.warn(
          "[Webhooks] Failed to send:",
          topic,
          "Status:",
          response.status
        );
        return { success: false, error: `HTTP ${response.status}` };
      }

      console.log("[Webhooks] Sent successfully:", topic, "| ID:", payload.id);
      return { success: true };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown error";
      console.error("[Webhooks] Error sending:", topic, "|", message);
      return { success: false, error: message };
    }
  }

  /**
   * Send webhook without waiting for response (truly fire-and-forget)
   */
  sendAsync(
    topic: WebhookTopic,
    shopDomain: string,
    data: Record<string, unknown>,
    context: WebhookContext
  ): void {
    // Don't await - let it run in background
    this.send(topic, shopDomain, data, context).catch((err) => {
      console.error("[Webhooks] Background send failed:", err);
    });
  }

  // =========================================================================
  // Convenience methods for specific event types
  // =========================================================================

  async generationStarted(
    shopDomain: string,
    data: GenerationStartedData,
    context: WebhookContext
  ): Promise<{ success: boolean; error?: string }> {
    return this.send("generation.started", shopDomain, data, context);
  }

  async generationCompleted(
    shopDomain: string,
    data: GenerationCompletedData,
    context: WebhookContext
  ): Promise<{ success: boolean; error?: string }> {
    return this.send("generation.completed", shopDomain, data, context);
  }

  async generationError(
    shopDomain: string,
    data: GenerationErrorData,
    context: WebhookContext
  ): Promise<{ success: boolean; error?: string }> {
    return this.send("generation.error", shopDomain, data, context);
  }

  async uploadCompleted(
    shopDomain: string,
    data: UploadCompletedData,
    context: WebhookContext
  ): Promise<{ success: boolean; error?: string }> {
    return this.send("upload.completed", shopDomain, data, context);
  }

  async uploadError(
    shopDomain: string,
    data: UploadErrorData,
    context: WebhookContext
  ): Promise<{ success: boolean; error?: string }> {
    return this.send("upload.error", shopDomain, data, context);
  }

  // Async versions (truly fire-and-forget)
  generationStartedAsync(
    shopDomain: string,
    data: GenerationStartedData,
    context: WebhookContext
  ): void {
    this.sendAsync("generation.started", shopDomain, data, context);
  }

  generationCompletedAsync(
    shopDomain: string,
    data: GenerationCompletedData,
    context: WebhookContext
  ): void {
    this.sendAsync("generation.completed", shopDomain, data, context);
  }

  generationErrorAsync(
    shopDomain: string,
    data: GenerationErrorData,
    context: WebhookContext
  ): void {
    this.sendAsync("generation.error", shopDomain, data, context);
  }

  uploadCompletedAsync(
    shopDomain: string,
    data: UploadCompletedData,
    context: WebhookContext
  ): void {
    this.sendAsync("upload.completed", shopDomain, data, context);
  }

  uploadErrorAsync(
    shopDomain: string,
    data: UploadErrorData,
    context: WebhookContext
  ): void {
    this.sendAsync("upload.error", shopDomain, data, context);
  }
}

// Singleton instance
export const webhookClient = new WebhookClient();
