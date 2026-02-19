# `shopify/snippets/` — Shopify Liquid Snippets

Drop-in Liquid snippets that embed TryIt into any Shopify theme.

```
snippets/
├── tryit-product.liquid   ← "Try It On" button + modal on product pages
└── tryit-cart.liquid       ← "Try On Cart Items" button + modal on cart page
```

## How they work

Both snippets follow the same pattern:

1. **A styled button** (matches the store's look via `accent_color`)
2. **A modal overlay** that opens on click
3. **An iframe** inside the modal pointing to the TryIt widget page

The iframe approach means:
- Zero JavaScript conflicts with the Shopify theme
- Widget is fully self-contained
- Styles don't leak in or out
- Works with any theme (Dawn, Debut, custom, etc.)

## Installation

### Product page widget
1. Copy `tryit-product.liquid` → your theme's `snippets/` folder
2. Edit `tryit_base` variable to your deployed app URL
3. Add to your product template:
```liquid
{% render 'tryit-product', product: product %}
```

### Cart page widget
1. Copy `tryit-cart.liquid` → your theme's `snippets/` folder
2. Edit `tryit_base` variable to your deployed app URL
3. Add to your cart template:
```liquid
{% render 'tryit-cart' %}
```

## Configurable variables (top of each file)

| Variable | Default | Purpose |
|----------|---------|---------|
| `tryit_base` | `https://your-tryit-app.vercel.app` | Your deployed TryIt URL |
| `accent_color` | `#9333ea` | Button & widget accent colour |
| `button_label` | `Try It On ✨` | CTA button text (product only) |
| `default_mode` | `full_body` | Default try-on mode |

## What gets passed to the iframe

### Product snippet → `/widget/product`
```
?garment={product.featured_image URL}
&accent={accent_color}
&label={button_label}
&mode={default_mode}
&api={tryit_base}
```

### Cart snippet → `/widget/cart`
```
?items={JSON array of cart items}
&accent={accent_color}
&mode={default_mode}
&api={tryit_base}
```

Each cart item is: `{ title, imageUrl, variantId }`
