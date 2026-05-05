import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Outreach OS | Revenue Intelligence",
  description: "A frontend command center for the Outreach OS revenue intelligence engine."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
