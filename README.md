# TryIt VTON

AI-powered **Virtual Try-On** widget for Shopify stores. Customers upload a photo and see themselves wearing your products — powered by Gemini / Vertex AI image generation.

## Architecture

```
┌──────────────────────────────────────────────────┐
│  Shopify Store                                    │
│  ┌────────────────┐   ┌───────────────────────┐  │
│  │ Product Page    │   │ Cart Page              │  │
│  │ {% render       │   │ {% render              │  │
│  │   'tryit-      │   │   'tryit-cart' %}      │  │
│  │    product' %} │   │                        │  │
│  └──────┬─────────┘   └──────────┬────────────┘  │
│         │  iframe                 │  iframe        │
└─────────┼─────────────────────────┼───────────────┘
          ▼                         ▼
┌──────────────────────────────────────────────────┐
│  TryIt App  (Next.js)                             │
│                                                    │
│  /widget/product  ← product-page iframe           │
│  /widget/cart     ← cart-page iframe               │
│                                                    │
│  /api/generate    ← orchestrator → provider        │
│  /api/upload      ← direct GCS upload              │
│  /api/config      ← per-shop config (SQLite)       │
│  /api/health      ← provider health checks         │
│                                                    │
│  ┌─────────────────────────────────┐              │
│  │  Provider Registry              │              │
│  │  ├── gemini_api (Google AI)     │              │
│  │  ├── vertex     (Vertex AI)     │              │
│  │  └── your_custom_provider ...   │              │
│  └─────────────────────────────────┘              │
└──────────────────────────────────────────────────┘
```

## Quick Start

```bash
# 1. Install deps
npm install

# 2. Copy env and fill in your keys
cp .env.example .env

# 3. Push DB schema
npm run db:push

# 4. Run dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the landing page. Demo widgets at `/widget/product` and `/widget/cart`.

## Two Widget Modes

### 1. Product Page — "Try this on"
On any product page, a button opens a modal with an iframe. The garment image is passed automatically. Customer uploads their photo → generates a try-on image.

### 2. Cart Page — "Try on cart items"
On the cart page, a button opens a modal showing all cart items. Customer selects which items to try, uploads their photo → generates try-on images.

## Adding to Shopify

1. Copy `shopify/snippets/tryit-product.liquid` → your theme's `snippets/` folder
2. Copy `shopify/snippets/tryit-cart.liquid` → your theme's `snippets/` folder
3. In your **product template**: `{% render 'tryit-product', product: product %}`
4. In your **cart template**: `{% render 'tryit-cart' %}`
5. Update `tryit_base` URL in both snippets to your deployed app URL

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/generate` | Run virtual try-on |
| POST | `/api/upload` | Upload image to GCS |
| GET | `/api/config?shop=` | Get shop config |
| POST | `/api/config` | Upsert shop config |
| GET | `/api/health` | Provider health checks |

### POST /api/generate

```json
{
  "personImages": ["data:image/jpeg;base64,..."],
  "garmentImages": ["data:image/jpeg;base64,..."],
  "prompt": "casual summer look",
  "provider": "gemini_api",
  "mode": "upper_body"
}
```

## Adding a New Provider

1. Create `src/lib/providers/my-provider.ts`
2. Implement the `ImageProvider` interface:

```typescript
import type { ImageProvider, GenerationRequest, GenerationResult } from "./base";

export class MyProvider implements ImageProvider {
  readonly name = "my_provider";

  async generate(req: GenerationRequest): Promise<GenerationResult[]> {
    // Your implementation here
  }

  async healthCheck(): Promise<boolean> {
    return true;
  }
}
```

3. Register it in `src/lib/providers/index.ts`:

```typescript
import { MyProvider } from "./my-provider";

// inside bootProviders():
ProviderRegistry.register(new MyProvider());
```

That's it. It's now available via `provider: "my_provider"` in API calls and widget params.

## Config (per-shop)

Every Shopify shop gets its own config row in SQLite. Configurable fields:

- `provider` — which AI provider to use
- `defaultMode` — full_body / upper_body / lower_body / accessory
- `cartWidgetEnabled` / `productWidgetEnabled` — toggle widgets
- `accentColor` — widget brand colour
- `buttonLabel` — CTA text
- `maxUploads` — max images per request
- `customCss` — injected into widget iframe
- `systemPrompt` — prepended to every generation

## Tech Stack

- **Next.js 15** (App Router) + **TypeScript**
- **Tailwind CSS** for widget styling
- **Drizzle ORM** + **PostgreSQL** for config DB
- **Google Cloud Storage** for image storage (direct upload, no presigned URLs)
- **Gemini API** / **Vertex AI** for image generation
- **Zod** for request validation
