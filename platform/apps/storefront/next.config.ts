import type { NextConfig } from "next"
import { allowedImageHosts } from "./src/lib/image-hosts"

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    // Imagens de produto/banner raramente mudam; cache de 1 dia no otimizador.
    minimumCacheTTL: 86400,
    remotePatterns: allowedImageHosts().map((h) => ({
      protocol: h.protocol,
      hostname: h.hostname,
      ...(h.port ? { port: h.port } : {}),
      pathname: "/static/**",
    })),
  },
}

export default nextConfig
