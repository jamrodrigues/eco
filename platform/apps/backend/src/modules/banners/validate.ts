/**
 * Validacao do body de POST/PUT /admin/banners. Logica pura.
 * mode "create": image_url e alt obrigatorios.
 * mode "update": so valida os campos presentes no body (atualizacao parcial).
 */
export type BannerPatch = {
  image_url?: string
  image_url_mobile?: string | null
  alt?: string
  title?: string | null
  link?: string | null
  sort_order?: number
  active?: boolean
  starts_at?: Date | null
  ends_at?: Date | null
}

export type BannerValidation =
  | { ok: true; data: BannerPatch }
  | { ok: false; message: string }

const IMAGE_MESSAGE =
  'image_url deve começar com "/" (arquivo em /images/ do storefront) ou com "https://".'

const IMAGE_MOBILE_MESSAGE =
  'image_url_mobile deve começar com "/" (arquivo em /images/ do storefront) ou com "https://".'

const LINK_MESSAGE =
  'link deve começar com "/" (caminho interno, nunca "//") ou com "https://".'

// Caminho interno ("/x", nunca "//x") ou https://. Rejeita "\\" e caracteres de
// controle: o navegador os normaliza ("/\\x", "/<tab>/x" viram "//x").
// Mesma regra em storefront/src/components/HeroCarousel.tsx (isSafeLink): manter iguais.
function isSafeRef(raw: string): boolean {
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return false
  if ((raw.startsWith("/") && raw[1] !== "/") || raw.startsWith("https://")) return true
  // Teste local do upload (backend em http://localhost:9000): nunca em producao.
  return process.env.NODE_ENV !== "production" && /^http:\/\/localhost(:\d+)?\//.test(raw)
}

function isPresent(body: Record<string, unknown>, key: string): boolean {
  return key in body && body[key] !== undefined
}

function optionalText(value: unknown, key: string): { ok: true; value: string | null } | { ok: false; message: string } {
  if (value === null || value === "") return { ok: true, value: null }
  if (typeof value !== "string") return { ok: false, message: `${key} deve ser texto.` }
  return { ok: true, value: value.trim() || null }
}

function optionalDate(value: unknown, key: string): { ok: true; value: Date | null } | { ok: false; message: string } {
  if (value === null || value === "") return { ok: true, value: null }
  if (typeof value !== "string" && !(value instanceof Date)) {
    return { ok: false, message: `${key} inválido.` }
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return { ok: false, message: `${key} inválido.` }
  return { ok: true, value: date }
}

export function parseBannerInput(input: unknown, mode: "create" | "update"): BannerValidation {
  const body = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
  const data: BannerPatch = {}

  if (mode === "create" || isPresent(body, "image_url")) {
    const raw = typeof body.image_url === "string" ? body.image_url.trim() : ""
    if (!raw) return { ok: false, message: "image_url é obrigatório." }
    if (!isSafeRef(raw)) {
      return { ok: false, message: IMAGE_MESSAGE }
    }
    data.image_url = raw
  }

  if (isPresent(body, "image_url_mobile")) {
    const value = body.image_url_mobile
    if (value === null || (typeof value === "string" && !value.trim())) {
      data.image_url_mobile = null
    } else if (typeof value !== "string") {
      return { ok: false, message: "image_url_mobile deve ser texto." }
    } else {
      const raw = value.trim()
      if (!isSafeRef(raw)) {
        return { ok: false, message: IMAGE_MOBILE_MESSAGE }
      }
      data.image_url_mobile = raw
    }
  }

  if (mode === "create" || isPresent(body, "alt")) {
    const raw = typeof body.alt === "string" ? body.alt.trim() : ""
    if (!raw) return { ok: false, message: "alt é obrigatório (texto alternativo da imagem)." }
    data.alt = raw
  }

  if (isPresent(body, "title")) {
    const r = optionalText(body.title, "title")
    if (!r.ok) return r
    data.title = r.value
  }

  if (isPresent(body, "link")) {
    const r = optionalText(body.link, "link")
    if (!r.ok) return r
    if (r.value !== null && !isSafeRef(r.value)) return { ok: false, message: LINK_MESSAGE }
    data.link = r.value
  }

  if (isPresent(body, "sort_order")) {
    if (typeof body.sort_order !== "number" || !Number.isInteger(body.sort_order)) {
      return { ok: false, message: "sort_order deve ser um número inteiro." }
    }
    data.sort_order = body.sort_order
  }

  if (isPresent(body, "active")) {
    if (typeof body.active !== "boolean") {
      return { ok: false, message: "active deve ser true ou false." }
    }
    data.active = body.active
  }

  if (isPresent(body, "starts_at")) {
    const r = optionalDate(body.starts_at, "starts_at")
    if (!r.ok) return r
    data.starts_at = r.value
  }

  if (isPresent(body, "ends_at")) {
    const r = optionalDate(body.ends_at, "ends_at")
    if (!r.ok) return r
    data.ends_at = r.value
  }

  return { ok: true, data }
}
