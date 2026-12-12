/**
 * Idioma padrao do admin: pt-BR. Logica pura (sem DOM). O i18next do dashboard
 * detecta em ["cookie", "localStorage", "header"] com a chave "lng".
 */
export const DEFAULT_LANGUAGE = "ptBR"
const MAX_AGE_SECONDS = 31536000

export function readCookie(cookieString: string, name: string): string | null {
  for (const part of cookieString.split(";")) {
    const [key, ...rest] = part.trim().split("=")
    if (key === name) return rest.join("=") || null
  }
  return null
}

/** So define o idioma quando o usuario nunca escolheu (nem cookie nem localStorage). */
export function needsDefaultLanguage(input: {
  cookie: string
  stored: string | null
}): boolean {
  return !readCookie(input.cookie, "lng") && !input.stored
}

export function buildLanguageCookie(secure: boolean): string {
  return `lng=${DEFAULT_LANGUAGE}; Path=/; Max-Age=${MAX_AGE_SECONDS}; SameSite=Lax${
    secure ? "; Secure" : ""
  }`
}
