"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Script from "next/script"
import Header from "@/components/Header"
import MaterialIcon from "@/components/MaterialIcon"
import { formatBRL, getShippingByCep } from "@/lib/medusa"
import {
  type Cart,
  type BrPricing,
  getCartIfExists,
  linkCustomerToCart,
  getCartCoins,
  updateCartDetails,
  addShippingMethod,
  applyBrDiscounts,
  createPaymentCollection,
  createPaymentSession,
  completeCart,
  fetchActivePaymentGateway,
  getPaymentProviderIdForGateway,
  trueAvailableCoins,
  alreadyRedeemedCoins,
  clearStoredCartId,
} from "@/lib/cart"
import { getCurrentCustomer, getSessionToken } from "@/lib/auth"
import { listMyAddresses } from "@/lib/addresses"
import { friendlyError } from "@/lib/errors"
import { shippingView, pixLine } from "@/lib/checkout-pricing"
import { createLatestQueue } from "@/lib/latest-queue"
import { brandConfig } from "@/config/brand.config"
import {
  EMPTY_CHECKOUT_ADDRESS,
  addressFromSaved,
  isValidCep,
  normalizeUf,
  validateCheckoutForm,
} from "@/lib/checkout-address"

const STANDARD_SHIPPING_OPTION_ID = process.env.NEXT_PUBLIC_STANDARD_SHIPPING_OPTION_ID || ""
const EXPRESS_SHIPPING_OPTION_ID = process.env.NEXT_PUBLIC_EXPRESS_SHIPPING_OPTION_ID || ""
const PICKUP_SHIPPING_OPTION_ID = process.env.NEXT_PUBLIC_PICKUP_SHIPPING_OPTION_ID || ""
const MP_PUBLIC_KEY = process.env.NEXT_PUBLIC_MP_PUBLIC_KEY || ""

/**
 * Mercado Pago JS SDK v2 (`https://sdk.mercadopago.com/js/v2`) has no
 * official TypeScript types for the vanilla `window.MercadoPago` global
 * (the published `@mercadopago/sdk-js` npm package is just a tiny loader).
 * These are the minimal shapes this page actually touches: Secure Fields
 * (iframe-mounted card number/expiry/CVV inputs — the card data itself
 * never reaches this page's JS context, only MP's own iframes) and
 * `createCardToken`, per MP's current "Checkout API" Core Methods guide.
 */
type MpFieldElement = {
  unmount: () => void
  // `binChange` fires as the shopper types a card number into the Secure
  // Field iframe — it's how we learn the card's BIN (first 6 digits)
  // *without* ever reading the PAN ourselves, per MP's Core Methods guide.
  on: (event: "binChange", callback: (data: { bin: string }) => void) => void
}
type MpFieldBuilder = { mount: (elementId: string) => MpFieldElement }
type MpTokenizeError = { cause?: { code?: string; description?: string }[]; message?: string }
type MpInstance = {
  fields: {
    create: (fieldType: string, options: Record<string, unknown>) => MpFieldBuilder
    createCardToken: (data: {
      cardholderName: string
      identificationType: string
      identificationNumber: string
    }) => Promise<{ id: string }>
  }
  getPaymentMethods: (data: { bin: string }) => Promise<{ results: { id: string }[] }>
}

declare global {
  interface Window {
    MercadoPago?: new (publicKey: string, options?: Record<string, unknown>) => MpInstance
  }
}

// Mapeamento best-effort dos códigos de erro de validação client-side do
// SDK da Mercado Pago (tabela "Data entry errors" da doc oficial) para
// mensagens em pt-BR. Um código não mapeado cai na mensagem genérica.
const MP_FIELD_ERROR_MESSAGES: Record<string, string> = {
  "205": "Informe o número do cartão.",
  "208": "Selecione o mês de validade.",
  "209": "Selecione o ano de validade.",
  "212": "Informe o tipo de documento.",
  "213": "Informe o documento do titular.",
  "214": "Informe o CPF do titular do cartão.",
  "220": "Selecione o banco emissor.",
  "221": "Informe o nome impresso no cartão.",
  "224": "Informe o código de segurança (CVV).",
  E203: "Código de segurança (CVV) inválido.",
  E301: "Número de cartão inválido.",
  "316": "Nome do titular inválido.",
  "322": "Tipo de documento inválido.",
  "323": "Documento do titular inválido.",
  "324": "CPF inválido.",
  "325": "Mês de validade inválido.",
  "326": "Ano de validade inválido — verifique se o cartão não está vencido.",
}

