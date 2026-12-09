import "./globals.css";

export const metadata = {
  title: "eFootball Card Creator",
  description: "Create your own eFootball cards",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}