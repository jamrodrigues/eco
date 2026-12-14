import { computePdvSale } from "../pdv-sale"

describe("computePdvSale (reais)", () => {
  const items = [
    { unit_price: 113.94, quantity: 1 },
    { unit_price: 19.99, quantity: 3 },
  ]
  it("soma em centavos e devolve reais sem ruído de float", () => {
    expect(computePdvSale({ items, payment_method: "pix" }).total).toBe(173.91)
  })
  it("troco em dinheiro", () => {
    const r = computePdvSale({ items, payment_method: "cash", cash_received: 200 })
    expect(r).toEqual({ total: 173.91, change: 26.09, cashShort: false })
  })
  it("dinheiro insuficiente", () => {
    expect(computePdvSale({ items, payment_method: "cash", cash_received: 173.9 }).cashShort).toBe(true)
  })
  it("sem dinheiro recebido em cartão/pix não tem troco", () => {
    expect(computePdvSale({ items, payment_method: "card" }).change).toBe(0)
  })
})
