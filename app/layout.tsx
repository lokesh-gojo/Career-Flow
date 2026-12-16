import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { PortalProvider } from "@/components/shared/portal-provider";
import { Navbar } from "@/components/shared/navbar";
import { Footer } from "@/components/shared/footer";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CareerFlow AI — Proof-of-Work Hiring & LMS Evaluation Platform",
  description:
    "Skills-focused 4-step proof-of-work hiring portal with fair rubrics, STAR cited video briefs, adaptive probing, and CareerFlow AI matching.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
        <PortalProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </PortalProvider>
      </body>
    </html>
  );
}
