# `src/lib/` — Core Business Logic

This folder contains all the business logic — **no UI, no routes** — just pure logic.

```
lib/
├── imagegen.ts        ← THE single orchestrator (entry point for all generation calls)
├── providers/         ← AI image-generation providers (Gemini, Vertex, etc.)
│   ├── base.ts        ← TypeScript interfaces every provider implements
│   ├── registry.ts    ← Map of name → provider instance (singleton store)
│   ├── gemini-api.ts  ← Google AI Studio (API key based)
│   ├── vertex.ts      ← Vertex AI (service account based)
│   └── index.ts       ← Boot function that registers providers from env
├── storage/
│   └── gcs.ts         ← Google Cloud Storage direct upload (no presigned URLs)
└── db/
    ├── schema.ts      ← Drizzle ORM table definitions (PostgreSQL)
    └── index.ts       ← DB connection singleton
```

## Key file: `imagegen.ts`

This is the ONLY thing the rest of the app imports. It's the abstraction that
hides all provider details:

```typescript
import { imagegen } from "@/lib/imagegen";

const results = await imagegen.generate({
  personImages: ["data:image/jpeg;base64,..."],
  garmentImages: ["data:image/jpeg;base64,..."],
  prompt: "casual summer look",
  provider: "gemini_api",   // optional — falls back to DEFAULT_PROVIDER env
  mode: "upper_body",       // optional — defaults to "full_body"
});
```

## Data flow inside lib/

```
imagegen.generate(input)
  │
  ├─ 1. bootProviders()          ← one-time lazy registration
  │     reads env vars (GEMINI_API_KEY, VERTEX_PROJECT_ID)
  │     instantiates provider classes
  │     stores them in ProviderRegistry
  │
  ├─ 2. ProviderRegistry.get(name)
  │     looks up the right provider by slug
  │
  └─ 3. provider.generate(request)
        │
        ├─ builds multimodal prompt (images + text)
        ├─ calls Google AI / Vertex AI API
        ├─ extracts result image(s) from response
        ├─ uploads to GCS via uploadBase64ToGCS()
        └─ returns GenerationResult[]
```
