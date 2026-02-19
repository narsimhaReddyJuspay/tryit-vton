# `src/lib/utils/` — Shared Utility Functions

Framework-agnostic helpers used across the entire codebase.  
Import everything from the barrel:

```ts
import {
  parseDataUri,
  base64ToBuffer,
  bufferToBase64,
  downloadToBuffer,
  normalizeImageInput,
} from "@/lib/utils";
```

---

## Files

| File | Purpose |
|------|---------|
| `image.ts` | Pure, synchronous image-data conversions (base64 ↔ Buffer, data-URI parsing/building, type guards) |
| `download.ts` | Async helpers that fetch remote URLs and return Buffer / base64 / data-URI |
| `index.ts` | Barrel re-exports |

---

## `image.ts` — Functions

| Function | Signature | Description |
|----------|-----------|-------------|
| `parseDataUri` | `(input: string) → { mime, data }` | Split a data-URI into MIME + raw base64. Falls back to `image/jpeg` for plain base64. |
| `toDataUri` | `(base64, mime?) → string` | Build a data-URI from raw base64 + MIME. |
| `base64ToBuffer` | `(input: string) → Buffer` | Convert base64 (or data-URI) to a Node Buffer. |
| `bufferToBase64` | `(buf: Buffer) → string` | Convert a Buffer to raw base64. |
| `bufferToDataUri` | `(buf, mime?) → string` | Convert a Buffer to a full data-URI. |
| `isDataUri` | `(input: string) → boolean` | Type guard — starts with `data:`. |
| `isHttpUrl` | `(input: string) → boolean` | Type guard — starts with `http://` or `https://`. |

## `download.ts` — Functions

| Function | Signature | Description |
|----------|-----------|-------------|
| `downloadToBuffer` | `(url) → Promise<{ buffer, mime }>` | Fetch a URL → Buffer + detected MIME. |
| `downloadToBase64` | `(url) → Promise<string>` | Fetch a URL → raw base64 string. |
| `downloadToDataUri` | `(url) → Promise<string>` | Fetch a URL → full data-URI. |
| `normalizeImageInput` | `(input) → Promise<string>` | If HTTP URL → fetches and returns data-URI; otherwise returns input as-is. |

---

## Adding New Utilities

1. Create or extend a file in this folder (group by domain — e.g. `string.ts`, `crypto.ts`).
2. Export from `index.ts`.
3. Import from `@/lib/utils` anywhere in the project.
