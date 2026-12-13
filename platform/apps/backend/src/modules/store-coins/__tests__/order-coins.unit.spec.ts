import {
  creditCashbackIfPaid,
  isFullyCaptured,
  orderIdFromPayment,
  reverseOrderCoins,
  creditOrderCashback,
  reverseOrderCoinsLocked,
} from "../order-coins"

type Tx = { customer_id: string; amount: number; type: string; reference_id: string | null; note?: string | null }

function fakeCoinService(initial: Tx[] = [], cashbackPercent = 2) {
  const txs = [...initial]
  return {
    txs,
    retrieveCoinSettings: async () => ({
      id: "default", coins_per_real: 100, cashback_percent: cashbackPercent, max_redeem_per_order: 450, expiration_days: null,
    }),
    // como o service real do Medusa: filtra por qualquer campo informado
    listCoinTransactions: async (f: any) =>
      txs.filter((t: any) => Object.entries(f).every(([k, v]) => t[k] === v)),
    createCoinTransactions: async (t: Tx) => { txs.push(t); return t },
  }
}

// Formato real: payment_collection guarda amount/captured_amount/status como colunas
// (BigNumber serializado vira numero ou objeto {value}); aqui usamos numero e string.
const pcPaid = { id: "pc1", status: "completed", amount: 12000, captured_amount: 12000 }
const pcPix = { id: "pc1", status: "authorized", amount: 12000, captured_amount: 0 }

function fakeQuery(map: Record<string, any[]>) {
  return {
    graph: async ({ entity, filters }: any) => {
      const rows = (map[entity] ?? []).filter((r) =>
        Object.entries(filters ?? {}).every(([k, v]) => r[k] === v)
      )
      return { data: rows }
    },
  }
}

describe("isFullyCaptured", () => {
  it("true quando todas as coleções estão completas", () => {
    expect(isFullyCaptured([pcPaid])).toBe(true)
    expect(isFullyCaptured([{ amount: "100", captured_amount: "100", status: "authorized" }])).toBe(true)
  })
  it("false para Pix pendente, sem coleção ou captura parcial", () => {
    expect(isFullyCaptured([pcPix])).toBe(false)
    expect(isFullyCaptured([])).toBe(false)
    expect(isFullyCaptured([{ amount: 100, captured_amount: 50, status: "authorized" }])).toBe(false)
  })
})

describe("creditCashbackIfPaid", () => {
  const order = { id: "o1", customer_id: "c1", total: 12000 }

  it("NÃO credita enquanto o pagamento não foi capturado (Pix pendente)", async () => {
    const svc = fakeCoinService()
    const r = await creditCashbackIfPaid(svc, order, [pcPix])
    expect(r).toEqual({ credited: 0 })
    expect(svc.txs).toHaveLength(0)
  })

  it("credita cashback_percent% do total quando capturado", async () => {
    const svc = fakeCoinService()
    const r = await creditCashbackIfPaid(svc, order, [pcPaid])
    expect(r.credited).toBe(240) // 2% de R$ 120,00 = R$ 2,40 = 240 moedas
    expect(svc.txs[0]).toMatchObject({ customer_id: "c1", type: "purchase_cashback", reference_id: "o1", amount: 240 })
  })

  it("é idempotente por pedido (order.placed + payment.captured no mesmo pedido)", async () => {
    const svc = fakeCoinService()
    await creditCashbackIfPaid(svc, order, [pcPaid])
    const again = await creditCashbackIfPaid(svc, order, [pcPaid])
    expect(again.credited).toBe(0)
    expect(svc.txs.filter((t) => t.type === "purchase_cashback")).toHaveLength(1)
  })

  it("ignora pedido sem cliente, total inválido e cashback desligado", async () => {
    expect((await creditCashbackIfPaid(fakeCoinService(), { ...order, customer_id: null }, [pcPaid])).credited).toBe(0)
    expect((await creditCashbackIfPaid(fakeCoinService(), { ...order, total: undefined as any }, [pcPaid])).credited).toBe(0)
    expect((await creditCashbackIfPaid(fakeCoinService([], 0), order, [pcPaid])).credited).toBe(0)
  })
})

describe("reverseOrderCoins (pedido cancelado)", () => {
  it("estorna o cashback já creditado, uma vez só", async () => {
    const svc = fakeCoinService([{ customer_id: "c1", amount: 240, type: "purchase_cashback", reference_id: "o1" }])
    const r1 = await reverseOrderCoins(svc, { orderId: "o1", cartId: "cart1", customerId: "c1" })
    const r2 = await reverseOrderCoins(svc, { orderId: "o1", cartId: "cart1", customerId: "c1" })
    expect(r1.cashbackReversed).toBe(240)
    expect(r2.cashbackReversed).toBe(0)
    expect(svc.txs.filter((t) => t.amount === -240)).toHaveLength(1)
  })

  it("devolve as moedas resgatadas no carrinho do pedido, uma vez só", async () => {
    const svc = fakeCoinService([
      { customer_id: "c1", amount: 1000, type: "signup_bonus", reference_id: null },
      { customer_id: "c1", amount: -450, type: "redeemed", reference_id: "cart1" },
    ])
    const r1 = await reverseOrderCoins(svc, { orderId: "o1", cartId: "cart1", customerId: "c1" })
    const r2 = await reverseOrderCoins(svc, { orderId: "o1", cartId: "cart1", customerId: "c1" })
    expect(r1.coinsRefunded).toBe(450)
    expect(r2.coinsRefunded).toBe(0)
    const balance = svc.txs.reduce((s, t) => s + t.amount, 0)
    expect(balance).toBe(1000)
  })

  it("pedido Pix cancelado sem cashback creditado não gera estorno de cashback", async () => {
    const svc = fakeCoinService([])
    const r = await reverseOrderCoins(svc, { orderId: "o1", cartId: "cart1", customerId: "c1" })
    expect(r).toEqual({ cashbackReversed: 0, coinsRefunded: 0 })
    expect(svc.txs).toHaveLength(0)
  })
})

