"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import TryOnWidget from "@/components/widget/TryOnWidget";
import type { TryOnMode } from "@/lib/providers/base";

function ProductWidgetInner() {
  const params = useSearchParams();

  // These come from the Shopify snippet via iframe query params
  const garmentUrl = params.get("garment") ?? undefined;
  const accent = params.get("accent") ?? "#10b981";
  const label = params.get("label") ?? "Try It On ✨";
  const mode = (params.get("mode") ?? "full_body") as TryOnMode;
  const provider = params.get("provider") ?? undefined;
  const apiBase = params.get("api") ?? "";
  const shopDomain = params.get("shop") ?? ""; // For analytics
  const apiKey = params.get("key") ?? ""; // API key for auth
  const baseSteps = parseInt(params.get("steps") ?? process.env.DEFAULT_BASE_STEPS ?? "150", 10);

  return (
    <div className="min-h-screen" style={{ background: 'transparent' }}>
      <TryOnWidget
        garmentUrl={garmentUrl}
        apiBase={apiBase}
        shopDomain={shopDomain}
        apiKey={apiKey}
        accent={accent}
        buttonLabel={label}
        defaultMode={mode}
        provider={provider}
        baseSteps={baseSteps}
      />
    </div>
  );
}

export default function ProductWidgetPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-400">Loading widget…</div>}>
      <ProductWidgetInner />
    </Suspense>
  );
}
