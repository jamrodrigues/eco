"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { brandConfig } from "@/config/brand.config"
import { getCurrentCustomer, getSessionToken, logoutCustomer } from "@/lib/auth"
import { getCartIfExists, onCartUpdated } from "@/lib/cart"
import MaterialIcon from "./MaterialIcon"
import SmartImage from "./SmartImage"

function SearchField({
  initialQuery,
  variant,
}: {
  initialQuery: string
  variant: "desktop" | "mobile"
}) {
  if (variant === "desktop") {
    return (
      <form action="/busca" method="get" role="search" className="flex bg-white rounded-sm overflow-hidden">
        <input
          key={initialQuery}
          name="q"
          type="search"
          defaultValue={initialQuery}
          placeholder="Buscar produtos, marcas e muito mais"
          aria-label="Buscar produtos"
          className="flex-1 min-h-11 px-4 py-2 text-ink text-sm placeholder:text-placeholder focus-visible:outline-link focus-visible:outline-offset-[-3px]"
        />
        <button type="submit" className="bg-action hover:bg-action-hover px-5 min-w-11 text-white flex items-center justify-center shrink-0" aria-label="Buscar">
          <MaterialIcon name="search" className="text-xl" />
        </button>
      </form>
    )
  }
  return (
    <form action="/busca" method="get" role="search" className="flex-1 min-w-0 flex items-center rounded-full px-3 min-h-11 bg-white">
      <MaterialIcon name="search" className="text-xl mr-2 text-muted" />
      <input
        key={initialQuery}
        name="q"
        type="search"
        defaultValue={initialQuery}
        placeholder={`Buscar na ${brandConfig.storeName}`}
        aria-label="Buscar produtos"
        className="flex-1 min-w-0 bg-transparent text-sm text-ink placeholder:text-placeholder rounded-full focus-visible:outline-link focus-visible:outline-offset-[-3px]"
      />
    </form>
  )
}

function SearchFieldFromParams({ variant }: { variant: "desktop" | "mobile" }) {
  const initialQuery = useSearchParams().get("q") ?? ""
  return <SearchField initialQuery={initialQuery} variant={variant} />
}

function HeaderSearch({ variant }: { variant: "desktop" | "mobile" }) {
  return (
    <Suspense fallback={<SearchField initialQuery="" variant={variant} />}>
      <SearchFieldFromParams variant={variant} />
    </Suspense>
  )
}

export default function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [customerName, setCustomerName] = useState<string | null>(null)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [cartCount, setCartCount] = useState(0)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener("scroll", onScroll)
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    if (!getSessionToken()) return
    getCurrentCustomer().then((customer) => {
      if (customer) setCustomerName(customer.first_name || customer.email)
    })
  }, [])

  useEffect(() => {
    const refreshCartCount = () => {
      getCartIfExists().then((cart) => {
        setCartCount(cart ? cart.items.reduce((sum, item) => sum + item.quantity, 0) : 0)
      })
    }
    refreshCartCount()
    return onCartUpdated(refreshCartCount)
  }, [])

  return (
    <header className="sticky top-0 z-50">
      {/* Desktop: 119px (34px top bar + 85px main bar) */}
      <div className="on-brand hidden md:block bg-header-gradient text-white h-header">
        <div className="h-headerTopBar max-w-container mx-auto flex items-center justify-end gap-4 px-4 text-xs">
          {customerName ? (
            <div
              className="relative"
              onMouseEnter={() => setAccountMenuOpen(true)}
              onMouseLeave={() => setAccountMenuOpen(false)}
            >
              <button
                onClick={() => setAccountMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 min-h-8 hover:underline font-semibold"
              >
                <MaterialIcon name="account_circle" className="text-[18px] leading-none" />
                {customerName}
              </button>
              {accountMenuOpen && (
                <div className="absolute right-0 top-full w-40 bg-white text-ink rounded shadow-lg border border-black/[.09] py-1 z-50">
                  <Link
                    href="/conta"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block px-3 py-3 text-sm hover:bg-black/[.03]"
                  >
                    Minha conta
                  </Link>
                  <button
                    onClick={() => {
                      logoutCustomer()
                      setAccountMenuOpen(false)
                      window.location.href = "/"
                    }}
                    className="block w-full text-left px-3 py-3 text-sm hover:bg-black/[.03] text-danger"
                  >
                    Sair
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link href="/login" className="inline-flex items-center min-h-8 hover:underline font-semibold">
              Entrar
            </Link>
          )}
        </div>
        <div className="h-headerMainBar max-w-container mx-auto flex items-center gap-6 px-4">
          <Link href="/" className="flex items-center shrink-0 min-h-11">
            {brandConfig.logoImagePath ? (
              <SmartImage
                src={brandConfig.logoImagePath}
                alt={brandConfig.storeName}
                width={192}
                height={64}
                priority
                sizes="192px"
                className="h-16 w-auto object-contain"
              />
            ) : (
              <span className="text-2xl font-extrabold tracking-tight">
                {brandConfig.storeName}
              </span>
            )}
          </Link>
          <div className="flex-1 max-w-[840px]">
            <HeaderSearch variant="desktop" />
          </div>
          <Link
            href="/cart"
            aria-label={cartCount > 0 ? `Carrinho, ${cartCount} ${cartCount === 1 ? "item" : "itens"}` : "Carrinho"}
            className="relative shrink-0 w-11 h-11 flex items-center justify-center"
          >
            <MaterialIcon name="shopping_cart" className="text-2xl" />
            {cartCount > 0 && (
              <span aria-hidden="true" className="absolute top-0 right-0 bg-danger text-white text-xs font-bold leading-none rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Mobile: compact bar, sempre no gradiente da marca (nao fica branco no scroll) */}
      <div
        className={`on-brand md:hidden flex items-center gap-1 px-1 py-1 bg-header-gradient text-white transition-shadow ${
          scrolled ? "shadow-sm" : ""
        }`}
      >
        <Link href="/" className="shrink-0 w-11 h-11 flex items-center justify-center" aria-label={`Ir para a página inicial da ${brandConfig.storeName}`}>
          <MaterialIcon name="home" className="text-2xl" />
        </Link>
        <HeaderSearch variant="mobile" />
        <Link
          href="/cart"
          aria-label={cartCount > 0 ? `Carrinho, ${cartCount} ${cartCount === 1 ? "item" : "itens"}` : "Carrinho"}
          className="relative shrink-0 w-11 h-11 flex items-center justify-center"
        >
          <MaterialIcon name="shopping_cart" className="text-2xl" />
          {cartCount > 0 && (
            <span aria-hidden="true" className="absolute top-0.5 right-0 bg-danger text-white text-xs font-bold leading-none rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          )}
        </Link>
        <Link
          href="/institucional/central-de-ajuda"
          aria-label="Central de ajuda"
          className="shrink-0 w-11 h-11 flex items-center justify-center"
        >
          <MaterialIcon name="help" className="text-2xl" />
        </Link>
      </div>
    </header>
  )
}
