/**
 * Webhook Types for TryIt VTON → Nautilus integration
 */

// Re-export TryOnMode from providers
export type TryOnMode = "full_body" | "upper_body" | "lower_body" | "accessory";

// Webhook topics
export type WebhookTopic =
  | "generation.started"
  | "generation.completed"
  | "generation.error"
  | "upload.completed"
  | "upload.error"
  | "config.updated";

// Context passed with every webhook
export interface WebhookContext {
  ip?: string;
  userAgent?: string;
  requestId?: string;
}

// Base payload structure
export interface TryItWebhookPayload {
  id: string; // UUID for idempotency
  timestamp: string; // ISO 8601
  version: "1.0";
  source: "tryit-vton";
  topic: WebhookTopic;
  shopDomain: string;
  data: WebhookData;
  context: WebhookContext;
}

// Generation started data
export interface GenerationStartedData {
  requestId: string;
  mode: TryOnMode;
  provider: string;
  model: string;
  personImageCount: number;
  garmentImageCount: number;
  prompt?: string;
}

// Generation completed data
export interface GenerationCompletedData {
  requestId: string;
  mode: TryOnMode;
  provider: string;
  model: string;
  resultCount: number;
  durationMs: number;
  imageUrls?: string[];
}

// Generation error data
export interface GenerationErrorData {
  requestId: string;
  mode: TryOnMode;
  provider: string;
  model: string;
  error: {
    code: string;
    message: string;
    stack?: string;
  };
  durationMs: number;
}

// Upload completed data
export interface UploadCompletedData {
  uploadId: string;
  fileName: string;
  fileSizeBytes: number;
  fileType: string;
  gcsUrl: string;
  durationMs: number;
}

// Upload error data
export interface UploadErrorData {
  uploadId: string;
  fileName?: string;
  error: {
    code: string;
    message: string;
  };
}

// Config updated data (optional)
export interface ConfigUpdatedData {
  previousProvider?: string;
  newProvider?: string;
  previousModel?: string;
  newModel?: string;
  changedFields: string[];
}

// Union of all webhook data types
export type WebhookData =
  | GenerationStartedData
  | GenerationCompletedData
  | GenerationErrorData
  | UploadCompletedData
  | UploadErrorData
  | ConfigUpdatedData;
