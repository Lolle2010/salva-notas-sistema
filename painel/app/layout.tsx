import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Salva-Notas",
  description: "Painel da Salva-Notas",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Salva-Notas", statusBarStyle: "default" },
  icons: { apple: "/apple-touch-icon.png", icon: "/icone-192.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#5b3fd1",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
