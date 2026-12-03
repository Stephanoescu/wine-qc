import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { MotorAvisos } from "@/components/maceracion/Avisos";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "VitiControl-IE | Viña D' Los Campos",
  description: "Modelo de control de calidad del proceso vitivinícola: Recepción y Trituración",
  applicationName: "VitiControl-IE",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className={`${inter.className} bg-slate-50 text-marine min-h-screen antialiased selection:bg-gold/30 selection:text-marine-dark`}>
        {children}
        <MotorAvisos />
      </body>
    </html>
  );
}
