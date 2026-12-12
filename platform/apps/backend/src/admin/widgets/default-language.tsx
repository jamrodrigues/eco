import { defineWidgetConfig } from "@medusajs/admin-sdk"
import {
  DEFAULT_LANGUAGE,
  buildLanguageCookie,
  needsDefaultLanguage,
} from "../lib/default-language"

/**
 * Faz o admin abrir em pt-BR para quem nunca escolheu idioma. O servidor nao
 * consegue setar o cookie (o Medusa serve /app antes dos middlewares do projeto),
 * entao isto roda no carregamento do bundle do admin. Quem trocou de idioma no
 * Perfil tem cookie/localStorage "lng" e nao e tocado.
 */
function applyDefaultLanguage() {
  if (typeof window === "undefined") return
  try {
    const stored = window.localStorage.getItem("lng")
    if (!needsDefaultLanguage({ cookie: document.cookie, stored })) return
    window.localStorage.setItem("lng", DEFAULT_LANGUAGE)
    document.cookie = buildLanguageCookie(window.location.protocol === "https:")
    // Recarrega uma unica vez (guarda em sessionStorage evita loop sem cookies).
    if (!window.sessionStorage.getItem("lng-default-applied")) {
      window.sessionStorage.setItem("lng-default-applied", "1")
      window.location.reload()
    }
  } catch {
    // storage bloqueado: segue em ingles, sem quebrar o admin.
  }
}

applyDefaultLanguage()

// Widget vazio: existe so para o modulo ser carregado junto com o bundle.
const DefaultLanguageWidget = () => null

export const config = defineWidgetConfig({
  zone: "product.list.before",
})

export default DefaultLanguageWidget
