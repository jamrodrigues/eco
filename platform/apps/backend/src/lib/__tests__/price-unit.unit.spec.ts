import { checkPriceUnit, isPriceUnitMajor, markPriceUnitMajor } from "../price-unit"

describe("price-unit", () => {
  it("só 'major' libera o fechamento do pedido", () => {
    expect(checkPriceUnit({ price_unit: "major" }).ok).toBe(true)
    expect(checkPriceUnit({}).ok).toBe(false)
    expect(checkPriceUnit(null).ok).toBe(false)
    expect(checkPriceUnit({ price_unit: "migrating" }).ok).toBe(false)
    expect(checkPriceUnit({}).message).toMatch(/atualizando os preços/)
  })
  it("markPriceUnitMajor grava uma vez e preserva o resto do metadata", async () => {
    const updateStores = jest.fn()
    const svc = { listStores: async () => [{ id: "s1", metadata: { a: 1 } }], updateStores }
    await markPriceUnitMajor(svc)
    expect(updateStores).toHaveBeenCalledWith("s1", { metadata: { a: 1, price_unit: "major" } })
    const again = jest.fn()
    await markPriceUnitMajor({ listStores: async () => [{ id: "s1", metadata: { price_unit: "major" } }], updateStores: again })
    expect(again).not.toHaveBeenCalled()
    expect(isPriceUnitMajor({ price_unit: "major" })).toBe(true)
  })
})
