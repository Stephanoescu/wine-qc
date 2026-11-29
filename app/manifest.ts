import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VitiControl-IE · Viña D' Los Campos",
    short_name: "VitiControl-IE",
    description: "Modelo de control de calidad del proceso vitivinícola: Recepción y Trituración",
    start_url: "/inicio",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#11294c",
    lang: "es-PE",
    icons: [{ src: "/images/logo.png", sizes: "any", type: "image/png" }],
  };
}
