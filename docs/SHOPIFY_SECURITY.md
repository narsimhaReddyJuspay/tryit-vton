# Shopify App Proxy Security

This document explains how to set up **production-grade security** for the TryIt Virtual Try-On widget using Shopify's App Proxy.

## The Problem

Without App Proxy, anyone can call your API directly:
- API keys in the browser can be copied
- Origin headers can be spoofed with Postman/curl
- Rate limiting helps but doesn't prevent determined abuse

## The Solution: Shopify App Proxy

With App Proxy, requests flow like this:

```
Customer's Browser
       ↓
https://store.myshopify.com/apps/tryit/api/generate  (Shopify URL)
       ↓
Shopify's Servers (adds HMAC signature using YOUR secret)
       ↓
https://your-app.com/api/proxy/generate?shop=...&signature=...
       ↓
Your Server (verifies HMAC - UNFORGEABLE)
```

The signature is created using your `SHOPIFY_API_SECRET` which only you and Shopify know. It's **cryptographically impossible** to forge.

## Setup Steps

### 1. Create a Shopify App

1. Go to [Shopify Partners Dashboard](https://partners.shopify.com)
2. Create a new app (or use existing)
3. Get your API credentials:
   - **API key**: `SHOPIFY_API_KEY`
   - **API secret key**: `SHOPIFY_API_SECRET`

### 2. Configure App Proxy

In your Shopify app settings:

1. Go to **App setup** → **App proxy**
2. Configure:
   - **Subpath prefix**: `apps`
   - **Subpath**: `tryit`
   - **Proxy URL**: `https://your-domain.com/api/proxy`

Now requests to `https://store.myshopify.com/apps/tryit/*` will be proxied to your server.

### 3. Update Your Environment

```bash
# .env
SHOPIFY_API_KEY=your_api_key_here
SHOPIFY_API_SECRET=your_api_secret_here
```

### 4. Update the Widget

Update the Shopify snippet to use the proxy URL instead of direct API calls:

```liquid
{% comment %} In your Liquid template {% endcomment %}
{% assign api_url = "/apps/tryit/api/generate" %}
```

The widget should call this relative URL, and Shopify will proxy it to your server with the signature.

### 5. Install App on Store

Install your app on your Shopify store. The app proxy only works for stores where the app is installed.

## How Verification Works

When Shopify proxies a request, it adds these query parameters:

| Parameter | Description |
|-----------|-------------|
| `shop` | The store's myshopify.com domain |
| `path_prefix` | The proxy path prefix (e.g., `/apps/tryit`) |
| `timestamp` | Unix timestamp of the request |
| `signature` | HMAC-SHA256 signature |

The signature is computed as:
```
HMAC-SHA256(sorted_params_string, SHOPIFY_API_SECRET)
```

Our server verifies this signature. If it doesn't match, the request is rejected.

## Security Benefits

| Attack | Protection |
|--------|------------|
| Spoofed Origin header | ✅ Signature verification (origin doesn't matter) |
| Postman/curl attacks | ✅ Can't generate valid signature without secret |
| Replay attacks | ✅ Timestamp validation (5 min window) |
| Timing attacks | ✅ Constant-time signature comparison |

## File Structure

```
src/
├── lib/shopify/
│   └── verify.ts          # HMAC verification logic
└── app/api/
    ├── generate/route.ts  # Direct API (with origin check, for dev)
    └── proxy/
        └── generate/route.ts  # App Proxy API (production)
```

## Testing

1. Install your app on a test store
2. Visit a product page
3. Click the TryIt widget
4. Check server logs for `[Proxy] ✓ Verified request from: store.myshopify.com`

## Fallback for Development

During development, you can still use the direct `/api/generate` endpoint with origin checking. It's not as secure but works without Shopify app setup.

Configure `ALLOWED_DOMAINS` in `.env` for development mode.
