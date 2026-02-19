import { NextRequest, NextResponse } from "next/server";
import { imagegen } from "@/lib/imagegen";
import { webhookClient } from "@/lib/webhooks";
import { nautilusClient } from "@/lib/nautilus";
import { z } from "zod";
import crypto from "crypto";

/**
 * Simple in-memory rate limiter.
 * In production, use Redis or a proper rate limiting service.
 */
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 10; // 10 requests per minute per IP

function getRateLimitKey(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : "unknown";
  return ip;
}

function checkRateLimit(key: string): { allowed: boolean; remaining: number; resetIn: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1, resetIn: RATE_LIMIT_WINDOW_MS };
  }

  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, remaining: 0, resetIn: entry.resetAt - now };
  }

  entry.count++;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - entry.count, resetIn: entry.resetAt - now };
}

// Clean up old entries periodically
setInterval(() => {
  const now = Date.now();
  const expiredKeys: string[] = [];
  for (const [key, entry] of rateLimitMap.entries()) {
    if (now > entry.resetAt) {
      expiredKeys.push(key);
    }
  }
  for (const key of expiredKeys) {
    rateLimitMap.delete(key);
  }
}, 60000);

/**
 * Build CORS headers for the response.
 */
function getCorsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get("origin") ?? "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Api-Key",
    "Access-Control-Allow-Credentials": "true",
  };
}

const bodySchema = z.object({
  personImages: z.array(z.string()).min(1, "At least one person image required"),
  garmentImages: z.array(z.string()).min(1, "At least one garment image required"),
  prompt: z.string().optional(),
  provider: z.string().optional(),
  model: z.string().optional(),
  mode: z
    .enum(["full_body", "upper_body", "lower_body", "accessory"])
    .optional()
    .default("full_body"),
  baseSteps: z.number().min(1).max(150).optional().default(parseInt(process.env.DEFAULT_BASE_STEPS ?? "150", 10)),
  shopDomain: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const corsHeaders = getCorsHeaders(req);

  // Rate limiting
  const rateLimitKey = getRateLimitKey(req);
  const rateLimit = checkRateLimit(rateLimitKey);

  if (!rateLimit.allowed) {
    console.warn("[RateLimit] Rejected request from:", rateLimitKey);
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: {
          ...corsHeaders,
          "Retry-After": String(Math.ceil(rateLimit.resetIn / 1000)),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  // ── API Key auth (always enforced when TRYIT_API_KEY is set) ──
  const apiKey = req.headers.get("x-api-key") ?? undefined;
  const serverApiKey = process.env.TRYIT_API_KEY;

  if (serverApiKey) {
    if (!apiKey || apiKey !== serverApiKey) {
      console.warn("[Auth] Invalid or missing API key from IP:", rateLimitKey);
      return NextResponse.json(
        { error: "Unauthorized: Invalid API key" },
        { status: 401, headers: corsHeaders }
      );
    }
  }

  // Extract shop domain from origin/referer
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const shopDomain = nautilusClient.extractShopDomain(origin, referer);

  // Nautilus auth check (only when ENABLE_NAUTILUS_AUTH=true)
  let verifiedShopId: string | undefined;
  const nautilusAuthEnabled = process.env.ENABLE_NAUTILUS_AUTH === "true";

  if (nautilusAuthEnabled) {
    // Check if this is a development domain
    const isDevDomain = nautilusClient.isDevelopmentDomain(shopDomain);

    if (!isDevDomain) {
      const verification = await nautilusClient.verifyInstallation(shopDomain, apiKey);

      if (!verification.installed) {
        console.warn("[Auth] Nautilus verification failed for:", shopDomain);
        return NextResponse.json(
          { error: "Unauthorized: App not installed or invalid credentials" },
          { status: 401, headers: corsHeaders }
        );
      }

      verifiedShopId = verification.shopId;
      console.log("[Auth] Nautilus verified:", shopDomain, "| Shop ID:", verifiedShopId, "| IP:", rateLimitKey);
    } else {
      console.log("[Auth] Dev domain - skipping Nautilus verification for:", shopDomain, "| IP:", rateLimitKey);
    }
  } else {
    console.log("[Auth] Nautilus auth disabled - skipping shop verification for:", shopDomain, "| IP:", rateLimitKey);
  }

  // Webhook context
  const context = {
    ip: rateLimitKey,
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
    const provider = parsed.data.provider ?? process.env.DEFAULT_PROVIDER ?? "vertex";

    // Send: generation.started
    webhookClient.generationStartedAsync(shopDomain, {
      requestId,
      mode: parsed.data.mode,
      provider,
      model: parsed.data.model ?? "default",
      personImageCount: parsed.data.personImages.length,
      garmentImageCount: parsed.data.garmentImages.length,
      prompt: parsed.data.prompt,
    }, context);

    const startTime = Date.now();
    const results = await imagegen.generate(parsed.data);
    const durationMs = Date.now() - startTime;

    // Send: generation.completed
    webhookClient.generationCompletedAsync(shopDomain, {
      requestId,
      mode: parsed.data.mode,
      provider: results[0]?.provider ?? provider,
      model: parsed.data.model ?? "default",
      resultCount: results.length,
      durationMs,
      imageUrls: results.map(r => r.imageUrl).filter((url): url is string => Boolean(url)),
    }, context);

    return NextResponse.json(
      { ok: true, results },
      {
        headers: {
          ...corsHeaders,
          "X-RateLimit-Remaining": String(rateLimit.remaining),
        },
      }
    );
  } catch (err: unknown) {
    console.error("[/api/generate] Full error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    const stack = err instanceof Error ? err.stack : undefined;
    console.error("[/api/generate]", message);
    if (stack) console.error("[/api/generate] Stack:", stack);

    // Send: generation.error
    webhookClient.generationErrorAsync(shopDomain, {
      requestId: context.requestId!,
      mode: "full_body",
      provider: process.env.DEFAULT_PROVIDER ?? "vertex",
      model: "default",
      error: {
        code: "GENERATION_ERROR",
        message,
        stack,
      },
      durationMs: 0,
    }, context);

    return NextResponse.json({ error: message }, { status: 500, headers: corsHeaders });
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(req) });
}
