"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import Header from "@/components/Header"
import VariantSwap from "@/components/VariantSwap"
import MaterialIcon from "@/components/MaterialIcon"
import NoPhoto from "@/components/NoPhoto"
import SmartImage from "@/components/SmartImage"
import { formatBRL } from "@/lib/medusa"
import { brandConfig } from "@/config/brand.config"
import { getSessionToken } from "@/lib/auth"
import { getMyCoins } from "@/lib/coins"
import { friendlyError } from "@/lib/errors"
import {
  type Cart,
  type BrPricing,
  getCartIfExists,
  updateLineItemQuantity,
  removeLineItem,
  addLineItem,
  applyBrDiscounts,
  linkCustomerToCart,
  trueAvailableCoins,
  alreadyRedeemedCoins,
} from "@/lib/cart"

const SELLER_NAME = "Vruumoto Oficial"

export default function CartPage() {
  const router = useRouter()
  const [cart, setCart] = useState<Cart | null | undefined>(undefined)
  const [pricing, setPricing] = useState<BrPricing | null>(null)
  const [coinsBalance, setCoinsBalance] = useState<number | null>(null)
  const [useCoins, setUseCoins] = useState(false)
  const [loading, setLoading] = useState(false)
  const [pricingError, setPricingError] = useState<string | null>(null)
  // Saldo de moedas: "loading" só até a primeira resposta; nunca fica preso.
  const [coinsState, setCoinsState] = useState<"loading" | "ready" | "guest" | "error">("loading")

  async function refreshPricingWith(coinsOn: boolean, balanceOverride?: number | null) {
    const fresh = await getCartIfExists()
    if (!fresh) return
    setCart(fresh)

    const balance = balanceOverride ?? coinsBalance
    try {
      const br = await applyBrDiscounts(fresh.id, {
        coins_to_redeem: coinsOn ? Math.min(450, trueAvailableCoins(fresh, balance)) : 0,
        is_pix_selected: false,
      })
      setPricing(br)
      setPricingError(null)
    } catch (err) {
      setPricing(null)
      setPricingError(friendlyError(err, "Não foi possível calcular os descontos agora."))
    }
  }

  // O saldo vem do cliente logado (mesmo livro-razão do checkout). Antes só
  // era buscado ao marcar "Moedas", então ficava em "..." para sempre.
  async function loadCoinsBalance(): Promise<number | null> {
    const token = getSessionToken()
    if (!token) {
      setCoinsState("guest")
      return null
    }
    try {
      const { coins_balance } = await getMyCoins(token)
      setCoinsBalance(coins_balance)
      setCoinsState("ready")
      return coins_balance
    } catch {
      setCoinsState("error")
      return null
    }
  }

  async function loadCart() {
    const c = await getCartIfExists()
    setCart(c)
    if (c && c.items.length > 0) {
      const balance = await loadCoinsBalance()
      const alreadyUsingCoins = alreadyRedeemedCoins(c) > 0 && balance !== null
      setUseCoins(alreadyUsingCoins)
      await refreshPricingWith(alreadyUsingCoins, balance)
    } else {
      setCoinsState("ready")
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carregamento inicial do carrinho, não deriva de props/estado
    loadCart()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleToggleCoins(next: boolean) {
    if (!cart) return
    setLoading(true)
    try {
      let balance = coinsBalance
      if (balance === null) balance = await loadCoinsBalance()
      if (balance === null) return
      // O backend só aplica moedas em carrinho com cliente vinculado.
      const token = getSessionToken()
      if (next && token) await linkCustomerToCart(cart.id, token)
      setUseCoins(next)
      await refreshPricingWith(next, balance)
    } finally {
      setLoading(false)
    }
  }

  async function handleQuantityChange(lineItemId: string, quantity: number) {
    if (!cart) return
    setLoading(true)
    try {
      await updateLineItemQuantity(cart.id, lineItemId, quantity)
      await refreshPricingWith(useCoins)
    } finally {
      setLoading(false)
    }
  }

  async function handleRemove(lineItemId: string) {
    if (!cart) return
    setLoading(true)
    try {
      await removeLineItem(cart.id, lineItemId)
      await refreshPricingWith(useCoins)
    } finally {
      setLoading(false)
    }
  }

  async function handleSwap(lineItemId: string, variantId: string, quantity: number) {
    if (!cart) return
    setLoading(true)
    try {
      await removeLineItem(cart.id, lineItemId)
      await addLineItem(cart.id, variantId, quantity)
      await refreshPricingWith(useCoins)
    } finally {
      setLoading(false)
    }
  }

  if (cart === undefined) {
    return (
      <>
        <Header />
        <div className="w-full max-w-container mx-auto px-4 py-10 text-muted">Carregando...</div>
      </>
    )
  }

  if (!cart || cart.items.length === 0) {
    return (
      <>
        <Header />
        <div className="w-full max-w-container mx-auto px-4 py-16 text-center">
          <p className="text-muted">Seu carrinho está vazio.</p>
          <Link href="/" className="text-link font-semibold mt-2 inline-block">
            Voltar às compras
          </Link>
        </div>
      </>
    )
  }

  const displayTotal = pricing?.total ?? cart.total
  const savings = pricing?.coins_discount ?? 0

  return (
    <>
      <Header />
      <div className="w-full max-w-container mx-auto px-4 py-6 pb-32">
        <h1 className="text-lg font-semibold mb-4">Carrinho</h1>

        <div className="bg-surface border border-black/[.09] rounded overflow-hidden">
          <div className="px-4 py-3 bg-neutral-100 border-b border-black/[.09] flex items-center gap-2 text-sm">
            <input type="checkbox" checked readOnly aria-label="Loja selecionada" className="h-5 w-5 accent-action" />
            {brandConfig.features.showOfficialBadge && (
              <span className="bg-danger text-white text-xs font-bold px-1.5 py-0.5 rounded">
                {brandConfig.officialBadgeLabel}
              </span>
            )}
            <span className="font-semibold">{SELLER_NAME}</span>
            <span className="text-muted flex items-center gap-1">
              | <MaterialIcon name="chat_bubble" className="text-xs" /> Conversar
            </span>
          </div>

          {cart.items.map((item) => (
            <div key={item.id} className="px-4 py-3 border-b border-black/[.06] last:border-0">
              <div className="flex items-start gap-3">
                <input type="checkbox" checked readOnly aria-label={`Selecionar ${item.title}`} className="mt-1 h-5 w-5 shrink-0 accent-action" />
                {item.thumbnail ? (
                  <div className="relative w-16 h-16 rounded overflow-hidden shrink-0">
                    <SmartImage src={item.thumbnail} alt="" fill sizes="64px" className="object-cover" />
                  </div>
                ) : (
                  <div className="w-16 h-16 rounded overflow-hidden shrink-0">
                    <NoPhoto compact />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm line-clamp-2">{item.title}</p>
                  <VariantSwap
                    productHandle={item.product_handle}
                    currentVariantId={item.variant_id}
                    currentVariantTitle={item.variant_title}
                    onSwap={(variantId) => handleSwap(item.id, variantId, item.quantity)}
                  />
                </div>
              </div>
              <div className="flex items-center flex-wrap justify-between gap-2 mt-2 pl-7">
                <span className="text-sm text-muted tabular">{formatBRL(item.unit_price)}</span>
                <div className="flex items-center border border-black/[.09] rounded">
                  <button
                    onClick={() => handleQuantityChange(item.id, Math.max(1, item.quantity - 1))}
                    aria-label={`Diminuir quantidade de ${item.title}`}
                    className="w-11 h-11 text-lg"
                  >
                    −
                  </button>
                  <span className="w-8 text-center text-sm tabular" aria-live="polite">{item.quantity}</span>
                  <button
                    onClick={() => handleQuantityChange(item.id, item.quantity + 1)}
                    aria-label={`Aumentar quantidade de ${item.title}`}
                    className="w-11 h-11 text-lg"
                  >
                    +
                  </button>
                </div>
                <span className="text-action font-bold tabular">
                  {formatBRL(item.unit_price * item.quantity)}
                </span>
                <button
                  onClick={() => handleRemove(item.id)}
                  aria-label={`Remover ${item.title} do carrinho`}
                  className="text-muted text-sm hover:text-link min-h-11 px-3"
                >
                  Remover
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-surface border border-black/[.09] rounded mt-3 p-4 space-y-3">
          <p className="text-sm text-muted flex items-center gap-1">
            <MaterialIcon name="local_shipping" className="text-base" />
            Frete calculado no checkout. Retirando na loja ({brandConfig.shipsFromLabel}), é grátis.
          </p>
          <label className="flex items-center justify-between gap-3 text-sm cursor-pointer min-h-11">
            <span>
              Moedas —{" "}
              {coinsState === "loading" && "carregando saldo…"}
              {coinsState === "ready" && `Saldo: ${coinsBalance ?? 0} moedas`}
              {coinsState === "error" && "saldo indisponível no momento"}
              {coinsState === "guest" && (
                <Link href="/login?next=/cart" className="text-link underline">
                  entre para ver e usar seu saldo
                </Link>
              )}
              {useCoins && ` = ${formatBRL(pricing?.coins_discount ?? 0)}`}
            </span>
            <input
              type="checkbox"
              checked={useCoins}
              className="h-5 w-5 shrink-0 accent-action"
              disabled={loading || coinsState !== "ready"}
              onChange={(e) => handleToggleCoins(e.target.checked)}
            />
          </label>
          {pricingError && (
            <p role="alert" className="text-xs text-danger">
              {pricingError}
            </p>
          )}
        </div>
      </div>

      <div data-bottom-bar className="fixed bottom-0 left-0 right-0 bg-surface border-t border-black/[.09] z-40">
        <div className="max-w-container mx-auto px-4 py-3 flex items-center gap-4">
          <input type="checkbox" checked readOnly aria-label="Selecionar tudo" className="h-5 w-5 accent-action" />
          <span className="text-sm">Selecionar Tudo</span>
          <div className="ml-auto text-right">
            {savings > 0 && (
              <p className="text-success text-xs">
                Economia total de {formatBRL(savings)} com moedas
              </p>
            )}
            <p className="text-action font-extrabold text-xl tabular">{formatBRL(displayTotal)}</p>
          </div>
          <button
            onClick={() => router.push("/checkout")}
            disabled={loading}
            className="bg-action hover:bg-action-hover text-white font-semibold px-6 py-3 min-h-12 rounded disabled:opacity-50"
          >
            Finalizar Compra
          </button>
        </div>
      </div>
    </>
  )
}
