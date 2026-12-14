import {
  computeBrPricing,
  PIX_DISCOUNT_PERCENT,
  parseCoinsRequest,
  planCoinsChange,
  netRedeemedFromLedger,
  checkBrDiscountsConsistency,
  brCreditLines,
  assertCartOpen,
  assertCoinsAccess,
  BrDiscountsError,
} from "../br-pricing"

describe("computeBrPricing", () => {
  const base = { itemTotal: 10000, itemSubtotal: 10000, shippingTotal: 1490, coinsDiscount: 0, pixSelected: false }

  it("não zera o frete: frete entra cheio no total (só a opção de retirada tem frete 0)", () => {
    const r = computeBrPricing(base)
    expect(r.shipping_total).toBe(1490)
    expect(r.total).toBe(11490)
    expect(r).not.toHaveProperty("free_shipping_discount")
  })

  it("retirada na loja: frete 0 vem da própria opção", () => {
    expect(computeBrPricing({ ...base, shippingTotal: 0 }).total).toBe(10000)
  })

  it("Pix aplica 10% fixo sobre o subtotal cheio, não sobre o líquido de promoção", () => {
    const r = computeBrPricing({ ...base, itemTotal: 9500, pixSelected: true })
    expect(PIX_DISCOUNT_PERCENT).toBe(10)
    expect(r.pix_discount).toBe(1000)
    expect(r.total).toBe(9500 + 1490 - 1000)
  })

  it("moedas descontam do total e o total nunca fica negativo", () => {
    expect(computeBrPricing({ ...base, coinsDiscount: 500 }).total).toBe(10990)
    expect(computeBrPricing({ itemTotal: 100, itemSubtotal: 100, shippingTotal: 0, coinsDiscount: 5000, pixSelected: false }).total).toBe(0)
  })
})

describe("parseCoinsRequest", () => {
  it("negativo, NaN, Infinity e decimal", () => {
    expect(parseCoinsRequest(-450)).toEqual({ ok: true, value: 0 })
    expect(parseCoinsRequest(NaN)).toEqual({ ok: true, value: 0 })
    expect(parseCoinsRequest(Infinity)).toEqual({ ok: true, value: 0 })
    expect(parseCoinsRequest(12.9)).toEqual({ ok: true, value: 12 })
  })
  it("ausente vale 0; string e objeto são rejeitados", () => {
    expect(parseCoinsRequest(undefined)).toEqual({ ok: true, value: 0 })
    expect(parseCoinsRequest("450")).toEqual({ ok: false })
    expect(parseCoinsRequest({})).toEqual({ ok: false })
  })
})

describe("planCoinsChange", () => {
  it("nunca devolve moedas que o carrinho não resgatou (-450 sem resgate anterior)", () => {
    const requested = (parseCoinsRequest(-450) as { value: number }).value
    expect(planCoinsChange({ requested, maxPerOrder: 450, netRedeemed: 0 })).toEqual({ target: 0, redeem: 0, undo: 0 })
  })
  it("redução legítima de 300 para 100 devolve só 200", () => {
    expect(planCoinsChange({ requested: 100, maxPerOrder: 450, netRedeemed: 300 })).toEqual({ target: 100, redeem: 0, undo: 200 })
  })
  it("acima do teto é limitado ao teto", () => {
    expect(planCoinsChange({ requested: 9999, maxPerOrder: 450, netRedeemed: 0 })).toEqual({ target: 450, redeem: 450, undo: 0 })
  })
  it("acima do saldo: o plano pede o teto e o redeemCoins limita pelo saldo real", () => {
    expect(planCoinsChange({ requested: 450, maxPerOrder: 450, netRedeemed: 100 }).redeem).toBe(350)
  })
  it("sem mudança não mexe no razão", () => {
    expect(planCoinsChange({ requested: 200, maxPerOrder: 450, netRedeemed: 200 })).toEqual({ target: 200, redeem: 0, undo: 0 })
  })
})

describe("netRedeemedFromLedger", () => {
  const tx = (type: string, amount: number, ref: string | null) => ({ type, amount, reference_id: ref })
  it("resgate menos estorno, só deste carrinho", () => {
    expect(netRedeemedFromLedger([tx("redeemed", -300, "c1"), tx("manual_admin_adjust", 200, "c1"), tx("redeemed", -50, "c2")], "c1")).toBe(100)
  })
  it("nunca negativo", () => {
    expect(netRedeemedFromLedger([tx("manual_admin_adjust", 500, "c1")], "c1")).toBe(0)
  })
})

describe("credit lines do servidor (nunca metadata do carrinho)", () => {
  it("só considera linhas br_discounts", () => {
    const lines = [{ id: "cl1", reference: "br_discounts" }, { id: "cl2", reference: "outra" }]
    expect(brCreditLines(lines).map((l) => l.id)).toEqual(["cl1"])
    expect(brCreditLines(null)).toEqual([])
  })
})

