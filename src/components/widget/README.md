# `src/components/widget/` — Widget UI Components

Reusable React components that power the iframe-embedded try-on widgets.

```
widget/
├── ImageUploader.tsx   ← Drag-and-drop / click-to-upload image input
├── TryOnWidget.tsx     ← Product page widget (single garment try-on)
├── CartTryOn.tsx       ← Cart page widget (multi-item try-on)
└── ResultViewer.tsx    ← Grid display of generated result images
```

## Component tree

```
/widget/product page
└── <TryOnWidget garmentUrl="..." accent="..." />
    ├── <ImageUploader />          ← person photo upload
    ├── garment image (auto from URL)
    ├── mode selector buttons
    ├── "Try It On" button         → POST /api/generate
    └── <ResultViewer results={[...]} />

/widget/cart page
└── <CartTryOn items={[...]} accent="..." />
    ├── <ImageUploader />          ← person photo upload
    ├── cart items grid (selectable)
    ├── mode selector buttons
    ├── "Try On X Items" button    → POST /api/generate
    └── <ResultViewer results={[...]} />
```

## `ImageUploader` — the upload component

- Uses `react-dropzone` for drag & drop
- Converts file to base64 data URI via `FileReader`
- Calls `onImage(base64string)` callback
- Shows preview of uploaded image
- Accepts: `.jpg`, `.jpeg`, `.png`, `.webp`

## `TryOnWidget` — product page mode

Props (all come from iframe query params):
| Prop | Type | Default | From query |
|------|------|---------|------------|
| `garmentUrl` | string? | — | `?garment=` |
| `apiBase` | string | `""` | `?api=` |
| `accent` | string | `#9333ea` | `?accent=` |
| `buttonLabel` | string | `Try It On ✨` | `?label=` |
| `defaultMode` | TryOnMode | `full_body` | `?mode=` |
| `provider` | string? | — | `?provider=` |

## `CartTryOn` — cart page mode

Props:
| Prop | Type | Default | From query |
|------|------|---------|------------|
| `items` | CartItem[] | `[]` | `?items=` (JSON) |
| `apiBase` | string | `""` | `?api=` |
| `accent` | string | `#9333ea` | `?accent=` |
| `defaultMode` | TryOnMode | `full_body` | `?mode=` |
| `provider` | string? | — | `?provider=` |

## `ResultViewer` — output display

- Shows a loading spinner while generating
- Renders result images in a responsive grid
- Shows which provider generated each image
