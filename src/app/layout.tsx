import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "TryIt — Virtual Try-On",
  description: "AI-powered virtual try-on for Shopify stores",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body style={{ background: 'transparent' }}>{children}</body>
    </html>
  );
}