function describeMpTokenError(err: unknown): string {
  const cause = (err as MpTokenizeError)?.cause
  if (Array.isArray(cause) && cause.length > 0) {
    const messages = cause
      .map((c) => (c.code && MP_FIELD_ERROR_MESSAGES[c.code]) || c.description)
      .filter((m): m is string => Boolean(m))
    if (messages.length > 0) return Array.from(new Set(messages)).join(" ")
  }
  return friendlyError(err, "Não foi possível validar os dados do cartão. Verifique e tente novamente.")
}

type ShippingMethodId = "standard" | "express" | "pickup"

const shippingMethodOptions: {
  id: ShippingMethodId
  optionId: string
  label: string
  description: string
}[] = [
  {
    id: "standard",
    optionId: STANDARD_SHIPPING_OPTION_ID,
    label: "Padrão (Transportadora / Correios)",
    description: "3 a 7 dias úteis",
  },
  {
    id: "express",
    optionId: EXPRESS_SHIPPING_OPTION_ID,
    label: "Expresso Local (Motoboy)",
    description: "mesmo dia / dia seguinte — só na sua cidade",
  },
  {
    id: "pickup",
    optionId: PICKUP_SHIPPING_OPTION_ID,
    label: "Retirar na Loja",
    description: `grátis — retire em ${brandConfig.address ?? "nossa loja"}`,
  },
]

type PaymentMethod = "pix" | "card" | "boleto" | "wallet"

const paymentOptions: {
  id: PaymentMethod
  icon: string
  label: string
  enabled: boolean
}[] = [
  { id: "pix", icon: "bolt", label: "PIX (10% OFF EXTRA)", enabled: true },
  { id: "card", icon: "credit_card", label: "Cartão de Crédito (Até 3x sem juros)", enabled: true },
  { id: "boleto", icon: "receipt_long", label: "Boleto Bancário", enabled: true },
  { id: "wallet", icon: "account_balance_wallet", label: "Carteira Digital", enabled: false },
]

