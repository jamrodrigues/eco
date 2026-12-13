/**
 * Hosts de imagem que o next/image pode otimizar (AVIF/WebP + srcset).
 * Usado pelo next.config.ts (remotePatterns) e pelo componente SmartImage
 * (decide entre next/image e <img> comum). Uploads do admin ficam em
 * `<backend>/static/...`; caminhos internos ("/images/...") sao da propria loja.
 */
const PRODUCTION_BACKEND = "https://api.vruumoto.com.br"

export type ImageHost = { protocol: "http" | "https"; hostname: string; port: string }

function parseHost(raw: string | undefined): ImageHost | null {
  if (!raw) return null
  try {
    const u = new URL(raw)
    const protocol = u.protocol === "http:" ? "http" : u.protocol === "https:" ? "https" : null
    if (!protocol) return null
    return { protocol, hostname: u.hostname, port: u.port }
  } catch {
    return null
  }
}

export function allowedImageHosts(backendUrl = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL): ImageHost[] {
  const hosts = [parseHost(PRODUCTION_BACKEND), parseHost(backendUrl)].filter(
    (h): h is ImageHost => h !== null
  )
  // sem duplicatas
  return hosts.filter(
    (h, i) => hosts.findIndex((o) => o.protocol === h.protocol && o.hostname === h.hostname && o.port === h.port) === i
  )
}

/** Caminho interno da loja ("/x", nunca "//x") ou URL de um host permitido em /static/. */
export function isOptimizableImage(src: string, hosts: ImageHost[] = allowedImageHosts()): boolean {
  if (!src) return false
  if (src.startsWith("/")) return !src.startsWith("//") && !/[\\\u0000-\u001f\u007f]/.test(src)
  const host = parseHost(src)
  if (!host) return false
  const { pathname } = new URL(src)
  return (
    pathname.startsWith("/static/") &&
    hosts.some((h) => h.protocol === host.protocol && h.hostname === host.hostname && h.port === host.port)
  )
}
