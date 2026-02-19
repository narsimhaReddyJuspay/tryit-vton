# `src/lib/storage/` — Cloud Storage

Direct image upload to Google Cloud Storage. No presigned URLs — files go
straight from the server to GCS.

```
storage/
└── gcs.ts    ← upload/delete functions
```

## Functions

| Function | What it does |
|----------|-------------|
| `uploadBase64ToGCS(base64, fileName, mime)` | Decodes base64 → Buffer → uploads to GCS → returns public URL |
| `uploadBufferToGCS(buffer, fileName, mime)` | Uploads a raw Buffer → returns public URL |
| `deleteFromGCS(objectPath)` | Deletes a file from GCS (ignores if not found) |

## URL pattern

All uploads go to:
```
https://storage.googleapis.com/{GCS_BUCKET}/{GCS_PREFIX}/{fileName}
```

Example: `https://storage.googleapis.com/tryit-vton/uploads/results/abc-123.jpg`

## Auth

Uses Google Application Default Credentials (ADC). Set either:
- `GOOGLE_APPLICATION_CREDENTIALS` env var → path to service account JSON
- Or run on GCP infrastructure (Cloud Run, GKE) where ADC is automatic

## Where it's called

- **Provider `.generate()`** — after AI generates a result image, the provider
  calls `uploadBase64ToGCS()` to persist it and get a public URL.
- **`POST /api/upload`** — user photo uploads go through `uploadBufferToGCS()`.
