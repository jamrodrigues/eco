"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import Header from "@/components/Header"
import BottomNav from "@/components/BottomNav"
import MaterialIcon from "@/components/MaterialIcon"
import ErrorBox from "@/components/auth/ErrorBox"
import Toast, { useToast } from "@/components/conta/Toast"
import ProfileSection from "@/components/conta/ProfileSection"
import PasswordSection from "@/components/conta/PasswordSection"
import AddressSection from "@/components/conta/AddressSection"
import OrdersSection from "@/components/conta/OrdersSection"
import CoinsSection from "@/components/conta/CoinsSection"
import { OPEN_COOKIE_BANNER_EVENT } from "@/components/CookieConsentBanner"
import { brandConfig } from "@/config/brand.config"
import {
  getCurrentCustomer,
  getSessionToken,
  logoutCustomer,
  type CurrentCustomer,
} from "@/lib/auth"
import { listMyOrders, type MyOrder } from "@/lib/orders"
import { listMyAddresses, type CustomerAddress } from "@/lib/addresses"
import { getMyCoins, type MyCoins } from "@/lib/coins"
import { friendlyError } from "@/lib/errors"

type Tab = "perfil" | "enderecos" | "senha" | "privacidade" | "pedidos" | "moedas"

const NAV: { key: Tab; label: string; group: string }[] = [
  { key: "perfil", label: "Perfil", group: "Minha conta" },
  { key: "enderecos", label: "Endereços", group: "Minha conta" },
  { key: "senha", label: "Trocar senha", group: "Minha conta" },
  { key: "privacidade", label: "Privacidade", group: "Minha conta" },
  { key: "pedidos", label: "Minhas compras", group: "Compras" },
  { key: "moedas", label: "Minhas moedas", group: "Moedas" },
]
const TAB_KEYS = NAV.map((n) => n.key) as string[]
const GROUPS = ["Minha conta", "Compras", "Moedas"]

export default function ContaPage() {
  return (
    <Suspense fallback={null}>
      <ContaContent />
    </Suspense>
  )
}

