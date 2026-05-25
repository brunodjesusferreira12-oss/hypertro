import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaRegister } from "@/components/pwa-register";

export const metadata: Metadata = {
  title: {
    default: "Hypertro",
    template: "%s | Hypertro"
  },
  description: "Sistema de treinos, exercicios, metas e evolucao corporal.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Hypertro",
    statusBarStyle: "black-translucent"
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg"
  }
};

export const viewport: Viewport = {
  themeColor: "#7DE047",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="app-bg antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