export default function CheckoutPage() {
  const router = useRouter()
  const [cart, setCart] = useState<Cart | null | undefined>(undefined)
  const [pricing, setPricing] = useState<BrPricing | null>(null)
  const [coinsBalance, setCoinsBalance] = useState<number | null>(null)
  const [useCoins, setUseCoins] = useState(false)
  const [method, setMethod] = useState<PaymentMethod>("pix")
  const [shippingMethod, setShippingMethod] = useState<ShippingMethodId>("standard")
  const [hyperlocalAvailable, setHyperlocalAvailable] = useState(false)
  const [changingShipping, setChangingShipping] = useState(false)
  const [placing, setPlacing] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [pricingError, setPricingError] = useState<string | null>(null)
  // CEP+modalidade para os quais o frete já foi calculado (evita recalcular à toa).
  const shippingKeyRef = useRef<string | null>(null)
  // Fila "só a mais recente" para o cálculo de frete + contador para só a
  // última resposta do recálculo de preços valer (evita respostas
  // atrasadas sobrescreverem as novas).
  const [shipQueue] = useState(() => createLatestQueue())
  const recalcSeq = useRef(0)
  const [ready, setReady] = useState(false)

  const [cardHolderName, setCardHolderName] = useState("")
  const [installments, setInstallments] = useState(1)
  const [paymentMethodId, setPaymentMethodId] = useState<string | null>(null)
  const [mpReady, setMpReady] = useState(false)
  const mpRef = useRef<MpInstance | null>(null)
  const mpFieldsRef = useRef<{
    cardNumber?: MpFieldElement
    expirationDate?: MpFieldElement
    securityCode?: MpFieldElement
  }>({})

  // Começa vazio: nunca pré-preencher com endereço fictício. Se o cliente
  // tiver endereço salvo, ele é carregado no efeito de inicialização.
  const [address, setAddress] = useState(EMPTY_CHECKOUT_ADDRESS)
  const [email, setEmail] = useState("")

  /**
   * Recalcula os descontos BR (moedas e Pix) no backend. Devolve o
   * `BrPricing` confirmado, ou null se não foi possível: nesse caso o
   * pedido não pode ser enviado.
   */
  async function recalc(
    c: Cart,
    coinsOn: boolean,
    pixOn: boolean,
    balanceOverride?: number | null
  ): Promise<BrPricing | null> {
    const seq = ++recalcSeq.current
    const balance = balanceOverride ?? coinsBalance
    try {
      const br = await applyBrDiscounts(c.id, {
        coins_to_redeem: coinsOn ? Math.min(450, trueAvailableCoins(c, balance)) : 0,
        is_pix_selected: pixOn,
      })
      if (seq === recalcSeq.current) {
        setPricing(br)
        setPricingError(null)
      }
      return br
    } catch (err) {
      if (seq === recalcSeq.current) {
        setPricing(null)
        setPricingError(friendlyError(err, "Não foi possível calcular os valores do pedido agora."))
      }
      return null
    }
  }

  // Chave do frete que o carrinho deveria ter: CEP + modalidade (retirada
  // não depende de CEP).
  function shippingKeyFor(methodId: ShippingMethodId, postalCode: string) {
    const digits = postalCode.replace(/\D/g, "")
    if (methodId === "pickup") return "-:pickup"
    return isValidCep(digits) ? `${digits}:${methodId}` : null
  }

  // Frete: roda sempre que CEP válido ou modalidade mudam, em fila serial
  // (só a mais recente pendente). Antes era disparado no onChange do CEP e
  // podia se perder/atropelar, calculando só na segunda digitação.
  useEffect(() => {
    if (!ready || !cart) return
    const key = shippingKeyFor(shippingMethod, address.postal_code)
    if (!key || shippingKeyRef.current === key) return
    const opt = shippingMethodOptions.find((o) => o.id === shippingMethod)
    if (!opt?.optionId) return
    const cartId = cart.id
    shipQueue.enqueue(async () => {
      if (shippingKeyRef.current === key) return
      setChangingShipping(true)
      try {
        await addShippingMethod(cartId, opt.optionId)
        shippingKeyRef.current = key
        const fresh = await getCartIfExists()
        if (!fresh) return
        setCart(fresh)
        await recalc(fresh, useCoins, method === "pix")
      } catch (err) {
        setError(friendlyError(err, "Não foi possível calcular o frete."))
      } finally {
        setChangingShipping(false)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, cart?.id, shippingMethod, address.postal_code])

  useEffect(() => {
    ;(async () => {
      const c = await getCartIfExists()
      if (!c || c.items.length === 0) {
        router.push("/cart")
        return
      }

      // O middleware já bloqueia /checkout sem cookie de sessão, mas
      // confere de novo aqui (ex: sessão expirada do lado do Medusa
      // mas o cookie ainda presente) antes de vincular o carrinho.
      const token = getSessionToken()
      const customer = token ? await getCurrentCustomer() : null
      if (!token || !customer) {
        router.push(`/login?next=/checkout`)
        return
      }
      setEmail(customer.email)

      // Endereço salvo do cliente (padrão de entrega, ou o primeiro). Falha
      // ao carregar não bloqueia: o formulário simplesmente começa vazio.
      const saved = await listMyAddresses(token).catch(() => [])
      const initialAddress = {
        ...EMPTY_CHECKOUT_ADDRESS,
        first_name: customer.first_name || "",
        last_name: customer.last_name || "",
        phone: customer.phone || "",
        ...Object.fromEntries(
          Object.entries(addressFromSaved(saved) ?? {}).filter(([, v]) => v)
        ),
      }
      setAddress(initialAddress)

      await linkCustomerToCart(c.id, token)
      // Frete só com CEP válido (endereço salvo); senão, o cliente informa o CEP.
      const initialCep = initialAddress.postal_code.replace(/\D/g, "")
      if (isValidCep(initialCep) && STANDARD_SHIPPING_OPTION_ID) {
        await addShippingMethod(c.id, STANDARD_SHIPPING_OPTION_ID)
        shippingKeyRef.current = `${initialCep}:standard`
      }
      const { coins_balance } = await getCartCoins(c.id)
      setCoinsBalance(coins_balance)
      const fresh = await getCartIfExists()
      setCart(fresh)
      const alreadyUsingCoins = alreadyRedeemedCoins(fresh) > 0
      setUseCoins(alreadyUsingCoins)
      if (fresh) await recalc(fresh, alreadyUsingCoins, true, coins_balance)
      checkHyperlocal(initialAddress.postal_code)
      setReady(true)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Monta os Secure Fields da Mercado Pago (iframes próprios da MP para
  // número do cartão, validade e CVV — esses dados nunca chegam ao JS
  // desta página, só ao iframe da MP) só quando o método "card" está
  // selecionado e o SDK já carregou. Desmonta ao trocar de método/sair
  // da página pra não deixar iframes órfãos.
  //
  // O listener `binChange` no field de número do cartão é como
  // descobrimos a bandeira (payment_method_id, ex: "master"/"visa") sem
  // nunca ler o PAN: a MP só nos entrega o BIN (6 primeiros dígitos) do
  // cartão sendo digitado, e `mp.getPaymentMethods({ bin })` devolve os
  // métodos de pagamento compatíveis com esse BIN — mesmo mecanismo do
  // guia oficial "Checkout API / Core Methods".
  useEffect(() => {
    if (!mpReady || method !== "card") return
    const mp = mpRef.current
    if (!mp) return

    setPaymentMethodId(null)
    const fieldStyle = { style: { fontSize: "16px", color: "#1D1614" } }
    const cardNumberField = mp.fields
      .create("cardNumber", { placeholder: "0000 0000 0000 0000", ...fieldStyle })
      .mount("mp-card-number")
    mpFieldsRef.current.cardNumber = cardNumberField
    mpFieldsRef.current.expirationDate = mp.fields
      .create("expirationDate", { placeholder: "MM/AA", ...fieldStyle })
      .mount("mp-card-expiry")
    mpFieldsRef.current.securityCode = mp.fields
      .create("securityCode", { placeholder: "CVV", ...fieldStyle })
      .mount("mp-card-cvv")

    cardNumberField.on("binChange", async (data) => {
      if (!data.bin) {
        setPaymentMethodId(null)
        return
      }
      try {
        const { results } = await mp.getPaymentMethods({ bin: data.bin })
        setPaymentMethodId(results?.[0]?.id ?? null)
      } catch {
        setPaymentMethodId(null)
      }
    })

    return () => {
      mpFieldsRef.current.cardNumber?.unmount()
      mpFieldsRef.current.expirationDate?.unmount()
      mpFieldsRef.current.securityCode?.unmount()
      mpFieldsRef.current = {}
      setPaymentMethodId(null)
    }
  }, [mpReady, method])

  /**
   * Tokeniza o cartão no cliente via Mercado Pago (nunca manda número,
   * validade ou CVV pro nosso backend — só o token de uso único que a
   * própria MP gera, mais a bandeira detectada via BIN). Erros de
   * validação (cartão inválido, vencido, CVV errado, CPF faltando,
   * bandeira não identificada) são pegos aqui e lançados com mensagem em
   * pt-BR; quem chama deixa isso cair no catch de handlePlaceOrder, que
   * já exibe via setError.
   */
  async function tokenizeCard(): Promise<{
    token: string
    installments: number
    payment_method_id: string
  }> {
    const mp = mpRef.current
    if (!mp) {
      throw new Error(
        "Não foi possível carregar o Mercado Pago. Atualize a página e tente novamente."
      )
    }
    if (!cardHolderName.trim()) {
      throw new Error("Informe o nome impresso no cartão.")
    }
    const cpfDigits = address.cpf.replace(/\D/g, "")
    if (!cpfDigits) {
      throw new Error("Informe o CPF do titular do cartão (campo CPF acima).")
    }
    if (!paymentMethodId) {
      throw new Error(
        "Não foi possível identificar a bandeira do cartão. Verifique o número digitado."
      )
    }

    try {
      const token = await mp.fields.createCardToken({
        cardholderName: cardHolderName.trim(),
        identificationType: "CPF",
        identificationNumber: cpfDigits,
      })
      return { token: token.id, installments, payment_method_id: paymentMethodId }
    } catch (err) {
      throw new Error(describeMpTokenError(err))
    }
  }

  async function handleToggle(next: Partial<{ coins: boolean; method: PaymentMethod }>) {
    if (!cart || toggling) return
    setToggling(true)
    try {
      const coinsOn = next.coins ?? useCoins
      const nextMethod = next.method ?? method
      setUseCoins(coinsOn)
      setMethod(nextMethod)
      const fresh = await getCartIfExists()
      if (!fresh) return
      setCart(fresh)
      await recalc(fresh, coinsOn, nextMethod === "pix")
    } finally {
      setToggling(false)
    }
  }

  async function checkHyperlocal(postalCode: string) {
    const digits = postalCode.replace(/\D/g, "")
    if (digits.length !== 8) return
    try {
      const data = await getShippingByCep(digits)
      setHyperlocalAvailable(data.hyperlocal_match)
    } catch {
      setHyperlocalAvailable(false)
    }
  }

  function handleShippingMethodChange(next: ShippingMethodId) {
    // O efeito de frete faz o resto (add + recalc) em fila.
    if (changingShipping || shippingMethod === next) return
    setShippingMethod(next)
  }

  /**
   * O checkout só coleta "Endereço completo" como um campo livre (ex. "Av.
   * Paulista, 1000"), mas a Orders API do Mercado Pago exige rua e número
   * separados pro payer do boleto. Extrai o último grupo de dígitos como
   * número; o resto (sem pontuação à direita) vira o nome da rua.
   */
  function buildPayerAddress(address: typeof EMPTY_CHECKOUT_ADDRESS) {
    const raw = address.address_1.trim()
    const match = raw.match(/^(.*?)[,\s]*([0-9]+)\s*$/)
    const streetName = match ? match[1].trim() : raw
    const streetNumber = match ? match[2] : "S/N"
    return {
      zip_code: address.postal_code.replace(/\D/g, ""),
      street_name: streetName || raw,
      street_number: streetNumber,
      neighborhood: address.neighborhood.trim(),
      state: address.province,
      city: address.city,
    }
  }

  async function handlePlaceOrder() {
    if (!cart) return
    setError(null)
    const isPickup = shippingMethod === "pickup"
    // Estado por extenso ("São Paulo") vira sigla; retirada usa o endereço
    // da loja como endereço do pedido.
    const orderAddress = isPickup
      ? { ...address, ...brandConfig.pickupAddress }
      : { ...address, province: normalizeUf(address.province) }
    const errors = validateCheckoutForm({ address: orderAddress, email, method, pickup: isPickup })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setError("Confira os campos destacados antes de continuar.")
      return
    }
    const wantedKey = shippingKeyFor(shippingMethod, address.postal_code)
    if (!wantedKey || cart.shipping_methods.length === 0) {
      setError(isPickup ? "Aguarde a confirmação da retirada na loja." : "Informe um CEP válido para calcular o frete.")
      return
    }
    if (shippingKeyRef.current !== wantedKey || changingShipping) {
      setError("Aguarde: o frete ainda está sendo calculado.")
      return
    }
    setPlacing(true)
    try {
      // Resolve o gateway ativo ANTES de qualquer coisa específica da MP: se
      // o admin trocou pro Pagar.me (ex.: MP fora do ar), o cartão não pode
      // depender do SDK/public key da Mercado Pago.
      const gateway = await fetchActivePaymentGateway()
      const providerId = getPaymentProviderIdForGateway(
        gateway,
        method as "pix" | "card" | "boleto"
      )

      // Mercado Pago exige CPF do titular pra pix e boleto (não só cartão),
      // e nome + bairro completos pra boleto.
      if (gateway === "mercadopago" && (method === "pix" || method === "boleto")) {
        if (!address.cpf.replace(/\D/g, "")) {
          throw new Error("Informe o CPF do titular (campo CPF acima).")
        }
        if (method === "boleto" && !orderAddress.neighborhood.trim()) {
          throw new Error("Informe o bairro do endereço de entrega.")
        }
      }

      // Tokeniza antes de tocar no carrinho: se a MP recusar os dados do
      // cartão (número/validade/CVV/CPF inválido), não queremos ter
      // atualizado endereço nem criado payment collection pra nada.
      const cardSessionData =
        method === "card"
          ? gateway === "mercadopago"
            ? { ...(await tokenizeCard()), cart_id: cart.id }
            : { cart_id: cart.id }
          : undefined

      await updateCartDetails(cart.id, {
        email,
        shipping_address: orderAddress,
      })
      const confirmed = await recalc(cart, useCoins, method === "pix")
      if (!confirmed) {
        throw new Error("Não foi possível confirmar os valores do pedido. Tente novamente.")
      }

      const paymentCollection = await createPaymentCollection(cart.id)
      const cpfDigitsForOrder = address.cpf.replace(/\D/g, "")
      const sessionData =
        method === "boleto"
          ? {
              payer_cpf: cpfDigitsForOrder,
              payer_first_name: address.first_name,
              payer_last_name: address.last_name,
              payer_address: buildPayerAddress(orderAddress),
              cart_id: cart.id,
            }
          : method === "pix"
            ? { payer_cpf: cpfDigitsForOrder, cart_id: cart.id }
            : cardSessionData
      const session = await createPaymentSession(
        paymentCollection.id,
        providerId,
        sessionData,
        getSessionToken() || undefined
      )

      if (method === "pix" && session) {
        try {
          window.localStorage.setItem(
            `pix_session_${cart.id}`,
            JSON.stringify(session.data)
          )
        } catch {
          // localStorage indisponível — a tela de sucesso cai no fallback sem QR
        }
      }

      const result = await completeCart(cart.id)
      if (result.type === "order" && result.order) {
        // total confirmado pelo recálculo acima, não o `pricing` da closure
        const total = confirmed.total
        clearStoredCartId()
        router.push(
          `/pedido/${result.order.id}/sucesso?cart_id=${cart.id}&display_id=${result.order.display_id}&total=${total}&method=${method}`
        )
      } else {
        setError("Não foi possível concluir o pedido. Tente novamente.")
      }
    } catch (e) {
      setError(friendlyError(e, "Erro ao finalizar o pedido."))
    } finally {
      setPlacing(false)
    }
  }

  if (cart === undefined) {
    return (
      <>
        <Header />
        <div className="w-full max-w-container mx-auto px-4 py-10 text-muted">
          <h1 className="sr-only">Finalizar compra</h1>
          Carregando...
        </div>
      </>
    )
  }
  if (!cart) return null

  const displayTotal = pricing?.total ?? cart.total
  const cepOk = isValidCep(address.postal_code)
  const isPickup = shippingMethod === "pickup"
  const shipCalculated = cart.shipping_methods.length > 0 && (isPickup || cepOk)
  const ship = shippingView(cart.shipping_total, pricing)
  const pix = pixLine(pricing, method)

  return (
    <>
      <Header />
      <Script
        src="https://sdk.mercadopago.com/js/v2"
        strategy="afterInteractive"
        onLoad={() => {
          if (!MP_PUBLIC_KEY || !window.MercadoPago) return
          mpRef.current = new window.MercadoPago(MP_PUBLIC_KEY, { locale: "pt-BR" })
          setMpReady(true)
        }}
      />
      <div className="w-full max-w-container mx-auto px-4 py-6 pb-10 grid md:grid-cols-[1fr_380px] gap-6">
        <div className="space-y-4">
          <h1 className="sr-only">Finalizar compra</h1>
          <div className="bg-surface border border-black/[.09] rounded overflow-hidden">
            <div
              style={{
                backgroundImage:
                  "repeating-linear-gradient(45deg, rgb(var(--brand-500)), rgb(var(--brand-500)) 33px, transparent 0, transparent 41px, rgb(var(--neutral-400)) 0, rgb(var(--neutral-400)) 74px, transparent 0, transparent 82px)",
                height: "3px",
              }}
            />
            <div className="p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-semibold text-sm">{isPickup ? "Dados para Retirada" : "Endereço de Entrega"}</h2>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <Field error={fieldErrors.first_name}>
                  <input
                    value={address.first_name}
                    onChange={(e) => setAddress({ ...address, first_name: e.target.value })}
                    placeholder="Nome"
                    autoComplete="given-name"
                    aria-invalid={!!fieldErrors.first_name}
                    className={inputClass(fieldErrors.first_name)}
                  />
                </Field>
                <Field error={fieldErrors.last_name}>
                  <input
                    value={address.last_name}
                    onChange={(e) => setAddress({ ...address, last_name: e.target.value })}
                    placeholder="Sobrenome"
                    autoComplete="family-name"
                    aria-invalid={!!fieldErrors.last_name}
                    className={inputClass(fieldErrors.last_name)}
                  />
                </Field>
                <Field error={fieldErrors.phone}>
                  <input
                    value={address.phone}
                    onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                    placeholder="Telefone com DDD"
                    autoComplete="tel"
                    inputMode="tel"
                    aria-invalid={!!fieldErrors.phone}
                    className={inputClass(fieldErrors.phone)}
                  />
                </Field>
                {isPickup ? (
                  <div className="col-span-2 rounded border border-black/[.09] bg-canvas px-3 py-2 text-xs text-muted">
                    <p className="font-semibold text-ink">Retirada na loja — frete grátis</p>
                    <p>
                      {brandConfig.legalName ? `${brandConfig.legalName} — ` : ""}
                      {brandConfig.address}
                    </p>
                    <p>Avisaremos quando o pedido estiver pronto para retirada.</p>
                  </div>
                ) : (
                  <>
                <Field error={fieldErrors.postal_code}>
                  <input
                    value={address.postal_code}
                    onChange={(e) => {
                      const value = e.target.value
                      setAddress({ ...address, postal_code: value })
                      if (isValidCep(value)) checkHyperlocal(value)
                    }}
                    onBlur={(e) => checkHyperlocal(e.target.value)}
                    placeholder="CEP"
                    autoComplete="postal-code"
                    inputMode="numeric"
                    aria-invalid={!!fieldErrors.postal_code}
                    className={inputClass(fieldErrors.postal_code)}
                  />
                </Field>
                <Field error={fieldErrors.address_1} className="col-span-2">
                  <input
                    value={address.address_1}
                    onChange={(e) => setAddress({ ...address, address_1: e.target.value })}
                    placeholder="Endereço completo (rua e número)"
                    autoComplete="street-address"
                    aria-invalid={!!fieldErrors.address_1}
                    className={inputClass(fieldErrors.address_1)}
                  />
                </Field>
                <Field error={fieldErrors.neighborhood} className="col-span-2">
                  <input
                    value={address.neighborhood}
                    onChange={(e) => setAddress({ ...address, neighborhood: e.target.value })}
                    placeholder="Bairro (obrigatório para Boleto)"
                    aria-invalid={!!fieldErrors.neighborhood}
                    className={inputClass(fieldErrors.neighborhood)}
                  />
                </Field>
                <Field error={fieldErrors.city}>
                  <input
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, city: e.target.value })}
                    placeholder="Cidade"
                    autoComplete="address-level2"
                    aria-invalid={!!fieldErrors.city}
                    className={inputClass(fieldErrors.city)}
                  />
                </Field>
                <Field error={fieldErrors.province}>
                  <input
                    value={address.province}
                    onChange={(e) => setAddress({ ...address, province: e.target.value })}
                    placeholder="UF"
                    maxLength={2}
                    autoComplete="address-level1"
                    aria-invalid={!!fieldErrors.province}
                    className={inputClass(fieldErrors.province)}
                  />
                </Field>
                  </>
                )}
                <Field error={fieldErrors.email} className="col-span-2">
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="E-mail"
                    autoComplete="email"
                    inputMode="email"
                    aria-invalid={!!fieldErrors.email}
                    className={inputClass(fieldErrors.email)}
                  />
                </Field>
                <Field error={fieldErrors.cpf} className="col-span-2">
                  <input
                    value={address.cpf}
                    onChange={(e) => setAddress({ ...address, cpf: e.target.value })}
                    placeholder="CPF (obrigatório para Pix/Boleto/Cartão)"
                    inputMode="numeric"
                    aria-invalid={!!fieldErrors.cpf}
                    className={inputClass(fieldErrors.cpf)}
                  />
                </Field>
              </div>
            </div>
          </div>

          <div className="bg-surface border border-black/[.09] rounded p-4">
            <h2 className="font-semibold text-sm mb-2">Pacotes</h2>
            {cart.items.map((item) => (
              <div key={item.id} className="flex justify-between text-sm py-1">
                <span className="line-clamp-1">
                  {item.quantity}x {item.title} ({item.variant_title})
                </span>
                <span>{formatBRL(item.unit_price * item.quantity)}</span>
              </div>
            ))}
            <textarea
              placeholder="Mensagem para o vendedor (opcional)"
              className="w-full border border-fieldBorder rounded px-3 py-2 min-h-11 text-sm mt-2"
              rows={2}
            />

            <h3 className="text-xs font-semibold text-muted mt-3 mb-1.5">
              Modalidade de Envio
            </h3>
            <div className="space-y-1.5">
              {shippingMethodOptions.map((opt) => {
                const disabled =
                  !opt.optionId ||
                  (opt.id !== "pickup" && !cepOk) ||
                  changingShipping ||
                  (opt.id === "express" && !hyperlocalAvailable)
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleShippingMethodChange(opt.id)}
                    className={`w-full text-left px-3 py-2 rounded border text-sm flex items-center justify-between ${
                      shippingMethod === opt.id && shipCalculated
                        ? "border-action text-link font-semibold bg-brand-50"
                        : "border-black/[.09]"
                    } ${disabled ? "opacity-40 cursor-not-allowed" : ""}`}
                  >
                    <span>
                      {opt.label}
                      <span className="block text-xs font-normal text-muted">
                        {opt.id === "express" && !hyperlocalAvailable
                          ? "indisponível para este CEP"
                          : opt.description}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="flex items-center justify-between text-sm mt-3">
              <span>Frete</span>
              <span>
                {!shipCalculated ? (
                  <span className="text-muted">Informe o CEP para calcular</span>
                ) : ship.free ? (
                  <span className="text-success font-semibold">Grátis</span>
                ) : (
                  formatBRL(ship.amount)
                )}
              </span>
            </div>
          </div>

          <div className="bg-surface border border-black/[.09] rounded p-4">
            <h2 className="font-semibold text-sm mb-3">Forma de Pagamento</h2>
            <div className="space-y-2">
              {paymentOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!opt.enabled || toggling}
                  onClick={() => handleToggle({ method: opt.id })}
                  className={`w-full text-left px-3 py-2.5 rounded border text-sm flex items-center gap-2 ${
                    method === opt.id
                      ? "border-action text-link font-semibold bg-brand-50"
                      : "border-black/[.09]"
                  } ${!opt.enabled ? "opacity-40 cursor-not-allowed" : ""}`}
                >
                  <MaterialIcon name={opt.icon} className="text-base shrink-0" />
                  {opt.label}
                  {!opt.enabled && " — indisponível nesta fase"}
                </button>
              ))}
            </div>

            {method === "card" && (
              <div className="mt-3 pt-3 border-t border-black/[.09] space-y-2">
                <input
                  value={cardHolderName}
                  onChange={(e) => setCardHolderName(e.target.value)}
                  placeholder="Nome impresso no cartão"
                  className="w-full border border-fieldBorder rounded px-3 py-2 min-h-11 text-sm"
                />
                {/* Divs vazios — a Mercado Pago monta um iframe próprio
                    em cada um (Secure Fields). Número, validade e CVV
                    nunca passam pelo state/JS desta página. */}
                <div
                  id="mp-card-number"
                  className="border border-fieldBorder rounded px-3 py-2 min-h-11 text-sm h-[38px]"
                />
                {/* Altura sempre reservada (mesmo vazio) -- o SDK MP monta os
                    iframes de validade/CVV abaixo em posição fixa; sem essa
                    reserva, o texto condicional de bandeira detectada
                    empurra esses campos ao aparecer. */}
                <p className="text-xs text-muted h-4 flex items-center gap-1">
                  {paymentMethodId && (
                    <>
                      <MaterialIcon name="credit_card" className="text-[13px] leading-none" />
                      {`Bandeira detectada: ${paymentMethodId}`}
                    </>
                  )}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div
                    id="mp-card-expiry"
                    className="border border-fieldBorder rounded px-3 py-2 min-h-11 text-sm h-[38px]"
                  />
                  <div
                    id="mp-card-cvv"
                    className="border border-fieldBorder rounded px-3 py-2 min-h-11 text-sm h-[38px]"
                  />
                </div>
                <select
                  value={installments}
                  onChange={(e) => setInstallments(Number(e.target.value))}
                  className="w-full border border-fieldBorder rounded px-3 py-2 min-h-11 text-sm"
                >
                  <option value={1}>1x sem juros</option>
                  <option value={2}>2x sem juros</option>
                  <option value={3}>3x sem juros</option>
                </select>
                <p className="text-xs text-muted">
                  Informe também o CPF do titular no campo CPF acima.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-surface border border-black/[.09] rounded p-4 h-fit sticky top-4">
          <h2 className="font-semibold text-sm mb-3">Resumo Financeiro</h2>
          <div className="space-y-1.5 text-sm">
            <Row label="Subtotal dos Produtos" value={formatBRL(cart.item_subtotal)} />
            <Row
              label="Total do Frete"
              value={!shipCalculated ? "—" : ship.free ? "Grátis" : formatBRL(ship.amount)}
            />
            <Row
              label={
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={toggling}
                    checked={useCoins}
                    onChange={(e) => handleToggle({ coins: e.target.checked })}
                  />
                  Moedas Resgatadas
                </label>
              }
              value={`- ${formatBRL(pricing?.coins_discount ?? 0)}`}
              negative
            />
            {pix.show && (
              <Row
                label="Desconto Pix (10%)"
                value={`- ${formatBRL(pix.amount)}`}
                negative
                highlight
              />
            )}
          </div>
          {pricingError && (
            <p role="alert" className="text-danger text-xs mt-2">
              {pricingError}
            </p>
          )}
          <div className="border-t border-black/[.09] mt-3 pt-3 flex items-center justify-between">
            <span className="font-semibold">Pagamento Total</span>
            <span className="text-action font-extrabold text-xl">{formatBRL(displayTotal)}</span>
          </div>
          {error && (
            <p role="alert" className="text-danger text-xs mt-2">
              {error}
            </p>
          )}
          <button
            onClick={handlePlaceOrder}
            disabled={placing || !pricing || toggling || changingShipping}
            className="w-full bg-action hover:bg-action-hover text-white font-semibold py-3 min-h-12 rounded mt-4 disabled:opacity-50"
          >
            {placing ? "Processando..." : "Fazer Pedido →"}
          </button>
        </div>
      </div>
    </>
  )
}

function Row({
  label,
  value,
  negative,
  highlight,
}: {
  label: React.ReactNode
  value: string
  negative?: boolean
  highlight?: boolean
}) {
  return (
    <div
      className={`flex items-center justify-between ${
        negative ? (highlight ? "text-info font-semibold" : "text-muted") : ""
      }`}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}

function inputClass(error?: string) {
  return `w-full border rounded px-3 py-2 min-h-11 ${error ? "border-danger" : "border-fieldBorder"}`
}

function Field({
  error,
  className,
  children,
}: {
  error?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={className}>
      {children}
      {error && (
        <p role="alert" className="text-danger text-xs mt-0.5">
          {error}
        </p>
      )}
    </div>
  )
}
