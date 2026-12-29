import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VYK Plan — Finanças & Casamento",
    short_name: "vyk",
    description: "Controle financeiro pessoal minimalista e planejamento do casamento para Yuri & Vithória",
    start_url: "/",
    display: "standalone",
    background_color: "#0b1a2e",
    theme_color: "#003865",
    // Ao trocar a imagem, aumente o número: o celular guarda a antiga pelo endereço
    icons: [
      { src: "/icon.svg?v=2", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png?v=2", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
