# `src/` — Application Source

This is the main source directory. Everything the app needs lives here.

```
src/
├── app/            ← Next.js App Router (pages + API routes)
├── components/     ← Reusable React components
└── lib/            ← Core business logic (providers, DB, storage, orchestrator)
```

## How a request flows through the codebase

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        SHOPIFY STORE                                    │
│                                                                         │
│  Product Page                        Cart Page                          │
│  ┌──────────────────────┐           ┌──────────────────────────┐       │
│  │ tryit-product.liquid │           │ tryit-cart.liquid         │       │
│  │                      │           │                          │       │
│  │ "Try It On ✨" btn   │           │ "Try On Cart Items" btn  │       │
│  └──────────┬───────────┘           └────────────┬─────────────┘       │
│             │ opens modal                        │ opens modal          │
│             │ with <iframe>                      │ with <iframe>        │
└─────────────┼────────────────────────────────────┼──────────────────────┘
              │                                    │
              ▼                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     TRYIT APP  (this codebase)                          │
│                                                                         │
│  STEP 1 — iframe loads a widget page                                    │
│  ┌───────────────────────┐    ┌───────────────────────────┐            │
│  │ /widget/product       │    │ /widget/cart               │            │
│  │ (src/app/widget/      │    │ (src/app/widget/           │            │
│  │  product/page.tsx)    │    │  cart/page.tsx)             │            │
│  │                       │    │                             │            │
│  │ Reads query params:   │    │ Reads query params:         │            │
│  │ ?garment=URL          │    │ ?items=JSON                 │            │
│  │ &accent=#color        │    │ &accent=#color              │            │
│  │ &mode=full_body       │    │ &mode=full_body             │            │
│  └───────────┬───────────┘    └──────────────┬──────────────┘            │
│              │ renders                       │ renders                   │
│              ▼                               ▼                           │
│  STEP 2 — Widget component handles UI + user interaction                │
│  ┌───────────────────────┐    ┌───────────────────────────┐            │
│  │ <TryOnWidget />       │    │ <CartTryOn />              │            │
│  │ (components/widget/   │    │ (components/widget/        │            │
│  │  TryOnWidget.tsx)     │    │  CartTryOn.tsx)             │            │
│  │                       │    │                             │            │
│  │ - Shows garment img   │    │ - Shows all cart items      │            │
│  │ - User uploads photo  │    │ - User selects items        │            │
│  │   via <ImageUploader> │    │ - User uploads photo        │            │
│  │ - User picks mode     │    │ - User picks mode           │            │
│  │ - Clicks "Try It On"  │    │ - Clicks "Try On X Items"   │            │
│  └───────────┬───────────┘    └──────────────┬──────────────┘            │
│              │ POST fetch                    │ POST fetch                │
│              ▼                               ▼                           │
│  STEP 3 — API route validates & delegates                               │
│  ┌──────────────────────────────────────────────────────────┐          │
│  │ POST /api/generate                                        │          │
│  │ (src/app/api/generate/route.ts)                          │          │
│  │                                                           │          │
│  │ 1. Zod-validates the JSON body                           │          │
│  │ 2. Calls  imagegen.generate(parsed.data)                 │          │
│  │ 3. Returns { ok: true, results: [...] }                  │          │
│  └───────────────────────┬──────────────────────────────────┘          │
│                          │                                              │
│                          ▼                                              │
│  STEP 4 — Orchestrator picks the right provider                        │
│  ┌──────────────────────────────────────────────────────────┐          │
│  │ imagegen.generate()                                       │          │
│  │ (src/lib/imagegen.ts)                                     │          │
│  │                                                           │          │
│  │ 1. bootProviders() — lazy-registers all providers once   │          │
│  │ 2. Resolves provider name (request → env → "gemini_api") │          │
│  │ 3. ProviderRegistry.get(name) — fetches the instance     │          │
│  │ 4. provider.generate(request) — delegates to it          │          │
│  └───────────────────────┬──────────────────────────────────┘          │
│                          │                                              │
│                          ▼                                              │
│  STEP 5 — Provider calls AI model + uploads result to GCS              │
│  ┌──────────────────────────────────────────────────────────┐          │
│  │ GeminiApiProvider.generate()  OR  VertexProvider.generate()│         │
│  │ (src/lib/providers/gemini-api.ts | vertex.ts)             │          │
│  │                                                           │          │
│  │ 1. Parse person & garment images (base64 or data URI)    │          │
│  │ 2. Build multimodal prompt parts (images + text)         │          │
│  │ 3. Call Gemini/Vertex generateContent() API              │          │
│  │ 4. Extract result image(s) from response                 │          │
│  │ 5. Upload each to GCS via uploadBase64ToGCS()            │          │
│  │ 6. Return GenerationResult[] with public URLs            │          │
│  └───────────────────────┬──────────────────────────────────┘          │
│                          │                                              │
│                          ▼                                              │
│  STEP 6 — GCS stores the image, returns public URL                     │
│  ┌──────────────────────────────────────────────────────────┐          │
│  │ uploadBase64ToGCS()                                       │          │
│  │ (src/lib/storage/gcs.ts)                                  │          │
│  │                                                           │          │
│  │ Buffer.from(base64) → bucket.file(path).save()           │          │
│  │ Returns: https://storage.googleapis.com/bucket/path      │          │
│  └──────────────────────────────────────────────────────────┘          │
│                                                                         │
│  STEP 7 — Results flow back up to the widget                           │
│  ┌──────────────────────────────────────────────────────────┐          │
│  │ <ResultViewer />                                          │          │
│  │ (components/widget/ResultViewer.tsx)                       │          │
│  │                                                           │          │
│  │ Renders the result images in a grid inside the iframe.   │          │
│  └──────────────────────────────────────────────────────────┘          │
└─────────────────────────────────────────────────────────────────────────┘
```

## Debugging quick reference

| Symptom | Where to look |
|---------|---------------|
| Widget not showing in Shopify | `shopify/snippets/` — check `tryit_base` URL |
| Widget loads but blank | `src/app/widget/` — check query params in iframe URL |
| Upload fails | `src/app/api/upload/route.ts` → `src/lib/storage/gcs.ts` |
| Generation errors | `src/app/api/generate/route.ts` → `src/lib/imagegen.ts` → provider |
| Wrong provider used | `src/lib/imagegen.ts` — check `DEFAULT_PROVIDER` env |
| Provider not found | `src/lib/providers/index.ts` — check env keys in `bootProviders()` |
| DB/config issues | `src/app/api/config/route.ts` → `src/lib/db/` |
