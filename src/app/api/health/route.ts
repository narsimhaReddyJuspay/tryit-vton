import { NextResponse } from "next/server";
import { bootProviders, ProviderRegistry } from "@/lib/providers";

export async function GET() {
  bootProviders();
  const providers = ProviderRegistry.available();

  const checks = await Promise.allSettled(
    providers.map(async (name) => {
      const ok = await ProviderRegistry.get(name).healthCheck();
      return { name, ok };
    })
  );

  const results = checks.map((c) =>
    c.status === "fulfilled" ? c.value : { name: "unknown", ok: false }
  );

  return NextResponse.json({ ok: true, providers: results });
}
