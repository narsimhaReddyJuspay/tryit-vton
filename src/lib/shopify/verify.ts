import crypto from "crypto";

/**
 * Shopify App Proxy HMAC Verification
 * 
 * When requests come through Shopify's App Proxy, Shopify adds these query params:
 * - shop: The shop's myshopify.com domain
 * - path_prefix: The proxy path prefix
 * - timestamp: Unix timestamp
 * - signature: HMAC signature of all params
 * 
 * This signature is created using your SHOPIFY_API_SECRET and cannot be forged.
 * 
 * @see https://shopify.dev/docs/apps/online-store/app-proxies
 */

export interface ShopifyProxyParams {
  shop?: string;
  path_prefix?: string;
  timestamp?: string;
  signature?: string;
  [key: string]: string | undefined;
}

/**
 * Verify that a request came through Shopify's App Proxy.
 * Returns the shop domain if valid, null if invalid.
 */
export function verifyShopifyProxySignature(
  queryParams: ShopifyProxyParams,
  apiSecret: string
): { valid: boolean; shop?: string; error?: string } {
  const { signature, ...params } = queryParams;

  if (!signature) {
    return { valid: false, error: "Missing signature parameter" };
  }

  if (!params.shop) {
    return { valid: false, error: "Missing shop parameter" };
  }

  if (!params.timestamp) {
    return { valid: false, error: "Missing timestamp parameter" };
  }

  // Check timestamp is not too old (5 minute window)
  const timestamp = parseInt(params.timestamp, 10);
  const now = Math.floor(Date.now() / 1000);
  const MAX_AGE_SECONDS = 300; // 5 minutes

  if (isNaN(timestamp) || Math.abs(now - timestamp) > MAX_AGE_SECONDS) {
    return { valid: false, error: "Request timestamp expired", shop: params.shop };
  }

  // Build the message to sign
  // Sort params alphabetically and join as key=value pairs
  const sortedParams = Object.keys(params)
    .filter((key) => params[key] !== undefined)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("");

  // Calculate HMAC-SHA256
  const calculatedSignature = crypto
    .createHmac("sha256", apiSecret)
    .update(sortedParams)
    .digest("hex");

  // Constant-time comparison to prevent timing attacks
  const isValid = crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(calculatedSignature)
  );

  if (!isValid) {
    return { valid: false, error: "Invalid signature", shop: params.shop };
  }

  return { valid: true, shop: params.shop };
}

/**
 * Verify Shopify webhook HMAC signature.
 * Webhooks use a different signing method (X-Shopify-Hmac-SHA256 header).
 */
export function verifyShopifyWebhook(
  body: string,
  hmacHeader: string,
  apiSecret: string
): boolean {
  const calculatedHmac = crypto
    .createHmac("sha256", apiSecret)
    .update(body, "utf8")
    .digest("base64");

  return crypto.timingSafeEqual(
    Buffer.from(hmacHeader),
    Buffer.from(calculatedHmac)
  );
}
