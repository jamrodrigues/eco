"use client"

import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import type { Banner } from "@/lib/medusa"
import SmartImage from "./SmartImage"

const AUTOPLAY_MS = 5000

// Defesa para dados antigos: so caminho interno ("/x", nunca "//x") ou https://.
// Rejeita "\\" e controle (o navegador normaliza "/\\x" e "/<tab>/x" para "//x").
// Mesma regra de backend/src/modules/banners/validate.ts (isSafeRef): manter iguais.
function isSafeLink(link: string | null): link is string {
  if (!link || /[\\\u0000-\u001f\u007f]/.test(link)) return false
  return (link.startsWith("/") && link[1] !== "/") || link.startsWith("https://")
}

export default function HeroCarousel({ slides }: { slides: Banner[] }) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const [hovering, setHovering] = useState(false)
  const [touching, setTouching] = useState(false)
  const [tabHidden, setTabHidden] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  const count = slides.length
  const multiple = count > 1

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)")
    const update = () => setReducedMotion(query.matches)
    update()
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])

  useEffect(() => {
    const update = () => setTabHidden(document.hidden)
    update()
    document.addEventListener("visibilitychange", update)
    return () => document.removeEventListener("visibilitychange", update)
  }, [])

  const goTo = useCallback(
    (target: number) => {
      const el = scrollerRef.current
      if (!el) return
      el.scrollTo({
        left: target * el.clientWidth,
        behavior: reducedMotion ? "auto" : "smooth",
      })
    },
    [reducedMotion]
  )

  const handleScroll = () => {
    const el = scrollerRef.current
    if (!el || !el.clientWidth) return
    const next = Math.round(el.scrollLeft / el.clientWidth)
    setIndex((current) => (current === next ? current : Math.min(Math.max(next, 0), count - 1)))
  }

  // Resize/rotacao: realinha o scroll ao slide atual (senao o snap cai no vizinho).
  const indexRef = useRef(0)
  useEffect(() => {
    indexRef.current = index
  }, [index])
  useEffect(() => {
    const el = scrollerRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => {
      el.scrollLeft = indexRef.current * el.clientWidth
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Um timer por slide: qualquer mudanca de indice (autoplay, swipe, clique nos
  // pontinhos) reinicia a contagem dos 5 s. Pausa: mouse em cima, dedo na tela,
  // aba oculta. Desligado com prefers-reduced-motion.
  const autoplay = multiple && !reducedMotion && !hovering && !touching && !tabHidden
  useEffect(() => {
    if (!autoplay) return
    const timer = window.setTimeout(() => goTo((index + 1) % count), AUTOPLAY_MS)
    return () => window.clearTimeout(timer)
  }, [autoplay, index, count, goTo])

  return (
    <div
      className="relative shrink-0 w-full aspect-[375/180] md:w-[796px] md:h-[235px] md:aspect-auto md:rounded overflow-hidden bg-gradient-to-br from-action to-brand"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovering(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHovering(false)}
      onTouchStart={() => setTouching(true)}
      onTouchEnd={() => setTouching(false)}
      onTouchCancel={() => setTouching(false)}
      role="region"
      aria-roledescription="carrossel"
      aria-label="Banners promocionais"
    >
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="flex h-full w-full overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, i) => {
          const content = (
            <>
              {slide.image_url_mobile ? (
                // Arte diferente por tela: next/image nao faz direcao de arte, entao <picture> comum.
                <picture>
                  <source media="(max-width: 767px)" srcSet={slide.image_url_mobile} />
                  <img
                    src={slide.image_url}
                    alt={slide.alt}
                    className="absolute inset-0 h-full w-full object-cover"
                    {...(i === 0
                      ? { fetchPriority: "high" as const }
                      : { loading: "lazy" as const })}
                  />
                </picture>
              ) : (
                <SmartImage
                  src={slide.image_url}
                  alt={slide.alt}
                  fill
                  priority={i === 0}
                  sizes="(max-width: 767px) 100vw, 796px"
                  className="object-cover"
                />
              )}
              {slide.title && (
                <>
                  <div className="absolute inset-0 bg-black/40" />
                  <div className="absolute inset-0 flex items-center justify-center text-white font-bold text-lg md:text-2xl px-6 text-center [text-shadow:0_1px_3px_rgba(0,0,0,.6)]">
                    {slide.title}
                  </div>
                </>
              )}
            </>
          )
          const slideClass = "relative block h-full w-full shrink-0 snap-start"
          return isSafeLink(slide.link) ? (
            <Link key={slide.id} href={slide.link} className={slideClass}>
              {content}
            </Link>
          ) : (
            <div key={slide.id} className={slideClass}>
              {content}
            </div>
          )
        })}
      </div>

      {multiple && (
        <div className="absolute bottom-1 left-0 right-0 flex justify-center">
          {slides.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`Ir para o banner ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
              onClick={() => goTo(i)}
              className="p-2.5"
            >
              <span
                className={`block w-1.5 h-1.5 rounded-full ${
                  i === index ? "bg-white ring-1 ring-black/30" : "bg-white/60 ring-1 ring-black/30"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
