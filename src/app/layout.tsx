import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { ThemeProvider } from "../components/layout/theme-provider";
import { siteIsIndexable, siteName, siteUrl } from "./page-metadata";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: siteName, template: "%s | EFCC" },
  description: "Create custom football player cards in your browser with EFCC.",
  applicationName: siteName,
  robots: { index: siteIsIndexable, follow: siteIsIndexable },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={poppins.variable} suppressHydrationWarning>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
