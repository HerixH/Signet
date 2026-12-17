import type { Metadata, Viewport } from "next";
import { Archivo_Black, Manrope } from "next/font/google";
import Script from "next/script";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Providers } from "@/components/providers";
import { SiteLoader } from "@/components/site-loader";
import { TabBar } from "@/components/tab-bar";
import "./globals.css";

const display = Archivo_Black({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-archivo",
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: "Signet",
  description: "USDC spending mandates for AI agents. Settle under the line, hold for a person, deny the rest. Built for Arc.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f6f7f2",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="light" suppressHydrationWarning>
      <body className={`${display.variable} ${sans.variable} font-sans antialiased`}>
        <Script id="signet-extension-errors" strategy="beforeInteractive">
          {`window.addEventListener("error",function(event){var error=event.error||{};var file=event.filename||"";var stack=error.stack||"";var message=error.message||event.message||"";if(file.indexOf("chrome-extension://")===0||stack.indexOf("chrome-extension://")!==-1||stack.indexOf("requestRelay.js")!==-1||message.indexOf("websocket error")===0){event.preventDefault();event.stopImmediatePropagation();}},true);window.addEventListener("unhandledrejection",function(event){var reason=event.reason||{};var stack=reason.stack||"";var message=reason.message||String(event.reason||"");if(stack.indexOf("chrome-extension://")!==-1||stack.indexOf("requestRelay.js")!==-1||message.indexOf("websocket error")===0){event.preventDefault();event.stopImmediatePropagation();}},true);`}
        </Script>
        <div className="pointer-events-none fixed inset-0 -z-10 bg-[#0b0d0a]" />
        <div className="glow pointer-events-none fixed inset-0 -z-10" />
        <div className="dotfield pointer-events-none fixed inset-0 -z-10" />
        <div className="vignette pointer-events-none fixed inset-0 -z-10" />
        <div className="page-mark pointer-events-none fixed inset-0 -z-10 flex items-center justify-center" aria-hidden="true">
          <img src="/brand/mark-links.svg" alt="" className="h-[min(46vh,24rem)] w-auto select-none" />
        </div>
        <SiteLoader />
        <Providers>
          <div className="relative z-10 flex min-h-dvh flex-col pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:min-h-screen md:pb-0">
            <Header />
            <div className="flex-1">{children}</div>
            <Footer />
            <TabBar />
          </div>
        </Providers>
      </body>
    </html>
  );
}
