# `src/lib/providers/` — Image Generation Providers

Pluggable AI providers for virtual try-on image generation.

```
providers/
├── base.ts        ← Interfaces: ImageProvider, GenerationRequest, GenerationResult
├── registry.ts    ← ProviderRegistry singleton (name → instance map)
├── gemini-api.ts  ← Gemini via Google AI Studio (API key auth)
├── vertex.ts      ← Gemini via Vertex AI (service account auth)
└── index.ts       ← bootProviders() — auto-registers from env vars
```

## The `ImageProvider` interface (base.ts)

Every provider must implement:

```typescript
interface ImageProvider {
  readonly name: string;                                    // unique slug
  generate(request: GenerationRequest): Promise<GenerationResult[]>;
  healthCheck(): Promise<boolean>;
}
```

**GenerationRequest** — what goes in:
| Field | Type | Description |
|-------|------|-------------|
| `personImages` | `string[]` | Person photo(s) as base64 data URIs |
| `garmentImages` | `string[]` | Garment image(s) as base64 data URIs |
| `prompt` | `string` | Extra styling instructions |
| `mode` | `TryOnMode` | `full_body`, `upper_body`, `lower_body`, `accessory` |
| `extra` | `Record<string, unknown>` | Provider-specific knobs |

**GenerationResult** — what comes out:
| Field | Type | Description |
|-------|------|-------------|
| `imageUrl` | `string?` | Public GCS URL of the result (optional) |
| `imageBase64` | `string?` | Raw base64 of the result |
| `provider` | `string` | Which provider generated it |
| `metadata` | `Record?` | Extra info from the provider |

## How to add a new provider

1. Create `src/lib/providers/my-provider.ts`:
```typescript
import type { ImageProvider, GenerationRequest, GenerationResult } from "./base";

export class MyProvider implements ImageProvider {
  readonly name = "my_provider";

  async generate(req: GenerationRequest): Promise<GenerationResult[]> {
    // call your AI service
    // return [{ imageBase64: "...", provider: this.name }]
  }

  async healthCheck(): Promise<boolean> {
    // ping your service
  }
}
```

2. Register it in `index.ts` inside `bootProviders()`:
```typescript
import { MyProvider } from "./my-provider";
// inside bootProviders():
if (process.env.MY_PROVIDER_KEY) {
  ProviderRegistry.register(new MyProvider());
}
```

3. Use it: `POST /api/generate` with `"provider": "my_provider"`

## Gemini API vs Vertex — when to use which

| | Gemini API (`gemini-api.ts`) | Vertex AI (`vertex.ts`) |
|---|---|---|
| Auth | API key (`GEMINI_API_KEY`) | Service account (ADC / key file) |
| Best for | Prototyping, personal projects | Production, enterprise |
| Billing | Per-request via AI Studio | GCP project billing |
| Models | Any Gemini model | Any Gemini model on Vertex |

Both use the same prompt structure internally — the only difference is auth and SDK.
