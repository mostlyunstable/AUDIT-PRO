import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#09090b",
};

export const metadata: Metadata = {
  title: {
    default: "AuditPro — Technical Website Diagnostics",
    template: "%s | AuditPro",
  },
  description:
    "Analyze performance, SEO, accessibility, and conversion issues in one report. Each issue includes a specific fix.",
  keywords: [
    "website audit",
    "SEO audit",
    "performance audit",
    "accessibility audit",
    "Core Web Vitals",
    "website analysis",
  ],
  authors: [{ name: "AuditPro" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "AuditPro",
    title: "AuditPro — Technical Website Diagnostics",
    description:
      "Analyze performance, SEO, accessibility, and conversion issues in one report.",
  },
  twitter: {
    card: "summary_large_image",
    title: "AuditPro — Technical Website Diagnostics",
    description:
      "Analyze performance, SEO, accessibility, and conversion issues in one report.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: "AuditPro",
              description:
                "Technical website diagnostics — performance, SEO, accessibility, and conversion analysis.",
              applicationCategory: "BusinessApplication",
              operatingSystem: "Web",
              offers: {
                "@type": "Offer",
                price: "0",
                priceCurrency: "USD",
              },
            }),
          }}
        />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
