/**
 * Moedas ligadas ao ciclo de vida do pedido (regras de negocio fora dos
 * subscribers, para testar sem o Medusa):
 *  - cashback so depois do pagamento capturado (Pix pendente nao rende);
 *  - cancelamento: estorna o cashback creditado e devolve moedas resgatadas.
 * Tudo idempotente: pode ser chamado de order.placed, payment.captured e
 * order.canceled mais de uma vez sem duplicar lancamentos.
 */
import { toMinor } from "../../lib/money"
import {
  centsToCoins,
  creditCoins,
  getNetRedeemedForCart,
  getSettings,
  undoRedeem,
} from "./ledger"

type PaymentCollectionLike = {
  status?: string | null
  amount?: unknown
  captured_amount?: unknown
}

/** BigNumber do Medusa chega como numero, string ou objeto { value }. */
function num(v: unknown): number {
  if (v && typeof v === "object" && "value" in (v as any)) return Number((v as any).value)
  return Number(v)
}

/** Pedido totalmente pago: todas as colecoes de pagamento capturadas (e ha ao menos uma). */
export function isFullyCaptured(collections: PaymentCollectionLike[] | null | undefined): boolean {
  if (!collections || collections.length === 0) return false
  return collections.every((pc) => {
    const amount = num(pc.amount)
    const captured = num(pc.captured_amount)
    if (Number.isFinite(amount) && Number.isFinite(captured) && amount > 0 && captured >= amount) return true
    return pc.status === "completed"
  })
}

export async function creditCashbackIfPaid(
  service: any,
  order: { id: string; customer_id?: string | null; total?: unknown; status?: string | null },
  collections: PaymentCollectionLike[]
): Promise<{ credited: number }> {
  if (!order.customer_id) return { credited: 0 }
  if (order.status === "canceled") return { credited: 0 } // webhook atrasado apos o cancelamento
  if (!isFullyCaptured(collections)) return { credited: 0 }

  const settings = await getSettings(service)
  if (!settings.cashback_percent || settings.cashback_percent <= 0) return { credited: 0 }

  // order.total vem do Medusa em REAIS; a conta interna é em centavos.
  const totalReais = num(order.total)
  if (!Number.isFinite(totalReais) || totalReais <= 0) return { credited: 0 }
  const total = toMinor(totalReais)

  const existing = await service.listCoinTransactions({
    type: "purchase_cashback",
    reference_id: order.id,
  })
  if (existing.some((t: any) => t.type === "purchase_cashback" && t.reference_id === order.id)) {
    return { credited: 0 } // ja creditado (evento repetido ou order.placed + payment.captured)
  }

  const coins = centsToCoins(Math.round((total * settings.cashback_percent) / 100), settings)
  if (coins <= 0) return { credited: 0 }

  await creditCoins(service, {
    customerId: order.customer_id,
    coins,
    type: "purchase_cashback",
    referenceId: order.id,
    note: `${settings.cashback_percent}% de cashback sobre pedido ${order.id}`,
    settings,
  })
  return { credited: coins }
}

export async function reverseOrderCoins(
  service: any,
  params: { orderId: string; cartId: string | null; customerId: string }
): Promise<{ cashbackReversed: number; coinsRefunded: number }> {
  let cashbackReversed = 0
  let coinsRefunded = 0

  const forOrder = await service.listCoinTransactions({
    customer_id: params.customerId,
    reference_id: params.orderId,
  })
  const cashback = forOrder
    .filter((t: any) => t.type === "purchase_cashback" && t.reference_id === params.orderId)
    .reduce((s: number, t: any) => s + t.amount, 0)
  const alreadyReversed = forOrder
    .filter((t: any) => t.type === "manual_admin_adjust" && t.reference_id === params.orderId && t.amount < 0)
    .reduce((s: number, t: any) => s - t.amount, 0)
  const toReverse = cashback - alreadyReversed
  if (toReverse > 0) {
    await service.createCoinTransactions({
      customer_id: params.customerId,
      amount: -toReverse,
      type: "manual_admin_adjust",
      reference_id: params.orderId,
      note: `Estorno de cashback: pedido ${params.orderId} cancelado`,
      expires_at: null,
    })
    cashbackReversed = toReverse
  }

  if (params.cartId) {
    // saldo liquido do carrinho no razao: depois de devolvido vira 0 (idempotente)
    const net = await getNetRedeemedForCart(service, params.customerId, params.cartId)
    if (net > 0) {
      await undoRedeem(service, {
        customerId: params.customerId,
        coins: net,
        referenceId: params.cartId,
      })
      coinsRefunded = net
    }
  }

  return { cashbackReversed, coinsRefunded }
}

