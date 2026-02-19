"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import CartTryOn from "@/components/widget/CartTryOn";
import type { TryOnMode } from "@/lib/providers/base";

function CartWidgetInner() {
  const params = useSearchParams();

  const accent = params.get("accent") ?? "#9333ea";
  const mode = (params.get("mode") ?? "full_body") as TryOnMode;
  const provider = params.get("provider") ?? undefined;
  const apiBase = params.get("api") ?? "";

  // Cart items are passed as JSON-encoded query param
  const items = useMemo(() => {
    try {
      const raw = params.get("items");
      if (!raw) return [];
      return JSON.parse(decodeURIComponent(raw));
    } catch {
      return [];
    }
  }, [params]);

  return (
    <div className="min-h-screen bg-white">
      <CartTryOn
        items={items}
        apiBase={apiBase}
        accent={accent}
        defaultMode={mode}
        provider={provider}
      />
    </div>
  );
}

export default function CartWidgetPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-400">Loading widget…</div>}>
      <CartWidgetInner />
    </Suspense>
  );
}