function ContaContent() {
  const router = useRouter()
  const initialTab = useSearchParams().get("tab")
  const [loading, setLoading] = useState(true)
  const [customer, setCustomer] = useState<CurrentCustomer | null>(null)
  const [token, setToken] = useState<string | null>(null)
  // A conta abre em Perfil (primeira posição), salvo ?tab= explícito.
  const [tab, setTab] = useState<Tab>(
    initialTab && TAB_KEYS.includes(initialTab) ? (initialTab as Tab) : "perfil"
  )
  const [error, setError] = useState<string | null>(null)
  const [orders, setOrders] = useState<MyOrder[]>([])
  const [addresses, setAddresses] = useState<CustomerAddress[]>([])
  const [coins, setCoins] = useState<MyCoins | null>(null)
  const toast = useToast()

  useEffect(() => {
    const t = getSessionToken()
    if (!t) {
      queueMicrotask(() => setLoading(false))
      return
    }
    queueMicrotask(() => setToken(t))
    ;(async () => {
      try {
        const [me, myOrders, myAddresses, myCoins] = await Promise.all([
          getCurrentCustomer(),
          listMyOrders(t),
          listMyAddresses(t),
          getMyCoins(t),
        ])
        setCustomer(me)
        setOrders(myOrders)
        setAddresses(myAddresses)
        setCoins(myCoins)
      } catch (e) {
        setError(friendlyError(e, "Não foi possível carregar sua conta."))
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  if (loading) {
    return (
      <>
        <Header />
        <section className="w-full max-w-container mx-auto px-4 py-16 mb-20 min-h-[50vh]">
          <div className="shimmer h-8 w-48 rounded mb-4" />
          <div className="shimmer h-40 w-full rounded" />
        </section>
        <BottomNav />
      </>
    )
  }

  if (!customer || !token) {
    return (
      <>
        <Header />
        <section className="w-full max-w-container mx-auto px-4 py-16 mb-20 md:mb-10 min-h-[50vh] flex flex-col items-center justify-center text-center">
          <MaterialIcon name="person" className="text-5xl mb-4 text-textSecondary" />
          <h1 className="text-xl font-bold text-ink mb-2">Você ainda não entrou</h1>
          <p className="text-textSecondary text-sm mb-4">
            Entre na sua conta para ver pedidos, moedas e endereços salvos.
          </p>
          {error && <ErrorBox>{error}</ErrorBox>}
          <Link
            href="/login?next=/conta"
            className="inline-flex items-center min-h-11 px-6 bg-action hover:bg-action-hover text-white rounded font-semibold"
          >
            Entrar
          </Link>
        </section>
        <BottomNav />
      </>
    )
  }

  const displayName = customer.first_name || customer.email
  const initial = displayName.charAt(0).toUpperCase()
  const logout = () => {
    logoutCustomer()
    router.push("/")
  }

  return (
    <>
      <Header />
      <section className="w-full max-w-container mx-auto px-4 py-6 mb-20 md:mb-10">
        {error && (
          <div className="mb-4">
            <ErrorBox>{error}</ErrorBox>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-6 items-start">
          {/* Sidebar (desktop) */}
          <aside className="hidden md:block w-60 shrink-0 sticky top-[140px]">
            <div className="flex items-center gap-3 mb-4 pb-4 border-b border-black/[.09]">
              <div className="w-12 h-12 rounded-full bg-action text-white flex items-center justify-center font-bold text-lg shrink-0">
                {initial}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{displayName}</p>
                <button type="button" onClick={() => setTab("perfil")} className="text-xs text-link underline min-h-6">
                  Editar perfil
                </button>
              </div>
            </div>
            {GROUPS.map((g) => (
              <nav key={g} aria-label={g} className="mb-4">
                <p className="text-xs uppercase tracking-wide text-textSecondary font-semibold mb-1 px-1">{g}</p>
                {NAV.filter((n) => n.group === g).map((n) => (
                  <button
                    key={n.key}
                    type="button"
                    onClick={() => setTab(n.key)}
                    aria-current={tab === n.key ? "page" : undefined}
                    className={`block w-full text-left px-3 min-h-11 rounded text-sm ${
                      tab === n.key ? "bg-action/10 text-action font-semibold" : "text-ink hover:bg-black/[.04]"
                    }`}
                  >
                    {n.label}
                  </button>
                ))}
              </nav>
            ))}
            <button type="button" onClick={logout} className="block w-full text-left px-3 min-h-11 rounded text-sm font-semibold text-danger hover:bg-black/[.04]">
              Sair
            </button>
          </aside>

          {/* Cabeçalho + abas (celular) */}
          <div className="md:hidden w-full">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-ink mb-1 truncate">Olá, {displayName}</h1>
                <p className="text-textSecondary text-sm truncate">{customer.email}</p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="shrink-0 min-h-11 px-3 text-sm font-semibold text-danger border border-black/[.15] rounded"
              >
                Sair
              </button>
            </div>
            {/* flex-wrap: as abas quebram em 2 linhas em vez de cortar ou rolar */}
            <div className="flex flex-wrap gap-x-1 mb-5 border-b border-black/[.09]">
              {NAV.map((n) => (
                <button
                  key={n.key}
                  type="button"
                  onClick={() => setTab(n.key)}
                  aria-current={tab === n.key ? "page" : undefined}
                  className={`px-3 min-h-11 text-sm font-semibold border-b-2 -mb-px whitespace-nowrap ${
                    tab === n.key ? "border-link text-link" : "border-transparent text-textSecondary"
                  }`}
                >
                  {n.label}
                </button>
              ))}
            </div>
          </div>

          <section aria-label="Conteúdo da conta" className="flex-1 min-w-0 w-full bg-surface border border-black/[.09] rounded p-4 md:p-6 min-h-[420px]">
            {tab === "perfil" && (
              <ProfileSection customer={customer} token={token} onSaved={setCustomer} onToast={toast.show} />
            )}
            {tab === "enderecos" && (
              <AddressSection
                customer={customer}
                token={token}
                addresses={addresses}
                onChange={setAddresses}
                onToast={toast.show}
              />
            )}
            {tab === "senha" && <PasswordSection token={token} onToast={toast.show} />}
            {tab === "privacidade" && (
              <div className="max-w-xl">
                <h2 className="font-bold text-lg text-ink mb-1">Privacidade</h2>
                <p className="text-sm text-textSecondary mb-5">Como tratamos seus dados e o que você pode controlar.</p>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_BANNER_EVENT))}
                  className="min-h-11 px-5 border border-fieldBorder rounded font-semibold text-sm text-ink mb-4"
                >
                  Preferências de cookies
                </button>
                <p className="text-sm text-ink">
                  Leia a{" "}
                  <Link href="/institucional/privacidade" className="text-link underline font-semibold">
                    Política de Privacidade
                  </Link>
                  . Para pedir acesso, correção ou exclusão dos seus dados, fale com a gente
                  {brandConfig.supportEmail ? (
                    <>
                      {" "}em{" "}
                      <a href={`mailto:${brandConfig.supportEmail}`} className="text-link underline font-semibold">
                        {brandConfig.supportEmail}
                      </a>
                    </>
                  ) : null}
                  .
                </p>
              </div>
            )}
            {tab === "pedidos" && <OrdersSection orders={orders} />}
            {tab === "moedas" &&
              (coins ? (
                <CoinsSection coins={coins} />
              ) : (
                <p className="text-sm text-textSecondary">Não foi possível carregar suas moedas agora.</p>
              ))}
          </section>
        </div>
      </section>
      <Toast message={toast.message} />
      <BottomNav />
    </>
  )
}
