# `src/app/` — Next.js App Router

Pages and API routes.

```
app/
├── layout.tsx           ← Root HTML layout (applies to all pages)
├── globals.css          ← Tailwind + global styles
├── page.tsx             ← Landing page (/)
├── api/                 ← Backend API routes
│   ├── generate/route.ts   ← POST — run virtual try-on
│   ├── upload/route.ts     ← POST — upload image to GCS
│   ├── config/route.ts     ← GET/POST — per-shop config CRUD
│   └── health/route.ts     ← GET — provider health checks
└── widget/              ← Iframe-embeddable pages
    ├── product/page.tsx    ← Product page try-on widget
    └── cart/page.tsx       ← Cart page try-on widget
```

## API Routes

| Method | Path | Input | Output |
|--------|------|-------|--------|
| `POST` | `/api/generate` | `{ personImages, garmentImages, prompt?, provider?, mode? }` | `{ ok, results: [{ imageUrl, provider }] }` |
| `POST` | `/api/upload` | Form data with `file` field | `{ ok, url, fileName }` |
| `GET` | `/api/config?shop=domain` | Query param | Shop config JSON |
| `POST` | `/api/config` | `{ shopDomain, provider?, accentColor?, ... }` | `{ ok, config }` |
| `GET` | `/api/health` | — | `{ ok, providers: [{ name, ok }] }` |

## Widget Pages

These are **designed to be embedded as iframes** inside Shopify stores.

### `/widget/product?garment=URL&accent=#hex&mode=full_body&api=BASE_URL`
- Shows the garment image (passed via query param)
- User uploads their photo
- One-click generate

### `/widget/cart?items=JSON&accent=#hex&mode=full_body&api=BASE_URL`
- Shows all cart items (passed as JSON query param)
- User selects which items to try
- User uploads their photo
- Generate for selected items

Both pages set `X-Frame-Options: ALLOWALL` and `frame-ancestors *` via
`next.config.ts` headers so they can be embedded in any Shopify store.
