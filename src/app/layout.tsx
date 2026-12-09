import type { Metadata } from "next";
import { ThemeProvider } from "../components/layout/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "EFCC | eFootball Card Creator",
  description: "eFootball Card Creator",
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
