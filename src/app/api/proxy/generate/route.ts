import { NextRequest, NextResponse } from "next/server";
import { imagegen } from "@/lib/imagegen";
import { verifyShopifyProxySignature, type ShopifyProxyParams } from "@/lib/shopify/verify";
import { webhookClient } from "@/lib/webhooks";
import { z } from "zod";
import crypto from "crypto";

/**
 * Shopify App Proxy endpoint for Virtual Try-On.
 * 
 * This endpoint is called via Shopify's App Proxy:
 *   https://mystore.myshopify.com/apps/tryit/api/proxy/generate
 *   → proxies to → https://your-app.com/api/proxy/generate
 * 
 * Shopify adds HMAC signature that we verify to ensure request authenticity.
 * This is UNFORGEABLE - only Shopify can create valid signatures.
 * 
 * Setup in Shopify Partner Dashboard:
 * 1. Go to your app → App setup → App proxy
 * 2. Set:
 *    - Subpath prefix: apps
 *    - Subpath: tryit
 *    - Proxy URL: https://your-domain.com/api/proxy
 */

const SHOPIFY_API_SECRET = process.env.SHOPIFY_API_SECRET ?? "";

// Rate limiting (same as main route)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 10;

function checkRateLimit(shop: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(shop);
  
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(shop, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1 };
  }
  
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, remaining: 0 };
  }
  
  entry.count++;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - entry.count };
}

const bodySchema = z.object({
  personImages: z.array(z.string()).min(1),
  garmentImages: z.array(z.string()).min(1),
  mode: z.enum(["full_body", "upper_body", "lower_body", "accessory"]).optional().default("full_body"),
  baseSteps: z.number().min(1).max(150).optional().default(parseInt(process.env.DEFAULT_BASE_STEPS ?? "150", 10)),
});

export async function POST(req: NextRequest) {
  // CORS headers for proxied requests
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/liquid", // Shopify App Proxy expects this
  };

  // Extract query params for signature verification
  const url = new URL(req.url);
  const queryParams: ShopifyProxyParams = {};
  url.searchParams.forEach((value, key) => {
    queryParams[key] = value;
  });

  // Verify Shopify signature
  if (!SHOPIFY_API_SECRET) {
    console.error("[Proxy] SHOPIFY_API_SECRET not configured");
    return NextResponse.json(
      { error: "Server misconfiguration" },
      { status: 500, headers: corsHeaders }
    );
  }

  const verification = verifyShopifyProxySignature(queryParams, SHOPIFY_API_SECRET);
  
  if (!verification.valid) {
    console.warn("[Proxy] Invalid signature:", verification.error, verification.shop);
    return NextResponse.json(
      { error: "Unauthorized: " + verification.error },
      { status: 403, headers: corsHeaders }
    );
  }

  const shop = verification.shop!;
  console.log("[Proxy] ✓ Verified request from:", shop);

  // Rate limiting per shop
  const rateLimit = checkRateLimit(shop);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: corsHeaders }
    );
  }

  // Webhook context
  const context = {
    ip: req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown",
    userAgent: req.headers.get("user-agent") ?? undefined,
    requestId: crypto.randomUUID(),
  };

  try {
    const json = await req.json();
    const parsed = bodySchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten() },
        { status: 400, headers: corsHeaders }
      );
    }

    const requestId = crypto.randomUUID();
    const provider = process.env.DEFAULT_PROVIDER ?? "vertex";

    // Send: generation.started
    webhookClient.generationStartedAsync(shop, {
      requestId,
      mode: parsed.data.mode,
      provider,
      model: "default",
      personImageCount: parsed.data.personImages.length,
      garmentImageCount: parsed.data.garmentImages.length,
    }, context);

    const startTime = Date.now();
    const results = await imagegen.generate(parsed.data);
    const durationMs = Date.now() - startTime;

    // Send: generation.completed
    webhookClient.generationCompletedAsync(shop, {
      requestId,
      mode: parsed.data.mode,
      provider: results[0]?.provider ?? provider,
      model: "default",
      resultCount: results.length,
      durationMs,
      imageUrls: results.map(r => r.imageUrl).filter((url): url is string => Boolean(url)),
    }, context);

    return NextResponse.json({ ok: true, results, shop }, { headers: corsHeaders });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[Proxy] Error:", err);

    // Send: generation.error
    webhookClient.generationErrorAsync(shop, {
      requestId: context.requestId!,
      mode: "full_body",
      provider: process.env.DEFAULT_PROVIDER ?? "vertex",
      model: "default",
      error: {
        code: "GENERATION_ERROR",
        message,
        stack: err instanceof Error ? err.stack : undefined,
      },
      durationMs: 0,
    }, context);

    return NextResponse.json({ error: message }, { status: 500, headers: corsHeaders });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
