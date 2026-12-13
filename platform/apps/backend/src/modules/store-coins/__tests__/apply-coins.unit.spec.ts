import { applyCoinsForCart } from "../ledger"

type Tx = { customer_id: string; amount: number; type: string; reference_id: string | null }

function fakeService(initial: Tx[]) {
  const txs = [...initial]
  return {
    txs,
    retrieveCoinSettings: async () => ({
      id: "default", coins_per_real: 100, cashback_percent: 2, max_redeem_per_order: 450, expiration_days: null,
    }),
    listCoinTransactions: async (f: any) => {
      // snapshot ANTES da espera: abre a janela de corrida de ler-planejar-gravar
      const snap = txs.filter(
        (t) => t.customer_id === f.customer_id && (f.reference_id === undefined || t.reference_id === f.reference_id)
      )
      await new Promise((r) => setTimeout(r, 2))
      return snap
    },
    createCoinTransactions: async (t: Tx) => { txs.push(t) },
  }
}

// lock em memória por chave: mesma semântica do Modules.LOCKING (execute serial)
function fakeLocking() {
  const tails = new Map<string, Promise<unknown>>()
  return {
    execute<T>(key: string, job: () => Promise<T>): Promise<T> {
      const prev = tails.get(key) ?? Promise.resolve()
      const next = prev.then(job, job)
      tails.set(key, next.catch(() => undefined))
      return next
    },
  }
}

const base = [
  { customer_id: "c1", amount: 1000, type: "signup_bonus", reference_id: null },
  { customer_id: "c1", amount: -300, type: "redeemed", reference_id: "cart1" },
]
const params = { customerId: "c1", cartId: "cart1", requested: 0, maxPerOrder: 450 }

describe("applyCoinsForCart", () => {
  it("sem lock, duas chamadas simultâneas estornam em dobro (por isso o lock)", async () => {
    const svc = fakeService(base)
    await Promise.all([applyCoinsForCart(svc, params), applyCoinsForCart(svc, params)])
    const refunds = svc.txs.filter((t) => t.type === "manual_admin_adjust").reduce((s, t) => s + t.amount, 0)
    expect(refunds).toBe(600)
  })

  it("sob lock por carrinho, estorna uma vez só", async () => {
    const svc = fakeService(base)
    const lock = fakeLocking()
    const results = await Promise.all([
      lock.execute("cart1", () => applyCoinsForCart(svc, params)),
      lock.execute("cart1", () => applyCoinsForCart(svc, params)),
    ])
    const refunds = svc.txs.filter((t) => t.type === "manual_admin_adjust").reduce((s, t) => s + t.amount, 0)
    expect(refunds).toBe(300)
    expect(results).toEqual([0, 0])
  })

  it("redução de 300 para 100 devolve só 200", async () => {
    const svc = fakeService(base)
    expect(await applyCoinsForCart(svc, { ...params, requested: 100 })).toBe(100)
    expect(svc.txs.filter((t) => t.type === "manual_admin_adjust").reduce((s, t) => s + t.amount, 0)).toBe(200)
  })

  it("carrinho sem resgate não gera estorno mesmo pedindo 0 ou negativo normalizado", async () => {
    const svc = fakeService([{ customer_id: "c1", amount: 1000, type: "signup_bonus", reference_id: null }])
    expect(await applyCoinsForCart(svc, params)).toBe(0)
    expect(svc.txs.length).toBe(1)
  })

  it("resgate limitado ao saldo real", async () => {
    const svc = fakeService([{ customer_id: "c1", amount: 100, type: "signup_bonus", reference_id: null }])
    expect(await applyCoinsForCart(svc, { ...params, requested: 450 })).toBe(100)
  })
})
