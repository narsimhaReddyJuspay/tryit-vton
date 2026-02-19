"use client";

interface ResultItem {
  imageUrl?: string;
  imageBase64?: string;
  provider?: string;
}

interface Props {
  results: ResultItem[];
  loading?: boolean;
}

export default function ResultViewer({ results, loading }: Props) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-500">
        <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm">Generating try-on…</p>
      </div>
    );
  }

  if (results.length === 0) return null;

  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-gray-700">Results</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {results.map((r, i) => {
          // Prefer public URL, fall back to inline base64
          const src = r.imageUrl ?? (r.imageBase64 ? `data:image/jpeg;base64,${r.imageBase64}` : null);
          if (!src) return null;
          return (
            <div key={i} className="rounded-xl overflow-hidden border border-gray-200 shadow-sm">
              <img src={src} alt={`Result ${i + 1}`} className="w-full" />
              {r.provider && (
                <p className="text-xs text-gray-400 px-2 py-1">via {r.provider}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
