import type { Metadata } from "next";
import "../globals.css";
import { Intro } from "@/components/Intro";
import { CustomScrollbar } from "@/components/CustomScrollbar";
import { CustomCursor } from "@/components/CustomCursor";
import { SmoothScroll } from "@/components/SmoothScroll";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";
import { CartProvider } from "@/components/CartContext";
import { CartDrawer } from "@/components/CartDrawer";
import { getCatalog, getBundles } from "@/lib/db";
import { getOfficialEurMdlRate } from "@/lib/bnmRate";

export const metadata: Metadata = {
  title: "Luxe Event Agency | Elevate Your Brand",
  description: "Creating unforgettable premium events and powerful brand promotion.",
};

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}>) {
  const resolvedParams = await params;
  const lang = (['en', 'ro', 'ru'].includes(resolvedParams.lang)
    ? resolvedParams.lang
    : 'ru') as 'en' | 'ro' | 'ru';

  const [catalog, bundles, bnm] = await Promise.all([
    getCatalog(),
    getBundles(),
    getOfficialEurMdlRate(),
  ]);

  return (
    <html lang={lang}>
      <body>
        <CartProvider
          lang={lang}
          initialItems={catalog.items || []}
          initialBundles={bundles || []}
          initialBnmRate={bnm.rate}
          initialBnmDate={bnm.date}
        >
          <AnalyticsTracker />
          <SmoothScroll />
          <CustomCursor />
          <Intro />
          <CustomScrollbar />
          {children}
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
