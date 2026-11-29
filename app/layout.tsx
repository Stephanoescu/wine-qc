import type { Metadata, Viewport } from "next";
import { ProveedorSesion } from "@/components/sesion/ProveedorSesion";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "VitiControl-IE | Viña D' Los Campos",
  description: "Control de calidad del proceso vitivinícola: Recepción y Trituración",
  applicationName: "VitiControl-IE",
};

export const viewport: Viewport = {
  themeColor: "#11294c",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className={`${inter.className} bg-slate-50 text-marine min-h-screen antialiased selection:bg-gold/30 selection:text-marine-dark`}>
        <ProveedorSesion>{children}</ProveedorSesion>
      </body>
    </html>
  );
}
