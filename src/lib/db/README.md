# `src/lib/db/` — Database (PostgreSQL + Drizzle ORM)

```
db/
├── schema.ts    ← Table definitions
└── index.ts     ← Connection singleton
```

## Connection (`index.ts`)

Uses the `postgres` (pg.js) driver with Drizzle ORM. Reads `DATABASE_URL` from env:
```
DATABASE_URL=postgresql://user:pass@host:5432/tryit
```

## Schema (`schema.ts`)

### `shop_config` table

One row per Shopify store. Stores all widget settings.

| Column | Type | Default | Purpose |
|--------|------|---------|---------|
| `id` | serial PK | auto | — |
| `shop_domain` | text, unique | — | `my-store.myshopify.com` |
| `provider` | text | `gemini_api` | Which AI provider to use |
| `default_mode` | text | `full_body` | Default try-on body area |
| `cart_widget_enabled` | boolean | `true` | Show widget on cart page |
| `product_widget_enabled` | boolean | `true` | Show widget on product page |
| `accent_color` | text | `#9333ea` | Widget brand colour |
| `button_label` | text | `Try It On ✨` | CTA button text |
| `max_uploads` | integer | `3` | Max images per request |
| `custom_css` | text | `""` | Extra CSS injected into widget |
| `system_prompt` | text | `""` | Prepended to every AI prompt |
| `extra_json` | text | `"{}"` | Future extensibility blob |
| `created_at` | timestamp | now | — |
| `updated_at` | timestamp | now | — |

## Commands

```bash
npm run db:push      # Push schema to DB (create/update tables)
npm run db:generate  # Generate migration SQL files
npm run db:studio    # Open Drizzle Studio (visual DB browser)
```

## Where it's used

Only by `src/app/api/config/route.ts` — the config CRUD endpoint.