describe("orderIdFromPayment", () => {
  it("resolve payment -> payment_collection -> order", async () => {
    const q = fakeQuery({
      payment: [{ id: "pay1", payment_collection_id: "pc1" }],
      order_payment_collection: [{ payment_collection_id: "pc1", order_id: "o1" }],
    })
    expect(await orderIdFromPayment(q, "pay1")).toBe("o1")
  })
  it("null quando o pagamento ainda não tem pedido (carrinho)", async () => {
    const q = fakeQuery({ payment: [{ id: "pay1", payment_collection_id: "pc1" }], order_payment_collection: [] })
    expect(await orderIdFromPayment(q, "pay1")).toBeNull()
  })
})

describe("creditOrderCashback (orquestração)", () => {
  it("lê o pedido pelo service (total calculado) e as coleções pelo query", async () => {
    const svc = fakeCoinService()
    const calls: any[] = []
    const orderService = { retrieveOrder: async (id: string, opts: any) => { calls.push(opts); return { id, customer_id: "c1", total: 12000 } } }
    const query = fakeQuery({ order_payment_collection: [{ order_id: "o1", payment_collection: pcPaid }] })
    const r = await creditOrderCashback({ query, orderService, coinService: svc }, "o1")
    expect(r.credited).toBe(240)
    expect(calls[0].relations).toEqual(expect.arrayContaining(["items", "shipping_methods"]))
  })
  it("Pix pendente via service: nada creditado", async () => {
    const svc = fakeCoinService()
    const orderService = { retrieveOrder: async (id: string) => ({ id, customer_id: "c1", total: 12000 }) }
    const query = fakeQuery({ order_payment_collection: [{ order_id: "o1", payment_collection: pcPix }] })
    expect((await creditOrderCashback({ query, orderService, coinService: svc }, "o1")).credited).toBe(0)
  })
})

// lock em memória por chave: mesma semântica do Modules.LOCKING (execute serial)
function fakeLocking() {
  const tails = new Map<string, Promise<unknown>>()
  const keys: string[] = []
  return {
    keys,
    execute<T>(key: string, job: () => Promise<T>): Promise<T> {
      keys.push(key)
      const prev = tails.get(key) ?? Promise.resolve()
      const next = prev.then(job, job)
      tails.set(key, next.catch(() => undefined))
      return next
    },
  }
}
// service com janela de corrida: a leitura espera antes de devolver
function slowCoinService(initial: Tx[] = []) {
  const base = fakeCoinService(initial)
  const list = base.listCoinTransactions
  return Object.assign(base, {
    listCoinTransactions: async (f: any) => { const r = await list(f); await new Promise((x) => setTimeout(x, 3)); return r },
  })
}

describe("cashback: cancelado e concorrência", () => {
  it("pedido cancelado não ganha cashback (webhook atrasado)", async () => {
    const svc = fakeCoinService()
    const r = await creditCashbackIfPaid(svc, { id: "o1", customer_id: "c1", total: 12000, status: "canceled" } as any, [pcPaid])
    expect(r.credited).toBe(0)
    expect(svc.txs).toHaveLength(0)
  })

  it("order.placed e payment.captured simultâneos creditam uma vez só (lock por pedido)", async () => {
    const svc = slowCoinService()
    const locking = fakeLocking()
    const orderService = { retrieveOrder: async (id: string) => ({ id, customer_id: "c1", total: 12000, status: "pending" }) }
    const query = fakeQuery({ order_payment_collection: [{ order_id: "o1", payment_collection: pcPaid }] })
    const deps = { query, orderService, coinService: svc, locking }
    await Promise.all([creditOrderCashback(deps, "o1"), creditOrderCashback(deps, "o1")])
    expect(svc.txs.filter((t) => t.type === "purchase_cashback")).toHaveLength(1)
    expect(locking.keys).toEqual(["coins-order:o1", "coins-order:o1"])
  })

  it("dois cancelamentos simultâneos estornam uma vez só", async () => {
    const svc = slowCoinService([{ customer_id: "c1", amount: 240, type: "purchase_cashback", reference_id: "o1" }])
    const locking = fakeLocking()
    const p = { orderId: "o1", cartId: null, customerId: "c1" }
    await Promise.all([reverseOrderCoinsLocked(locking, svc, p), reverseOrderCoinsLocked(locking, svc, p)])
    expect(svc.txs.filter((t) => t.amount === -240)).toHaveLength(1)
  })
})
