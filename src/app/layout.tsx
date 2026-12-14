import type { Metadata } from "next";
import { ThemeProvider } from "../components/layout/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "EFCC — eFootball Card Creator", template: "%s | EFCC" },
  description: "Create custom football player cards in your browser with EFCC.",
  applicationName: "EFCC — eFootball Card Creator",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
