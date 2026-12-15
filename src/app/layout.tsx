import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Mountain Cross 2027 · Vallée-Jonction",
    template: "%s · Mountain Cross 2027",
  },
  description:
    "33e Mountain Cross, course motorisée sur neige. Samedi 13 mars 2027, Club de Ski Beauce, Vallée-Jonction.",
  applicationName: "Mountain Cross",
};

export const viewport: Viewport = {
  themeColor: "#060a13",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr-CA" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
