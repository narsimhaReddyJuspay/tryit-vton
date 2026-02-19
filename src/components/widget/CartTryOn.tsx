"use client";

import { useState } from "react";
import ImageUploader from "./ImageUploader";
import ResultViewer from "./ResultViewer";
import type { TryOnMode } from "@/lib/providers/base";

interface CartItem {
  title: string;
  imageUrl: string;
  variantId?: string;
}

interface Props {
  /** Cart items passed via query param (JSON encoded) */
  items?: CartItem[];
  apiBase?: string;
  accent?: string;
  defaultMode?: TryOnMode;
  provider?: string;
}

export default function CartTryOn({
  items = [],
  apiBase = "",
  accent = "#9333ea",
  defaultMode = "full_body",
  provider,
}: Props) {
  const [personImage, setPersonImage] = useState<string | null>(null);
  const [selectedItems, setSelectedItems] = useState<Set<number>>(new Set());
  const [mode, setMode] = useState<TryOnMode>(defaultMode);
  const [results, setResults] = useState<Array<{ imageUrl?: string; imageBase64?: string; provider?: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleItem(idx: number) {
    setSelectedItems((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }

  async function handleGenerate() {
    if (!personImage || selectedItems.size === 0) return;
    setLoading(true);
    setError(null);
    setResults([]);

    const garmentImages = [...selectedItems].map((i) => items[i].imageUrl);

    try {
      const res = await fetch(`${apiBase}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personImages: [personImage],
          garmentImages,
          mode,
          provider,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Generation failed");
      setResults(data.results);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-5 font-sans">
      <h2 className="text-lg font-bold text-gray-800">Try On Cart Items</h2>

      {/* Person upload */}
      <div className="space-y-1">
        <label className="text-sm font-medium text-gray-700">Your Photo</label>
        <ImageUploader
          label="Upload or drag your photo"
          onImage={setPersonImage}
          preview={personImage}
          className="h-48"
        />
      </div>

      {/* Cart items grid */}
      {items.length > 0 && (
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">
            Select items to try on
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {items.map((item, idx) => (
              <button
                key={idx}
                onClick={() => toggleItem(idx)}
                className={`rounded-xl border-2 overflow-hidden transition-all ${
                  selectedItems.has(idx)
                    ? "border-brand-500 ring-2 ring-brand-200"
                    : "border-gray-200"
                }`}
              >
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-full h-32 object-cover"
                />
                <p className="text-xs p-1.5 text-gray-600 truncate">
                  {item.title}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mode */}
      <div className="flex gap-2 flex-wrap">
        {(["full_body", "upper_body", "lower_body", "accessory"] as TryOnMode[]).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              mode === m
                ? "text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
            style={mode === m ? { backgroundColor: accent } : undefined}
          >
            {m.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* Generate */}
      <button
        onClick={handleGenerate}
        disabled={!personImage || selectedItems.size === 0 || loading}
        className="w-full py-3 rounded-xl text-white font-semibold text-sm transition-opacity disabled:opacity-40"
        style={{ backgroundColor: accent }}
      >
        {loading ? "Generating…" : `Try On ${selectedItems.size} Item(s) ✨`}
      </button>

      {error && <p className="text-red-500 text-sm text-center">{error}</p>}

      <ResultViewer results={results} loading={loading} />
    </div>
  );
}
