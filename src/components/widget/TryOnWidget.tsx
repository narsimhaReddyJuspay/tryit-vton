"use client";

import { useState, useEffect } from "react";
import ImageUploader from "./ImageUploader";
import type { TryOnMode } from "@/lib/providers/base";

interface Props {
  /** The garment image URL (from the Shopify product page) */
  garmentUrl?: string;
  /** API base URL */
  apiBase?: string;
  /** Shop domain for analytics (optional) */
  shopDomain?: string;
  /** API key for authentication */
  apiKey?: string;
  /** Accent colour - default is emerald green */
  accent?: string;
  /** Button label */
  buttonLabel?: string;
  /** Default mode */
  defaultMode?: TryOnMode;
  /** Provider override */
  provider?: string;
  /** Base steps for quality (1-150, higher = better quality) */
  baseSteps?: number;
}

export default function TryOnWidget({
  garmentUrl,
  apiBase = "",
  shopDomain = "",
  apiKey = "",
  accent = "#10b981", // Emerald green
  buttonLabel = "Try It On ✨",
  defaultMode = "full_body",
  provider,
  baseSteps = 150,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [showText, setShowText] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [personImage, setPersonImage] = useState<string | null>(null);
  const [garmentImages, setGarmentImages] = useState<string[]>(
    garmentUrl ? [garmentUrl] : []
  );
  const [mode, setMode] = useState<TryOnMode>(defaultMode);
  const [results, setResults] = useState<Array<{ imageUrl?: string; imageBase64?: string; provider?: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

  const canGenerate = personImage && garmentImages.length > 0;

  // Show sliding text after a delay
  useEffect(() => {
    const timer = setTimeout(() => setShowText(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  // Notify parent iframe to expand/collapse
  useEffect(() => {
    if (typeof window !== 'undefined' && window.parent !== window) {
      window.parent.postMessage(isOpen ? 'tryit-expand' : 'tryit-collapse', '*');
    }
  }, [isOpen]);

  // Hide text when modal opens
  useEffect(() => {
    if (isOpen) setShowText(false);
  }, [isOpen]);

  const addGarmentImage = (base64: string) => {
    setGarmentImages((prev) => [...prev, base64]);
  };

  const removeGarmentImage = (index: number) => {
    setGarmentImages((prev) => prev.filter((_, i) => i !== index));
  };

  async function handleGenerate() {
    if (!personImage || garmentImages.length === 0) return;
    setLoading(true);
    setError(null);
    setResults([]);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (apiKey) {
        headers["X-Api-Key"] = apiKey;
      }
      
      const res = await fetch(`${apiBase}/api/generate`, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({
          personImages: [personImage],
          garmentImages: garmentImages,
          mode,
          provider,
          baseSteps,
          shopDomain,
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

  // Download image helper
  const downloadImage = (src: string, filename: string) => {
    const link = document.createElement('a');
    link.href = src;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <>
      {/* Floating Action Button */}
      {!isOpen && (
        <div 
          className="fixed z-[9999] flex items-center gap-2"
          style={{ bottom: '15px', left: '15px' }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Main Button with integrated text */}
          <button
            onClick={() => setIsOpen(true)}
            className="relative flex items-center gap-3 shadow-xl transition-all duration-300 hover:scale-105 active:scale-95"
            style={{ 
              backgroundColor: accent,
              boxShadow: `0 8px 32px ${accent}40`,
              padding: showText || isHovered ? '14px 22px 14px 16px' : '16px',
              borderRadius: showText || isHovered ? '9999px' : '50%',
              width: showText || isHovered ? 'auto' : '60px',
              height: showText || isHovered ? 'auto' : '60px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: showText || isHovered ? 'flex-start' : 'center',
            }}
          >
            {/* Pulse ring - contained within button */}
            <span 
              className="absolute inset-0 pulse-ring"
              style={{ 
                backgroundColor: accent,
                borderRadius: showText || isHovered ? '9999px' : '50%',
                pointerEvents: 'none',
              }}
            />
            
            {/* Simple Icon */}
            <div className="relative z-10 text-3xl">
              ✨
            </div>
            
            {/* Sliding Text */}
            {(showText || isHovered) && (
              <span className="slide-text text-white font-semibold text-sm pr-1">
                Try this outfit!
              </span>
            )}
          </button>
        </div>
      )}

      {/* Fullscreen Image Viewer */}
      {fullscreenImage && (
        <div 
          className="fullscreen-overlay"
          onClick={() => setFullscreenImage(null)}
        >
          <div className="relative max-w-[95vw] max-h-[95vh]" onClick={(e) => e.stopPropagation()}>
            <img 
              src={fullscreenImage} 
              alt="Full size result" 
              className="max-w-full max-h-[90vh] object-contain rounded-lg"
            />
            {/* Close button */}
            <button
              onClick={() => setFullscreenImage(null)}
              className="absolute top-4 right-4 w-12 h-12 rounded-full bg-white/90 shadow-lg flex items-center justify-center text-gray-700 hover:bg-white transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            {/* Download button */}
            <button
              onClick={() => downloadImage(fullscreenImage, 'tryit-result.jpg')}
              className="absolute bottom-4 right-4 flex items-center gap-2 px-5 py-3 rounded-full bg-white/90 shadow-lg text-gray-700 hover:bg-white transition-colors font-medium"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Download
            </button>
          </div>
        </div>
      )}

      {/* Modal Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={(e) => e.target === e.currentTarget && setIsOpen(false)}
        >
          {/* Modal Content */}
          <div 
            className="slide-up bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-hidden flex flex-col"
            style={{ boxShadow: `0 25px 60px -12px ${accent}30` }}
          >
            {/* Header */}
            <div 
              className="px-5 py-4 flex items-center justify-between text-white"
              style={{ background: `linear-gradient(135deg, ${accent} 0%, ${accent}dd 100%)` }}
            >
              <div className="flex items-center gap-3">
                {/* Simple icon */}
                <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-lg">
                  ✨
                </div>
                <div>
                  <h2 className="font-bold text-lg">Virtual Try-On</h2>
                  <p className="text-white/80 text-xs">See how it looks on you!</p>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Upload Section - Compact */}
              <div className="grid grid-cols-2 gap-3">
                {/* Your Photo */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide flex items-center gap-1">
                    <span>📷</span> Your Photo
                  </label>
                  <div className="relative h-36">
                    <ImageUploader
                      label="Upload"
                      onImage={setPersonImage}
                      preview={personImage}
                      className="h-full w-full !rounded-xl"
                    />
                    {personImage && (
                      <>
                        {/* Remove button */}
                        <button
                          onClick={(e) => { e.stopPropagation(); setPersonImage(null); }}
                          className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full text-xs flex items-center justify-center shadow-md hover:bg-red-600 transition-colors z-10"
                        >
                          ×
                        </button>
                        {/* Enlarge button */}
                        <button
                          onClick={(e) => { e.stopPropagation(); setFullscreenImage(personImage); }}
                          className="absolute bottom-1.5 left-1.5 w-6 h-6 rounded-full bg-black/50 flex items-center justify-center text-white hover:bg-black/70 transition-colors"
                          title="View full size"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                          </svg>
                        </button>
                        {/* Check mark */}
                        <div 
                          className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-md"
                          style={{ backgroundColor: accent }}
                        >
                          ✓
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Garment */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide flex items-center gap-1">
                    <span>👗</span> Garment
                  </label>
                  {garmentImages.length > 0 ? (
                    <div className="relative h-36">
                      <img
                        src={garmentImages[0]}
                        alt="Garment"
                        className="w-full h-full object-cover rounded-xl border-2 border-gray-200"
                      />
                      {/* Check mark */}
                      <div 
                        className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-md"
                        style={{ backgroundColor: accent }}
                      >
                        ✓
                      </div>
                    </div>
                  ) : (
                    <div className="h-36">
                      <ImageUploader
                        label="Upload"
                        onImage={addGarmentImage}
                        preview={null}
                        className="h-full w-full !rounded-xl"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Mode Pills */}
              <div className="flex gap-2 flex-wrap">
                {(["full_body", "upper_body", "lower_body"] as TryOnMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                      mode === m
                        ? "text-white shadow-md"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                    style={mode === m ? { backgroundColor: accent } : undefined}
                  >
                    {m === "full_body" ? "👔 Full Body" : m === "upper_body" ? "👕 Top" : "👖 Bottom"}
                  </button>
                ))}
              </div>

              {/* Generate Button */}
              <button
                onClick={handleGenerate}
                disabled={!canGenerate || loading}
                className="w-full py-3.5 rounded-xl text-white font-bold text-sm transition-all disabled:opacity-40 hover:opacity-90 active:scale-[0.98] shadow-lg"
                style={{ 
                  backgroundColor: accent,
                  boxShadow: `0 4px 14px ${accent}40`
                }}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                    </svg>
                    Creating your look...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    ✨ {buttonLabel}
                  </span>
                )}
              </button>

              {error && (
                <div className="text-red-600 text-sm text-center bg-red-50 rounded-xl p-3 border border-red-200">
                  <span className="font-medium">Oops!</span> {error}
                </div>
              )}

              {/* Results Section - Enhanced */}
              {loading && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: `${accent}20` }}>
                      <span className="text-lg">✨</span>
                    </div>
                    <p className="text-sm font-semibold text-gray-700">Your Result</p>
                  </div>
                  {/* Shimmer loading placeholder */}
                  <div className="shimmer w-full aspect-[3/4] rounded-2xl" />
                  <p className="text-center text-sm text-gray-500 animate-pulse">
                    🪄 Creating your perfect look...
                  </p>
                </div>
              )}

              {!loading && results.length > 0 && (
                <div className="space-y-4 pt-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: `${accent}20` }}>
                      <span className="text-lg">🎉</span>
                    </div>
                    <p className="text-sm font-semibold text-gray-700">
                      Your Result{results.length > 1 ? "s" : ""} — Looking great!
                    </p>
                  </div>
                  <div className="space-y-4">
                    {results.map((r, i) => {
                      const src = r.imageUrl ?? (r.imageBase64 ? `data:image/jpeg;base64,${r.imageBase64}` : null);
                      if (!src) return null;
                      return (
                        <div 
                          key={i} 
                          className="result-card bg-white"
                        >
                          <img 
                            src={src} 
                            alt={`Result ${i + 1}`} 
                            className="w-full"
                          />
                          {/* Action buttons overlay */}
                          <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/60 to-transparent">
                            <div className="flex items-center justify-between">
                              <p className="text-white text-sm font-medium">Your new look ✨</p>
                              <div className="flex gap-2">
                                {/* Fullscreen button */}
                                <button
                                  onClick={() => setFullscreenImage(src)}
                                  className="w-10 h-10 rounded-full bg-white/90 shadow-lg flex items-center justify-center text-gray-700 hover:bg-white transition-colors"
                                  title="View fullscreen"
                                >
                                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                                  </svg>
                                </button>
                                {/* Download button */}
                                <button
                                  onClick={() => downloadImage(src, `tryit-result-${i + 1}.jpg`)}
                                  className="w-10 h-10 rounded-full bg-white/90 shadow-lg flex items-center justify-center text-gray-700 hover:bg-white transition-colors"
                                  title="Download"
                                >
                                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                  </svg>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-gray-100 bg-gray-50/80">
              <p className="text-xs text-center text-gray-400">
                Powered by AI ✨ Results may vary
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