describe("checkBrDiscountsConsistency (guard no complete)", () => {
  const PIX = ["pp_mercadopago-br_pix_br"]
  const CARD = ["pp_mercadopago-br_card_br"]
  const line = (amount: number) => [{ id: "cl", reference: "br_discounts", amount }]
  // 20 itens de R$ 113,50 (11350) com retirada: Pix = 22700
  const twenty = { itemTotal: 227000, itemSubtotal: 227000, shippingTotal: 0, coinsDiscount: 0 }
  const one = { itemTotal: 11350, itemSubtotal: 11350, shippingTotal: 0, coinsDiscount: 0 }

  it("linha coerente com Pix é aceita", () => {
    expect(checkBrDiscountsConsistency({ ...one, creditLines: line(1135), providerIds: PIX, cartTotal: 10215 }).ok).toBe(true)
  })
  it("linha obsoleta (20 itens -> 1) é recusada", () => {
    const r = checkBrDiscountsConsistency({ ...one, creditLines: line(22700), providerIds: PIX, cartTotal: 0 })
    expect(r.ok).toBe(false)
    expect(r.allowed).toBe(1135)
  })
  it("total <= 0 legítimo (moedas cobrindo tudo) é aceito", () => {
    const small = { itemTotal: 450, itemSubtotal: 450, shippingTotal: 0, coinsDiscount: 450 }
    expect(checkBrDiscountsConsistency({ ...small, creditLines: line(450), providerIds: [], cartTotal: 0 }).ok).toBe(true)
  })
  it("total <= 0 com linha obsoleta é recusado", () => {
    expect(checkBrDiscountsConsistency({ ...one, creditLines: line(22700), providerIds: [], cartTotal: 0 }).ok).toBe(false)
  })
  it("Pix marcado mas pagamento por cartão/boleto é recusado", () => {
    expect(checkBrDiscountsConsistency({ ...one, creditLines: line(1135), providerIds: CARD, cartTotal: 10215 }).ok).toBe(false)
  })
  it("tolerância de 1 centavo", () => {
    expect(checkBrDiscountsConsistency({ ...one, creditLines: line(1136), providerIds: PIX, cartTotal: 1 }).ok).toBe(true)
    expect(checkBrDiscountsConsistency({ ...one, creditLines: line(1137), providerIds: PIX, cartTotal: 1 }).ok).toBe(false)
  })
  it("sem credit line br_discounts sempre passa", () => {
    expect(checkBrDiscountsConsistency({ ...twenty, creditLines: [], providerIds: CARD, cartTotal: 227000 }).ok).toBe(true)
  })
  it("moedas do razão contam no permitido junto com o Pix", () => {
    expect(checkBrDiscountsConsistency({ ...one, coinsDiscount: 300, creditLines: line(1135 + 300), providerIds: PIX, cartTotal: 9915 }).ok).toBe(true)
  })
})

describe("carrinho finalizado e autoria", () => {
  it("recusa carrinho completado com 400", () => {
    expect(() => assertCartOpen({ completed_at: "2026-12-13" })).toThrow(BrDiscountsError)
    try { assertCartOpen({ completed_at: new Date() }) } catch (e: any) { expect(e.status).toBe(400) }
    expect(() => assertCartOpen({ completed_at: null })).not.toThrow()
  })
  it("moedas: anônimo 401, outro cliente 403, dono ok; sem moedas qualquer um", () => {
    const call = (i: any) => { try { assertCoinsAccess(i); return 200 } catch (e: any) { return e.status } }
    expect(call({ coinsTouched: true, actorId: null, cartCustomerId: "c1" })).toBe(401)
    expect(call({ coinsTouched: true, actorId: "c2", cartCustomerId: "c1" })).toBe(403)
    expect(call({ coinsTouched: true, actorId: "c1", cartCustomerId: null })).toBe(403)
    expect(call({ coinsTouched: true, actorId: "c1", cartCustomerId: "c1" })).toBe(200)
    expect(call({ coinsTouched: false, actorId: null, cartCustomerId: null })).toBe(200)
  })
})

describe("checkBrDiscountsConsistencyMajor (fronteira em reais)", () => {
  const { checkBrDiscountsConsistencyMajor } = require("../br-pricing")
  const PIX = ["pp_mercadopago-br_pix"]
  const line = (amount: number) => [{ id: "cl", reference: "br_discounts", amount }]
  const cart = { itemTotal: 113.94, itemSubtotal: 113.94, shippingTotal: 0, coinsDiscountMinor: 0 }

  it("aceita exatamente 10% Pix, em reais", () => {
    const r = checkBrDiscountsConsistencyMajor({ ...cart, creditLines: line(11.39), providerIds: PIX, cartTotal: 102.55 })
    expect(r.ok).toBe(true)
    expect(r.allowed).toBe(1139)
  })
  it("recusa desconto maior que o permitido (tolerância 1 centavo)", () => {
    const ok = checkBrDiscountsConsistencyMajor({ ...cart, creditLines: line(11.4), providerIds: PIX, cartTotal: 102.54 })
    const bad = checkBrDiscountsConsistencyMajor({ ...cart, creditLines: line(11.41), providerIds: PIX, cartTotal: 102.53 })
    expect(ok.ok).toBe(true)
    expect(bad.ok).toBe(false)
  })
  it("recusa a credit line em centavos antigos (11394 reais)", () => {
    const r = checkBrDiscountsConsistencyMajor({ ...cart, creditLines: line(1139), providerIds: PIX, cartTotal: 1 })
    expect(r.ok).toBe(false)
  })
})

describe("computeBrPricingMajor (ponta a ponta, em reais)", () => {
  const { computeBrPricingMajor } = require("../br-pricing")
  it("produto R$ 113,94 com Pix e 100 moedas = R$ 101,55", () => {
    // 100 moedas, 100 moedas por real = R$ 1,00
    const { coinsToCents } = require("../../modules/store-coins/ledger")
    const r = computeBrPricingMajor({
      itemTotal: 113.94, itemSubtotal: 113.94, shippingTotal: 0,
      coinsDiscountMinor: coinsToCents(100, { coins_per_real: 100 }), pixSelected: true,
    })
    expect(r.pix_discount).toBe(11.39)
    expect(r.coins_discount).toBe(1)
    expect(r.total).toBe(101.55)
    expect(r.total_discount).toBe(12.39)
  })
})
