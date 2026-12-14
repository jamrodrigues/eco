import {
  alreadyMigrated,
  planPriceMigration,
  planPromotionMigration,
  planCartDeletion,
  refundOpenCartCoins,
} from "../migrar-precos-plan"

describe("migrar-precos-plan", () => {
  const label = (p: any) => p.id

  it("marcador price_unit=major impede nova execução", () => {
    expect(alreadyMigrated({ price_unit: "major" })).toBe(true)
    expect(alreadyMigrated({})).toBe(false)
    expect(alreadyMigrated(null)).toBe(false)
  })

  it("divide por 100 preços BRL inteiros (variante, frete, price list)", () => {
    const r = planPriceMigration(
      [
        { id: "p1", amount: 11394, currency_code: "brl" },
        { id: "p2", amount: 1490, currency_code: "brl", price_set_id: "ps" },
        { id: "p3", amount: 0, currency_code: "brl" },
        { id: "p4", amount: "9990", currency_code: "BRL", price_list_id: "pl" },
      ],
      label
    )
    expect(r.updates.map((u) => [u.id, u.before, u.after])).toEqual([
      ["p1", 11394, 113.94],
      ["p2", 1490, 14.9],
      ["p3", 0, 0],
      ["p4", 9990, 99.9],
    ])
    expect(r.skipped).toEqual([])
  })

  it("não toca outra moeda nem valor fracionário (já em reais) nem inválido", () => {
    const r = planPriceMigration(
      [
        { id: "u1", amount: 5000, currency_code: "usd" },
        { id: "f1", amount: 113.94, currency_code: "brl" },
        { id: "n1", amount: null, currency_code: "brl" },
      ],
      label
    )
    expect(r.updates).toEqual([])
    expect(r.skipped.map((s) => s.id)).toEqual(["u1", "f1", "n1"])
  })

  it("promoção de valor fixo é dividida; percentual não", () => {
    const r = planPromotionMigration([
      { id: "a", code: "DEZ", application_method: { type: "fixed", value: 1000 } },
      { id: "b", code: "PCT", application_method: { type: "percentage", value: 10 } },
      { id: "c", application_method: null },
    ])
    expect(r.updates).toEqual([{ id: "a", label: "promoção DEZ", before: 1000, after: 10 }])
    expect(r.skipped.map((s) => s.id)).toEqual(["b", "c"])
  })

  it("apaga só carrinhos abertos", () => {
    expect(
      planCartDeletion([
        { id: "a", completed_at: null },
        { id: "b", completed_at: "2026-12-01" },
        { id: "c", completed_at: null, deleted_at: "2026-12-02" },
        { id: "d" },
      ])
    ).toEqual(["a", "d"])
  })

  describe("refundOpenCartCoins", () => {
    const mk = () => {
      const net: Record<string, number> = { c1: 300, c2: 0, c3: 50 }
      const undone: any[] = []
      return {
        undone,
        deps: {
          carts: [
            { id: "c1", customer_id: "u1" },
            { id: "c2", customer_id: "u2" },
            { id: "c3", customer_id: "u3" },
            { id: "c4", customer_id: null },
          ],
          getNet: async (_u: string, cartId: string) => net[cartId] ?? 0,
          undo: async (u: string, cartId: string, coins: number) => {
            undone.push([u, cartId, coins])
            net[cartId] = 0 // o razao passa a mostrar saldo liquido 0
          },
        },
      }
    }

    it("dry-run só lista, sem devolver", async () => {
      const { deps, undone } = mk()
      const r = await refundOpenCartCoins({ ...deps, apply: false })
      expect(r.carts).toBe(2)
      expect(r.coins).toBe(350)
      expect(undone).toEqual([])
    })

    it("apply devolve e é idempotente na segunda passada", async () => {
      const { deps, undone } = mk()
      const r = await refundOpenCartCoins({ ...deps, apply: true })
      expect(undone).toEqual([["u1", "c1", 300], ["u3", "c3", 50]])
      expect(r.coins).toBe(350)
      const again = await refundOpenCartCoins({ ...deps, apply: true })
      expect(again).toEqual({ carts: 0, coins: 0, items: [] })
      expect(undone).toHaveLength(2)
    })
  })
})
