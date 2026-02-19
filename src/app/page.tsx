export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-white">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold text-brand-700">TryIt VTON ✨</h1>
        <p className="text-gray-600 max-w-md mx-auto">
          AI-powered virtual try-on for Shopify stores. Embed the widget via
          iframe — customers upload a photo and see themselves wearing your
          products instantly.
        </p>
        <div className="flex gap-3 justify-center text-sm">
          <a href="/api/health" className="underline text-brand-600">
            API Health
          </a>
          <a href="/widget/product" className="underline text-brand-600">
            Product Widget Demo
          </a>
          <a href="/widget/cart" className="underline text-brand-600">
            Cart Widget Demo
          </a>
        </div>
      </div>
    </main>
  );
}
