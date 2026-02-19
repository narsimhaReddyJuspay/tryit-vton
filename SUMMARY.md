# TryIt VTON — Complete Project Summary

> AI-powered Virtual Try-On widget for Shopify stores. Customers upload a photo and see themselves wearing your products — powered by Google Vertex AI.

---

## Table of Contents

1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [Architecture](#architecture)
4. [Request Flow](#request-flow)
5. [Project Structure](#project-structure)
6. [API Documentation](#api-documentation)
7. [Providers](#providers)
8. [Orchestration & Routing](#orchestration--routing)
9. [Try-On Modes](#try-on-modes)
10. [Storage (GCS)](#storage-gcs)
11. [Database (PostgreSQL)](#database-postgresql)
12. [Widget Components](#widget-components)
13. [Shopify Integration](#shopify-integration)
14. [Security](#security)
15. [Deployment](#deployment)
16. [Rate Limiting](#rate-limiting)
17. [Environment Variables](#environment-variables)
18. [Logging & Debugging](#logging--debugging)
19. [Local Development](#local-development)
20. [Adding a New Provider](#adding-a-new-provider)
21. [Quick Reference](#quick-reference)

---

## Overview

TryIt VTON is a Next.js application that provides virtual try-on capabilities to Shopify stores via embeddable iframe widgets. Shoppers upload their photo, and the app uses Google's Vertex AI Virtual Try-On API (`virtual-try-on-001`) to generate realistic images of the customer wearing the product.

**Key features:**
- Product page widget — try on a single garment
- Cart page widget — try on multiple cart items
- Per-shop configuration via database
- API key-based authentication
- Rate limiting (10 req/min per IP)
- Configurable image generation quality (1–150 steps)

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | Next.js 15 (App Router) + TypeScript |
| **Styling** | Tailwind CSS |
| **AI Provider** | Vertex AI Virtual Try-On API (`virtual-try-on-001`) |
| **Auth** | Google Auth Library (OAuth2 / Service Account) + HMAC-SHA256 |
| **Storage** | Google Cloud Storage (direct upload) |
| **Database** | PostgreSQL + Drizzle ORM |
| **Validation** | Zod (request schemas + type inference) |
| **File Upload UI** | react-dropzone |
| **Deployment** | Docker (node:20-alpine) → GCP Cloud Run |
| **Region** | asia-south1 (Cloud Run) / us-central1 (Vertex AI) |

---

## Architecture

```
┌──────────────────────────────────────────────────────┐
│  Shopify Store                                        │
│  ┌─────────────────┐     ┌─────────────────────────┐ │
│  │ Product Page     │     │ Cart Page                │ │
│  │ tryit-widget     │     │ tryit-cart.liquid         │ │
│  │ .liquid          │     │                          │ │
│  └───────┬──────────┘     └────────────┬─────────────┘ │
│          │ <iframe>                     │ <iframe>      │
└──────────┼──────────────────────────────┼──────────────┘
           ▼                              ▼
┌──────────────────────────────────────────────────────┐
│  TryIt App  (Next.js on Cloud Run)                    │
│                                                        │
│  Widget Pages (iframe content)                         │
│  ├── /widget/product  → <TryOnWidget />                │
│  └── /widget/cart     → <CartTryOn />                  │
│                                                        │
│  API Routes                                            │
│  ├── POST /api/generate     → Virtual Try-On           │
│  ├── POST /api/upload       → GCS file upload          │
│  ├── GET  /api/config       → Shop config read         │
│  ├── POST /api/config       → Shop config upsert       │
│  ├── GET  /api/health       → Provider health check    │
│  └── POST /api/proxy/generate → Shopify App Proxy      │
│                                                        │
│  Core Logic                                            │
│  ├── imagegen.ts            → Orchestrator entry point  │
│  ├── orchestration/router   → Provider + model routing  │
│  ├── providers/vertex.ts    → Vertex AI VTON provider   │
│  ├── storage/gcs.ts         → GCS upload/delete         │
│  └── shopify/verify.ts      → HMAC signature verify     │
└──────────────────────────────────────────────────────┘
```

---

## Request Flow

```
1. Customer clicks "Try this outfit!" button on Shopify product page
                    │
2. Shopify snippet opens iframe → /widget/product?garment=URL&shop=DOMAIN&key=API_KEY
                    │
3. <TryOnWidget /> renders inside iframe:
   - Displays garment image (from query param)
   - User uploads their photo (drag & drop / click)
   - User selects mode (Full Body / Top / Bottom)
   - Clicks "Try It On ✨"
                    │
4. POST /api/generate
   Headers: { X-Api-Key: "sk_tryit_dev_2024" }
   Body: { personImages: [base64], garmentImages: [url], mode, baseSteps, shopDomain }
                    │
5. Route handler:
   a. Rate limit check (10/min per IP)
   b. Validate API key → resolve shop domain
   c. Validate origin (Shopify domain or own Cloud Run domain)
   d. Zod-validate request body
   e. Call imagegen.generate(parsed.data)
                    │
6. imagegen.generate():
   a. bootProviders() — lazy-registers Vertex provider
   b. resolveRoute() — picks provider ("vertex") + model ("virtual-try-on-001")
   c. provider.generate(request) — delegates to VertexProvider
                    │
7. VertexProvider.generate():
   a. getAccessToken() — OAuth2 via google-auth-library
   b. Download & normalize person/garment images to base64
   c. Build request body with bytesBase64Encoded images
   d. POST to Vertex AI Virtual Try-On API endpoint
   e. Parse predictions → extract result images
   f. Optionally upload to GCS → get public URL
   g. Return GenerationResult[] with imageBase64 + imageUrl
                    │
8. Response flows back: { ok: true, results: [{ imageBase64, imageUrl, provider }] }
                    │
9. Widget renders result image with download + fullscreen buttons
```

---

## Project Structure

```
tryit/
├── Dockerfile                    # Multi-stage Docker build (node:20-alpine)
├── next.config.ts                # Standalone output, iframe headers, CORS
├── package.json                  # Dependencies & scripts
├── drizzle.config.ts             # Drizzle ORM config (PostgreSQL)
├── tsconfig.json                 # TypeScript config with @/* path alias
├── .env                          # Environment variables
│
├── docs/
│   └── SHOPIFY_SECURITY.md       # Shopify security documentation
│
├── shopify/snippets/
│   ├── README.md                 # Installation & configuration guide
│   ├── tryit-widget.liquid       # Floating button widget (primary)
│   ├── tryit-product.liquid      # Product page widget (alternative)
│   └── tryit-cart.liquid         # Cart page widget
│
└── src/
    ├── ARCHITECTURE.md           # Architecture diagram & flow
    │
    ├── app/
    │   ├── layout.tsx            # Root HTML layout
    │   ├── globals.css           # Tailwind + animations (pulse, slide, shimmer)
    │   ├── page.tsx              # Landing page (/)
    │   │
    │   ├── api/
    │   │   ├── generate/route.ts       # POST — main try-on endpoint
    │   │   ├── proxy/generate/route.ts # POST — Shopify App Proxy endpoint
    │   │   ├── upload/route.ts         # POST — direct file upload to GCS
    │   │   ├── config/route.ts         # GET/POST — per-shop config CRUD
    │   │   └── health/route.ts         # GET — provider health checks
    │   │
    │   └── widget/
    │       ├── product/page.tsx        # Product try-on iframe page
    │       └── cart/page.tsx           # Cart try-on iframe page
    │
    ├── components/widget/
    │   ├── TryOnWidget.tsx       # Main product try-on UI component
    │   ├── CartTryOn.tsx         # Cart try-on UI component
    │   ├── ImageUploader.tsx     # Drag & drop image upload (react-dropzone)
    │   └── ResultViewer.tsx      # Result image grid display
    │
    └── lib/
        ├── imagegen.ts           # Single orchestrator entry point
        │
        ├── orchestration/
        │   ├── router.ts         # Provider + model routing logic
        │   └── index.ts          # Re-exports
        │
        ├── providers/
        │   ├── base.ts           # ImageProvider interface & types
        │   ├── registry.ts       # Singleton provider registry
        │   ├── vertex.ts         # Vertex AI Virtual Try-On provider
        │   ├── utils.ts          # Provider helpers (image parsing)
        │   └── index.ts          # Boot function (auto-register from env)
        │
        ├── storage/
        │   └── gcs.ts            # Google Cloud Storage upload/delete
        │
        ├── shopify/
        │   └── verify.ts         # HMAC signature verification
        │
        ├── db/
        │   ├── schema.ts         # Drizzle table definitions
        │   └── index.ts          # DB connection singleton
        │
        └── utils/
            ├── image.ts          # base64 / data-URI parsing & conversion
            ├── download.ts       # Remote image download + normalization
            └── index.ts          # Re-exports
```

---

## API Documentation

### POST `/api/generate`

Main endpoint for virtual try-on generation.

**Headers:**
| Header | Required | Description |
|--------|----------|-------------|
| `Content-Type` | Yes | `application/json` |
| `X-Api-Key` | Yes | API key mapped to a shop domain |

**Request Body:**
```json
{
  "personImages": ["data:image/jpeg;base64,..."],
  "garmentImages": ["https://cdn.shopify.com/.../tshirt.avif"],
  "mode": "full_body",
  "baseSteps": 150,
  "provider": "vertex",
  "model": "virtual-try-on-001",
  "shopDomain": "mystore.myshopify.com",
  "prompt": "optional styling text"
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `personImages` | `string[]` | Yes | — | Person photo(s) as base64 data URIs |
| `garmentImages` | `string[]` | Yes | — | Garment image(s) as URLs or base64 |
| `mode` | `enum` | No | `"full_body"` | `full_body`, `upper_body`, `lower_body` |
| `baseSteps` | `number` | No | `150` | Quality steps (1–150). Higher = better quality, slower |
| `provider` | `string` | No | env `DEFAULT_PROVIDER` | Provider override |
| `model` | `string` | No | env `DEFAULT_MODEL` | Model override |
| `shopDomain` | `string` | No | — | Shop identifier for analytics |
| `prompt` | `string` | No | — | Extra styling instructions (unused by VTON API) |

**Success Response (200):**
```json
{
  "ok": true,
  "results": [
    {
      "imageUrl": "https://storage.googleapis.com/bucket/results/uuid.png",
      "imageBase64": "iVBORw0KGgo...",
      "provider": "vertex",
      "metadata": { "mimeType": "image/png", "garmentIndex": 1 }
    }
  ]
}
```

**Error Responses:**
| Status | Description |
|--------|-------------|
| 400 | Invalid request body (Zod validation) |
| 401 | Invalid or missing API key |
| 403 | Origin not from Shopify domain |
| 429 | Rate limit exceeded (10 req/min) |
| 500 | Server error / provider failure |

**Response Headers:**
| Header | Description |
|--------|-------------|
| `X-RateLimit-Remaining` | Requests remaining in current window |
| `Retry-After` | Seconds until rate limit resets (on 429) |
| `Access-Control-Allow-Origin` | Echoes request origin |
| `Access-Control-Allow-Credentials` | `true` |

---

### POST `/api/proxy/generate`

Shopify App Proxy endpoint. Same functionality as `/api/generate` but authenticated via Shopify's HMAC signature instead of API keys.

**Authentication:** Shopify appends `?signature=HMAC&shop=DOMAIN&timestamp=TS` — verified using `SHOPIFY_API_SECRET`.

**Request Body:**
```json
{
  "personImages": ["data:image/jpeg;base64,..."],
  "garmentImages": ["data:image/jpeg;base64,..."],
  "mode": "full_body",
  "baseSteps": 150
}
```

**Response:** Same as `/api/generate`. Content-Type is `application/liquid` for Shopify proxy compatibility.

---

### POST `/api/upload`

Upload an image file directly to Google Cloud Storage.

**Request:** Multipart form data with `file` field.

**Response:**
```json
{
  "ok": true,
  "url": "https://storage.googleapis.com/bucket/user/uuid.jpg",
  "fileName": "user/uuid.jpg"
}
```

**Limits:** Max file size configurable via `MAX_UPLOAD_SIZE_MB` env (default: 10MB).

---

### GET `/api/config?shop=DOMAIN`

Retrieve per-shop configuration.

**Response:**
```json
{
  "shopDomain": "mystore.myshopify.com",
  "provider": "vertex",
  "defaultMode": "full_body",
  "accentColor": "#9333ea",
  "buttonLabel": "Try It On ✨",
  "cartWidgetEnabled": true,
  "productWidgetEnabled": true,
  "maxUploads": 3
}
```

### POST `/api/config`

Create or update shop configuration.

**Request Body:**
```json
{
  "shopDomain": "mystore.myshopify.com",
  "provider": "vertex",
  "defaultMode": "full_body",
  "accentColor": "#10b981",
  "buttonLabel": "Try It On ✨",
  "cartWidgetEnabled": true,
  "productWidgetEnabled": true,
  "maxUploads": 3,
  "customCss": "",
  "systemPrompt": ""
}
```

---

### GET `/api/health`

Check provider availability.

**Response:**
```json
{
  "ok": true,
  "providers": [
    { "name": "vertex", "ok": true }
  ]
}
```

---

## Providers

### Provider Interface

Every provider implements `ImageProvider`:

```typescript
interface ImageProvider {
  readonly name: string;
  generate(request: GenerationRequest): Promise<GenerationResult[]>;
  healthCheck(): Promise<boolean>;
}
```

### Vertex AI Virtual Try-On (Active)

| Property | Value |
|----------|-------|
| **Name** | `vertex` |
| **Model** | `virtual-try-on-001` |
| **API** | Vertex AI Prediction API (REST) |
| **Endpoint** | `https://{LOCATION}-aiplatform.googleapis.com/v1/projects/{PROJECT}/locations/{LOCATION}/publishers/google/models/virtual-try-on-001:predict` |
| **Auth** | OAuth2 access token via `google-auth-library` |
| **Credentials** | Inline JSON or file path via `VERTEX_IMAGE_GEN_CREDS` |
| **Pricing** | $0.06 per image generated |
| **Timeout** | 120 seconds per request |
| **Steps** | 1–150 (validated, default: 150 via `DEFAULT_BASE_STEPS`) |

**Location Handling:**
- If `VERTEX_LOCATION` is set to `"global"`, automatically falls back to `"us-central1"` (API requirement)

**Supported garments:**
- Tops: shirts, hoodies, sweaters, tank tops, dresses, jackets, blouses
- Bottoms: pants, leggings, shorts, skirts
- Footwear: sneakers, boots, sandals, flats, heels, formal shoes
- Full-body: dresses, robes

**How it works:**
1. Gets OAuth2 access token from credentials
2. Downloads remote garment images, converts to base64
3. Sanitizes base64 data (removes data URI prefixes, whitespace)
4. Sends person + garment images as `bytesBase64Encoded` to Vertex API
5. Each garment is a separate API call (API limitation: 1 product/request)
6. Deduplicates garment images to avoid redundant calls using fingerprint algorithm:
   - Fingerprint format: `${length}:${first500chars}:${last500chars}`
7. Optionally uploads results to GCS (controlled by `SKIP_GCS_UPLOAD`)
8. Returns base64 + public URL for each result

**Deduplication Algorithm:**
```typescript
// Quick fingerprint to detect duplicate images
const fingerprint = `${img.length}:${img.slice(0, 500)}:${img.slice(-500)}`;
seenFingerprints.add(fingerprint); // Skip if already seen
```

**Base64 Sanitization:**
- Removes `data:image/...;base64,` prefix if present
- Strips whitespace and newlines
- Validates against regex: `/^[A-Za-z0-9+/=]+$/`

### Provider Registry

Singleton map of `name → ImageProvider` instances. Providers are lazily registered at first API call via `bootProviders()`:

```typescript
// Auto-registration in bootProviders():
if (process.env.VERTEX_PROJECT_ID) {
  ProviderRegistry.register(new VertexProvider());
}
```

---

## Orchestration & Routing

The orchestrator (`imagegen.ts`) is the **single entry point** for all generation. It resolves which provider and model to use via `resolveRoute()`.

**Resolution priority (highest → lowest):**
1. **Request override** — `provider` / `model` in API body
2. **Shop config** — per-shop settings from database
3. **Environment variables** — `DEFAULT_PROVIDER` / `DEFAULT_MODEL`
4. **Hardcoded fallbacks** — `"vertex"` / `"virtual-try-on-001"`

```typescript
import { imagegen } from "@/lib/imagegen";

const results = await imagegen.generate({
  personImages: [base64],
  garmentImages: [url],
  mode: "upper_body",
  baseSteps: 150,
});
```

**Note:** The database `model` field defaults to `gemini-2.0-flash-exp-image-generation` but the Vertex AI provider uses `virtual-try-on-001` as the actual model. The routing system allows overriding per-shop or per-request.

---

## Try-On Modes

The API supports different modes for different garment types:

| Mode | Description | Best For |
|------|-------------|----------|
| `full_body` | Full body try-on | Dresses, robes, full outfits |
| `upper_body` | Upper body focus | Shirts, hoodies, sweaters, tank tops, jackets, blouses |
| `lower_body` | Lower body focus | Pants, leggings, shorts, skirts |

**Widget Mode Selection:**
- Users can select mode via pills in the widget UI
- Default mode configurable per-shop via `default_mode` in database
- Mode affects how the AI positions and blends the garment

**Mode Mapping in Widget:**
- "Full Body" → `full_body`
- "Top" → `upper_body`
- "Bottom" → `lower_body`

---

## Storage (GCS)

**Module:** `src/lib/storage/gcs.ts`

Direct upload to Google Cloud Storage using `@google-cloud/storage` SDK. No presigned URLs.

| Config | Env Var | Default |
|--------|---------|---------|
| Bucket | `GCS_BUCKET` | `tryit-vton` |
| Prefix | `GCS_PREFIX` | `uploads` |
| Credentials | `GCS_CREDENTIALS` | Falls back to `GOOGLE_APPLICATION_CREDENTIALS` or ADC |
| Skip Upload | `SKIP_GCS_UPLOAD` | `false` |

**Functions:**
- `uploadBase64ToGCS(base64, fileName, contentType)` → public URL
- `uploadBufferToGCS(buffer, fileName, contentType)` → public URL
- `deleteFromGCS(objectPath)` → void

**Credential Resolution Order:**
1. `GCS_CREDENTIALS` environment variable (inline JSON or file path)
2. `GOOGLE_APPLICATION_CREDENTIALS` environment variable (file path)
3. Application Default Credentials (ADC)

**Upload Behavior:**
- Files uploaded with `publicAccess: true` (publicly readable)
- Unique filenames generated with UUID prefix
- Content type inferred from base64 data URI or explicit parameter

**Skipping GCS Upload:**
Set `SKIP_GCS_UPLOAD=true` to return only base64 results without GCS storage. Useful for:
- Development/testing without GCS setup
- Cost reduction for high-volume scenarios
- Privacy-sensitive deployments

---

## Database (PostgreSQL)

**ORM:** Drizzle ORM
**Driver:** postgres-js
**Table:** `shop_config`

| Column | Type | Default | Description |
|--------|------|---------|-------------|
| `id` | serial | auto | Primary key |
| `shop_domain` | text | — | Unique Shopify domain |
| `provider` | text | `"vertex"` | AI provider slug |
| `model` | text | `"gemini-2.0-flash-exp-image-generation"` | Model name (overridden by routing) |
| `default_mode` | text | `"full_body"` | Try-on mode |
| `cart_widget_enabled` | boolean | `true` | Enable cart widget |
| `product_widget_enabled` | boolean | `true` | Enable product widget |
| `accent_color` | text | `"#9333ea"` | Brand color (default: purple) |
| `button_label` | text | `"Try It On ✨"` | Button text |
| `max_uploads` | integer | `3` | Max images per request |
| `custom_css` | text | `""` | Custom CSS injection |
| `system_prompt` | text | `""` | Prompt prepended to generations |
| `extra_json` | text | `"{}"` | Extensibility blob |
| `created_at` | timestamp | `now()` | Record creation time |
| `updated_at` | timestamp | `now()` | Last update time |

**Type Inference:**
```typescript
import { shopConfig } from "@/lib/db/schema";

type ShopConfig = typeof shopConfig.$inferSelect;
type NewShopConfig = typeof shopConfig.$inferInsert;
```

---

## Widget Components

### TryOnWidget (Product Page)

**File:** `src/components/widget/TryOnWidget.tsx`

The primary widget rendered inside the product page iframe.

**Features:**
- Floating "Try this outfit!" button with pulse ring animation
- Button text slides out on hover
- Expands to fullscreen modal via `postMessage` to parent iframe
- Drag & drop photo upload with preview
- Image remove and enlarge buttons
- Mode selection pills (Full Body / Top / Bottom)
- Generation with shimmer loading animation
- Result display with fullscreen view & download buttons
- Configurable accent color (default: `#10b981` emerald green)
- Configurable button label
- Customizable generation steps via query param

**Iframe Communication (postMessage):**
| Message | Direction | Description |
|---------|-----------|-------------|
| `tryit-expand` | Child → Parent | Request fullscreen expansion |
| `tryit-collapse` | Child → Parent | Request collapse to button |

**Query Parameters:**
| Param | Required | Description |
|-------|----------|-------------|
| `garment` | Yes | Garment image URL |
| `shop` | No | Shopify domain for analytics |
| `key` | No | API key (alternative to header) |
| `steps` | No | Generation quality (1–150) |

### CartTryOn (Cart Page)

**File:** `src/components/widget/CartTryOn.tsx`

Widget for trying on multiple cart items at once.

**Features:**
- Displays all cart items as selectable grid (passed via JSON query param)
- Toggle selection with visual feedback (checkbox styling)
- "Select All" / "Deselect All" functionality
- Single photo upload, generates for all selected items
- Mode selection pills
- Results grid with provider attribution
- Loading states with spinner

**Cart Item Structure (JSON query param):**
```json
[
  { "title": "T-Shirt", "imageUrl": "https://...", "variantId": "12345" },
  { "title": "Jeans", "imageUrl": "https://...", "variantId": "67890" }
]
```

### ImageUploader

**File:** `src/components/widget/ImageUploader.tsx`

Drag & drop image upload using `react-dropzone`.

**Features:**
- Drag & drop or click to upload
- Accepts: JPG, PNG, WEBP (MIME types validated)
- Single file upload (`maxFiles: 1`)
- Instant preview with remove button
- Converts to base64 data URI via `FileReader`
- Local preview caching to avoid re-reads
- Loading state during file processing

**Props:**
| Prop | Type | Description |
|------|------|-------------|
| `onImageSelect` | `(base64: string) => void` | Callback with base64 data URI |
| `preview` | `string \| null` | Current preview image URL |

### ResultViewer

**File:** `src/components/widget/ResultViewer.tsx`

Simple grid display of generation results. Shows loading spinner, then renders result images with provider attribution.

---

## Shopify Integration

### Widget Embedding

The primary integration method uses Liquid snippets that inject an `<iframe>` into the Shopify store. See `shopify/snippets/README.md` for detailed installation instructions.

**Snippet: `tryit-widget.liquid`** (recommended)

```liquid
{% assign tryit_base_url = "https://tryit-vton-745400138007.asia-south1.run.app" %}
{% assign tryit_api_key = "sk_tryit_dev_2024" %}
```

The snippet:
1. Creates a small fixed iframe (280×100px) at bottom-left of the page
2. Iframe loads `/widget/product?garment=URL&shop=DOMAIN&key=API_KEY&steps=150`
3. Listens for `postMessage` events to expand/collapse the iframe
4. Prevents duplicate injection via ID check

**Installation:**
1. Copy snippet to Shopify theme `snippets/` folder
2. Add `{% render 'tryit-widget', product: product %}` to `sections/main-product.liquid`
3. Update `tryit_base_url` to your Cloud Run URL
4. Update `tryit_api_key` to your API key

**PostMessage Protocol:**
| Message | Iframe Size | Description |
|---------|-------------|-------------|
| `tryit-expand` | 100vw × 100vh | Fullscreen modal |
| `tryit-collapse` | 280px × 100px | Collapsed button |

### App Proxy (Advanced)

For production-grade security, use Shopify App Proxy:
- Requests route through Shopify's servers
- HMAC signature verification (unforgeable)
- Endpoint: `POST /api/proxy/generate`
- Requires `SHOPIFY_API_SECRET` env var

---

## Security

| Layer | Mechanism |
|-------|-----------|
| **API Authentication** | API key in `X-Api-Key` header, mapped to shop domains via `SHOP_API_KEYS` env |
| **Origin Validation** | Checks `Origin`/`Referer` for `*.myshopify.com`, own Cloud Run domain, or dev origins |
| **Rate Limiting** | In-memory, 10 requests/minute per IP with cleanup every 60 seconds |
| **Request Validation** | Zod schema validation on all inputs |
| **Shopify App Proxy** | HMAC-SHA256 signature verification (optional, for production) |
| **Webhook Verification** | HMAC-SHA256 body signature via `X-Shopify-Hmac-SHA256` header |
| **Timing Attack Prevention** | Uses `crypto.timingSafeEqual` for signature comparison |
| **CORS** | Dynamic `Access-Control-Allow-Origin` + `Access-Control-Allow-Credentials: true` |
| **Iframe Headers** | `X-Frame-Options: ALLOWALL` + `frame-ancestors *` on widget routes |
| **File Upload** | Max size limit (default 10MB) |

### HMAC Signature Verification Details

**Shopify App Proxy Verification (`verifyShopifyProxyRequest`):**
- Parameters: `shop`, `path_prefix`, `timestamp`, `signature`
- Timestamp validation: Request must be within 5 minutes (300 seconds)
- Message signing: Parameters sorted alphabetically, joined as `key=value` pairs
- Hash algorithm: HMAC-SHA256 with `SHOPIFY_API_SECRET`
- Comparison: Uses `crypto.timingSafeEqual` to prevent timing attacks

```typescript
// Signature message format
const message = Object.keys(params)
  .sort()
  .map(key => `${key}=${params[key]}`)
  .join('&');
```

**Webhook Verification (`verifyShopifyWebhook`):**
- Header: `X-Shopify-Hmac-SHA256` (base64-encoded)
- Body: Raw request body as string
- Hash: HMAC-SHA256, base64-encoded for comparison

### Development Mode Origins

When `NODE_ENV !== "production"`, these origins are automatically allowed:
- `localhost` (any port)
- `127.0.0.1` (any port)
- `*.ngrok-free.app` (for local tunneling)
- Any domain containing `tryit-vton` or `run.app` (own domains)

---

## Deployment

### Cloud Run

**Current deployment:**
| Property | Value |
|----------|-------|
| Service | `tryit-vton` |
| Project | `breeze-uat-453414` |
| Region | `asia-south1` |
| URL | `https://tryit-vton-745400138007.asia-south1.run.app` |
| Port | `3000` |

**Deploy command:**
```bash
gcloud run deploy tryit-vton \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --port 3000
```

**Production considerations:**
- In-memory rate limiting won't work correctly with multiple Cloud Run instances
- Consider using Cloud Firestore or Memorystore for distributed rate limiting
- Set appropriate CPU/memory limits based on expected traffic

### Docker

Multi-stage build using `node:20-alpine`:

```
Stage 1 (deps):    npm ci
Stage 2 (builder): npm run build (Next.js standalone)
Stage 3 (runner):  Copy standalone output, run node server.js
```

**Build command:**
```bash
docker build -t tryit-vton .
docker run -p 3000:3000 --env-file .env tryit-vton
```

---

## Rate Limiting

**Implementation:** In-memory sliding window per IP address

| Config | Value |
|--------|-------|
| Limit | 10 requests per minute per IP |
| Cleanup | Every 60 seconds (removes expired entries) |
| Headers | `X-RateLimit-Remaining`, `Retry-After` |

```typescript
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 10; // requests per window
const CLEANUP_INTERVAL_MS = 60 * 1000; // cleanup every minute
```

**Production Warning:** In-memory rate limiting is not shared across Cloud Run instances. For production with multiple replicas, use a distributed solution like:
- Cloud Firestore with TTL
- Memorystore (Redis)
- Cloud NAT with external rate limiter

---

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NEXT_PUBLIC_APP_URL` | No | `http://localhost:3000` | Public app URL |
| `NODE_ENV` | No | `development` | Environment mode (affects origin validation) |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `VERTEX_PROJECT_ID` | Yes | — | GCP project ID for Vertex AI |
| `VERTEX_LOCATION` | No | `us-central1` | Vertex AI region (`global` → `us-central1`) |
| `VERTEX_IMAGE_GEN_CREDS` | Yes | — | Inline JSON or file path to GCP credentials |
| `DEFAULT_PROVIDER` | No | `vertex` | Default AI provider |
| `DEFAULT_MODEL` | No | `virtual-try-on-001` | Default model |
| `DEFAULT_BASE_STEPS` | No | `150` | Default quality steps (1–150) |
| `GCS_BUCKET` | No | `tryit-vton` | GCS bucket name |
| `GCS_PREFIX` | No | `uploads` | GCS path prefix |
| `GCS_CREDENTIALS` | No | — | GCS credentials (falls back to `GOOGLE_APPLICATION_CREDENTIALS`) |
| `GOOGLE_APPLICATION_CREDENTIALS` | No | — | Fallback GCS credentials file path |
| `SKIP_GCS_UPLOAD` | No | `false` | Skip GCS, return base64 only |
| `SHOP_API_KEYS` | Yes | — | API keys mapping: `key1:domain1,key2:domain2` |
| `SHOPIFY_API_KEY` | No | — | Shopify app API key (for App Proxy) |
| `SHOPIFY_API_SECRET` | No | — | Shopify app secret (for HMAC verification) |
| `MAX_UPLOAD_SIZE_MB` | No | `10` | Max upload file size in MB |

**`SHOP_API_KEYS` Format:**
```
sk_tryit_dev_2024:mystore.myshopify.com,sk_prod_2024:otherstore.myshopify.com
```

**`VERTEX_IMAGE_GEN_CREDS` Format (inline JSON):**
```json
{
  "type": "authorized_user",
  "client_id": "...",
  "client_secret": "...",
  "refresh_token": "...",
  "project_id": "my-project"
}
```

---

## Logging & Debugging

**Structured Logging:** All API routes log structured JSON for easy parsing:

```javascript
console.error(JSON.stringify({
  error: "Rate limit exceeded",
  ip: clientIp,
  remaining: 0,
  timestamp: new Date().toISOString()
}));
```

**Provider Logging:** Vertex AI provider logs detailed debugging info:

```javascript
// Image processing logs
console.log("Person image:", { originalLength, base64Length, prefix, isValidBase64 });
console.log("Garment image:", { garmentIndex, base64Length, prefix, isValidBase64 });

// Deduplication stats
console.log(`Deduplicated ${original} garments to ${unique} unique images`);
```

**Debug Mode:** Set `NODE_ENV=development` to enable:
- Verbose origin validation (localhost, ngrok allowed)
- Detailed error stack traces in responses
- CORS wildcard for local development

---

## Local Development

**Prerequisites:**
- Node.js 20+
- PostgreSQL database
- GCP project with Vertex AI enabled

**Setup:**
```bash
# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Edit .env with your credentials
# - DATABASE_URL
# - VERTEX_PROJECT_ID
# - VERTEX_IMAGE_GEN_CREDS
# - SHOP_API_KEYS

# Run database migrations (if using Drizzle)
npm run db:push

# Start development server
npm run dev
```

**Testing with ngrok:**
```bash
# Start ngrok tunnel
ngrok http 3000

# Update Shopify snippet with ngrok URL
{% assign tryit_base_url = "https://your-ngrok-url.ngrok-free.app" %}
```

**Testing the Widget:**
1. Open `http://localhost:3000/widget/product?garment=https://example.com/shirt.jpg&shop=test.myshopify.com&key=sk_tryit_dev_2024`
2. Upload a person photo
3. Click "Try It On" to test the generation flow

---

## Adding a New Provider

1. Create `src/lib/providers/my-provider.ts`:

```typescript
import type { ImageProvider, GenerationRequest, GenerationResult } from "./base";

export class MyProvider implements ImageProvider {
  readonly name = "my_provider";

  async generate(req: GenerationRequest): Promise<GenerationResult[]> {
    // Call your AI API
    // Return [{ imageBase64, imageUrl, provider: this.name }]
  }

  async healthCheck(): Promise<boolean> {
    return true;
  }
}
```

2. Register in `src/lib/providers/index.ts`:

```typescript
import { MyProvider } from "./my-provider";

export function bootProviders() {
  // ...existing registrations...
  if (process.env.MY_PROVIDER_KEY) {
    ProviderRegistry.register(new MyProvider());
  }
}
```

3. Use via API: `{ "provider": "my_provider" }` or set `DEFAULT_PROVIDER=my_provider`.

---

## Quick Reference

**API Endpoints:**
| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/generate` | POST | Main try-on generation |
| `/api/proxy/generate` | POST | Shopify App Proxy (HMAC auth) |
| `/api/upload` | POST | GCS file upload |
| `/api/config` | GET/POST | Shop configuration |
| `/api/health` | GET | Provider health check |

**Widget Pages:**
| Path | Purpose |
|------|---------|
| `/widget/product` | Product page iframe |
| `/widget/cart` | Cart page iframe |

**Common curl Test:**
```bash
curl -X POST https://tryit-vton-745400138007.asia-south1.run.app/api/generate \
  -H "Content-Type: application/json" \
  -H "X-Api-Key: sk_tryit_dev_2024" \
  -d '{
    "personImages": ["data:image/jpeg;base64,..."],
    "garmentImages": ["https://cdn.shopify.com/.../product.jpg"],
    "mode": "full_body",
    "baseSteps": 150
  }'
```

---

*Last updated: February 14, 2026*