/** payment.captured traz so o id do pagamento: payment -> collection -> order. */
export async function orderIdFromPayment(query: any, paymentId: string): Promise<string | null> {
  const { data: payments } = await query.graph({
    entity: "payment",
    fields: ["id", "payment_collection_id"],
    filters: { id: paymentId },
  })
  const collectionId = payments?.[0]?.payment_collection_id
  if (!collectionId) return null
  const { data: links } = await query.graph({
    entity: "order_payment_collection",
    fields: ["order_id", "payment_collection_id"],
    filters: { payment_collection_id: collectionId },
  })
  return links?.[0]?.order_id ?? null
}

/** Colecoes de pagamento do pedido (colunas armazenadas, nao calculadas). */
export async function paymentCollectionsOfOrder(query: any, orderId: string): Promise<PaymentCollectionLike[]> {
  const { data: links } = await query.graph({
    entity: "order_payment_collection",
    fields: [
      "payment_collection.id",
      "payment_collection.status",
      "payment_collection.amount",
      "payment_collection.captured_amount",
    ],
    filters: { order_id: orderId },
  })
  return (links ?? []).map((l: any) => l.payment_collection).filter(Boolean)
}

export async function cartIdOfOrder(query: any, orderId: string): Promise<string | null> {
  const { data } = await query.graph({
    entity: "order_cart",
    fields: ["cart_id", "order_id"],
    filters: { order_id: orderId },
  })
  return data?.[0]?.cart_id ?? null
}

/**
 * Orquestra o credito para um pedido: le o pedido pelo SERVICE do modulo (o total
 * e campo calculado: query.graph nao o resolve) e as colecoes de pagamento.
 */
type Locking = { execute: <T>(key: string, job: () => Promise<T>, opts?: any) => Promise<T> }

/** Serializa por pedido (check-then-act do razao); sem locking (testes) roda direto. */
function withOrderLock<T>(locking: Locking | undefined, orderId: string, job: () => Promise<T>): Promise<T> {
  return locking ? locking.execute(`coins-order:${orderId}`, job, { timeout: 15 }) : job()
}

export function reverseOrderCoinsLocked(
  locking: Locking | undefined,
  service: any,
  params: { orderId: string; cartId: string | null; customerId: string }
) {
  return withOrderLock(locking, params.orderId, () => reverseOrderCoins(service, params))
}

export async function creditOrderCashback(
  deps: { query: any; orderService: any; coinService: any; locking?: Locking },
  orderId: string
): Promise<{ credited: number }> {
  return withOrderLock(deps.locking, orderId, () => creditOrderCashbackUnlocked(deps, orderId))
}

async function creditOrderCashbackUnlocked(
  deps: { query: any; orderService: any; coinService: any },
  orderId: string
): Promise<{ credited: number }> {
  // relations itens/frete: o service so calcula `total` com eles carregados
  const order = await deps.orderService.retrieveOrder(orderId, {
    relations: ["items", "shipping_methods"],
  })
  const collections = await paymentCollectionsOfOrder(deps.query, orderId)
  return creditCashbackIfPaid(deps.coinService, order, collections)
}
