"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

const STORAGE_KEY = "cookie_consent"

export const OPEN_COOKIE_BANNER_EVENT = "vruum:open-cookie-banner"

type Consent = {
  essential: true
  analytics: boolean
  decided_at: string
}

function readConsent(): Consent | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeConsent(analytics: boolean) {
  const consent: Consent = { essential: true, analytics, decided_at: new Date().toISOString() }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(consent))
  } catch {
    // localStorage indisponível — o banner volta a aparecer na próxima
    // visita, o que é um fallback seguro (nunca rastreia sem registro).
  }
}

/**
 * Banner de consentimento de cookies (LGPD): cookies essenciais sempre
 * ligados (o carrinho/sessão não funcionam sem eles), analytics/
 * marketing desligado por padrão — só liga se o visitante autorizar
 * explicitamente (opt-in, não opt-out). Hoje não existe nenhum script
 * de analytics real rodando (ver grep em `grep -ri "gtag\|analytics\|pixel"`)
 * — isto só grava a preferência pra quando essa funcionalidade existir.
 */
export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [analyticsChecked, setAnalyticsChecked] = useState(false)
  const [barOffset, setBarOffset] = useState(0)
  const pathname = usePathname()

  // Barras fixas do rodape (navegacao do celular, compra da PDP, total do
  // carrinho) marcam-se com data-bottom-bar: o banner sobe acima da mais alta
  // para nunca cobrir "Adicionar"/"Finalizar". Em telas >= md elas ficam
  // ocultas (altura 0) e o banner volta para o rodape.
  useEffect(() => {
    if (!visible) return
    let frame = 0
    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const heights = Array.from(document.querySelectorAll<HTMLElement>("[data-bottom-bar]")).map(
          (el) => (getComputedStyle(el).display === "none" ? 0 : el.getBoundingClientRect().height)
        )
        setBarOffset(Math.ceil(Math.max(0, ...heights)))
      })
    }
    measure()
    const mutation = new MutationObserver(measure)
    mutation.observe(document.body, { childList: true, subtree: true })
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure)
    document.querySelectorAll("[data-bottom-bar]").forEach((el) => resize?.observe(el))
    window.addEventListener("resize", measure)
    return () => {
      cancelAnimationFrame(frame)
      mutation.disconnect()
      resize?.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [visible, pathname])

  useEffect(() => {
    // Leitura de localStorage (sistema externo) só é possível no client,
    // por isso o efeito em vez de computar no render — SSR não tem acesso.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisible(!readConsent())
    // Permite reabrir as preferências (ex.: /conta -> Privacidade).
    const reopen = () => {
      const c = readConsent()
      setAnalyticsChecked(!!c?.analytics)
      setExpanded(true)
      setVisible(true)
    }
    window.addEventListener(OPEN_COOKIE_BANNER_EVENT, reopen)
    return () => window.removeEventListener(OPEN_COOKIE_BANNER_EVENT, reopen)
  }, [])

  if (!visible) return null

  function acceptAll() {
    writeConsent(true)
    setVisible(false)
  }

  function acceptEssentialOnly() {
    writeConsent(false)
    setVisible(false)
  }

  function saveCustom() {
    writeConsent(analyticsChecked)
    setVisible(false)
  }

  return (
    <div
      role="region"
      aria-label="Preferências de cookies"
      style={{ bottom: barOffset }}
      className="fixed left-0 right-0 z-[70] bg-white border-t border-black/[.12] shadow-[0_-2px_12px_rgba(0,0,0,0.12)] px-3 py-2.5 md:p-4 max-h-[70vh] overflow-y-auto"
    >
      <div className="max-w-container mx-auto md:flex md:items-center md:gap-6">
        <div className="md:flex-1">
          <p className="text-sm text-ink leading-5">
            Usamos cookies essenciais para a loja funcionar e, se você permitir, de análise.{" "}
            <Link
              href="/institucional/cookies"
              target="_blank"
              className="text-link underline whitespace-nowrap"
            >
              Política de Cookies
            </Link>
          </p>

          {expanded && (
            <div className="mt-2 space-y-1 text-sm">
              <label className="flex items-center gap-2 min-h-11 text-muted">
                <input type="checkbox" checked disabled className="h-5 w-5" />
                Cookies essenciais (sempre ativos)
              </label>
              <label className="flex items-center gap-2 min-h-11">
                <input
                  type="checkbox"
                  checked={analyticsChecked}
                  onChange={(e) => setAnalyticsChecked(e.target.checked)}
                  className="h-5 w-5 accent-action"
                />
                Cookies de analytics/marketing
              </label>
            </div>
          )}
        </div>

        <div className="mt-2 md:mt-0 grid grid-cols-3 gap-2 md:flex md:shrink-0">
          <button
            onClick={acceptAll}
            className="min-h-11 px-3 border-2 border-action text-link text-sm font-semibold rounded hover:bg-brand-50"
          >
            Aceitar
          </button>
          <button
            onClick={acceptEssentialOnly}
            className="min-h-11 px-2 border-2 border-action text-link text-sm font-semibold rounded hover:bg-brand-50"
          >
            Só essenciais
          </button>
          {expanded ? (
            <button
              onClick={saveCustom}
              className="min-h-11 px-3 bg-action hover:bg-action-hover text-white text-sm font-semibold rounded"
            >
              Salvar escolha
            </button>
          ) : (
            <button
              onClick={() => setExpanded(true)}
              className="min-h-11 px-3 text-sm font-semibold text-link underline"
            >
              Personalizar
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
