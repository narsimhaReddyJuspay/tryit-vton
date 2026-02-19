import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { shopConfig } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

const upsertSchema = z.object({
  shopDomain: z.string().min(1),
  provider: z.string().optional(),
  defaultMode: z.enum(["full_body", "upper_body", "lower_body", "accessory"]).optional(),
  cartWidgetEnabled: z.boolean().optional(),
  productWidgetEnabled: z.boolean().optional(),
  accentColor: z.string().optional(),
  buttonLabel: z.string().optional(),
  maxUploads: z.number().optional(),
  customCss: z.string().optional(),
  systemPrompt: z.string().optional(),
  extraJson: z.string().optional(),
});

/**
 * GET /api/config?shop=my-store.myshopify.com
 */
export async function GET(req: NextRequest) {
  const shop = req.nextUrl.searchParams.get("shop");
  if (!shop) {
    return NextResponse.json({ error: "?shop= required" }, { status: 400 });
  }

  const rows = await db
    .select()
    .from(shopConfig)
    .where(eq(shopConfig.shopDomain, shop));

  if (rows.length === 0) {
    return NextResponse.json({ shopDomain: shop, provider: "vertex", defaults: true });
  }

  return NextResponse.json(rows[0]);
}

/**
 * POST /api/config — upsert shop configuration
 */
export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = upsertSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { shopDomain, ...fields } = parsed.data;

    const existing = await db
      .select()
      .from(shopConfig)
      .where(eq(shopConfig.shopDomain, shopDomain));

    if (existing.length > 0) {
      await db
        .update(shopConfig)
        .set({ ...fields, updatedAt: new Date() })
        .where(eq(shopConfig.shopDomain, shopDomain));
    } else {
      await db.insert(shopConfig).values({ shopDomain, ...fields });
    }

    const rows = await db
      .select()
      .from(shopConfig)
      .where(eq(shopConfig.shopDomain, shopDomain));

    return NextResponse.json({ ok: true, config: rows[0] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[/api/config]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
