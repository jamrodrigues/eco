import {
  MATRIZ_TARGET, MOTO_PRODUCT_HANDLES, SAMPLE_PRODUCT_HANDLES,
  planChannelLinks, planDisableInStore, planMatrizUpdate, planOrderCancels,
  planProductsDraft, planRegionProviders, planStockLocationDelete,
} from "../ajustar-dados-plan"

describe("ajustar-dados-loja: planejadores (vazio = já feito)", () => {
  it("listas de produtos: 12 de exemplo, 4 de moto, sem interseção", () => {
    expect(SAMPLE_PRODUCT_HANDLES).toHaveLength(12)
    expect(MOTO_PRODUCT_HANDLES).toHaveLength(4)
    expect(SAMPLE_PRODUCT_HANDLES.filter((h) => (MOTO_PRODUCT_HANDLES as readonly string[]).includes(h))).toEqual([])
  })

  it("região: tira só os pp_pagarme-br_*, mantém manual e Mercado Pago; 2ª rodada não faz nada", () => {
    const region = { id: "reg", payment_providers: [
      { id: "pp_system_default" }, { id: "pp_pagarme-br_pix_br" }, { id: "pp_pagarme-br_card_br" },
      { id: "pp_pagarme-br_boleto_br" }, { id: "pp_mercadopago-br_pix_br" }, { id: "pp_mercadopago-br_card_br" },
    ] }
    const p = planRegionProviders(region)!
    expect(p.next).toEqual(["pp_system_default", "pp_mercadopago-br_pix_br", "pp_mercadopago-br_card_br"])
    expect(p.removed).toHaveLength(3)
    expect(planRegionProviders({ id: "reg", payment_providers: p.next.map((id) => ({ id })) })).toBeNull()
  })

  it("endereço da Matriz: muda só o endereço (o nome fica, o PDV do admin depende dele)", () => {
    const before = { id: "sloc", name: "Loja Física Matriz (Ponto Físico / PDV)", address: { address_1: "Av. em Projeto", city: "Maceio", province: "AL", postal_code: "57120-000", country_code: "br" } }
    const p = planMatrizUpdate(before)!
    expect(p.update).not.toHaveProperty("name")
    expect(p.update.address.city).toBe("Satuba")
    expect(p.update.address.address_1).toBe("Avenida em Projeto, 08")
    expect(planMatrizUpdate({ id: "sloc", name: before.name, address: { ...MATRIZ_TARGET.address, country_code: "BR" } })).toBeNull()
  })

  it("motoboy: enabled_in_store vira false mantendo as outras regras; idempotente", () => {
    const opt = { id: "so", rules: [
      { id: "r1", attribute: "enabled_in_store", operator: "eq", value: "true" },
      { id: "r2", attribute: "is_return", operator: "eq", value: "false" },
    ] }
    const p = planDisableInStore(opt)!
    expect(p.rules).toEqual([
      { id: "r2", attribute: "is_return", operator: "eq", value: "false" },
      { id: "r1", attribute: "enabled_in_store", operator: "eq", value: "false" },
    ])
    expect(planDisableInStore({ id: "so", rules: p.rules })).toBeNull()
  })

  it("produtos de exemplo: só os da lista e só os que ainda não são draft", () => {
    const products = [
      { id: "a", handle: SAMPLE_PRODUCT_HANDLES[0], status: "published" },
      { id: "b", handle: SAMPLE_PRODUCT_HANDLES[1], status: "draft" },
      { id: "c", handle: MOTO_PRODUCT_HANDLES[0], status: "published" },
      { id: "d", handle: "outro-produto-novo", status: "published" },
    ]
    expect(planProductsDraft(products)).toEqual(["a"])
  })

  it("canais: adiciona só os produtos de moto que faltam", () => {
    const plan = planChannelLinks(["m1", "m2", "m3"], [
      { id: "web", products: [{ id: "m1" }, { id: "m2" }, { id: "m3" }] },
      { id: "pdv", products: [{ id: "m1" }] },
    ])
    expect(plan).toEqual([{ channel_id: "pdv", add: ["m2", "m3"] }])
  })

  it("stock location: bloqueia se há estoque, reserva ou shipping option ativa; apaga se livre", () => {
    const loc = { id: "sloc2", name: "CD Franqueado Exemplo" }
    expect(planStockLocationDelete({ location: loc, stockedQuantity: 0, reservations: 0, shippingOptions: [] })).toEqual({ action: "delete", id: "sloc2" })
    expect(planStockLocationDelete({ location: loc, stockedQuantity: 5, reservations: 0, shippingOptions: [] }).action).toBe("blocked")
    expect(planStockLocationDelete({ location: loc, stockedQuantity: 0, reservations: 1, shippingOptions: [] }).action).toBe("blocked")
    expect(planStockLocationDelete({ location: loc, stockedQuantity: 0, reservations: 0, shippingOptions: [{ id: "so", name: "Padrão", enabled: true }] }).action).toBe("blocked")
    expect(planStockLocationDelete({ location: loc, stockedQuantity: 0, reservations: 0, shippingOptions: [{ id: "so", name: "Motoboy", enabled: false }] }).action).toBe("delete")
    expect(planStockLocationDelete({ location: undefined, stockedQuantity: 0, reservations: 0, shippingOptions: [] }).action).toBe("skip")
  })

  it("pedidos #1-#4: cancela os pendentes, pula capturado, ignora já cancelado e outros números", () => {
    const orders = [
      { id: "o1", display_id: 1, status: "pending", captured: false },
      { id: "o2", display_id: 2, status: "canceled", captured: false },
      { id: "o3", display_id: 3, status: "pending", captured: true },
      { id: "o4", display_id: 4, status: "pending", captured: false },
      { id: "o5", display_id: 5, status: "pending", captured: false },
    ]
    const p = planOrderCancels(orders)
    expect(p.cancel).toEqual(["o1", "o4"])
    expect(p.skipped).toEqual([{ display_id: 3, reason: expect.stringMatching(/capturado/) }])
  })
})

describe("formato real do query.graph (demo)", () => {
  const {
    productsByChannel,
    findStockLocationByName,
    planChannelLinks,
  } = require("../ajustar-dados-plan")

  it("acha Campinas pelo nome real com sufixo", () => {
    const locs = [
      { id: "sloc_M", name: "Loja Física Matriz (Estoque Central)", deleted_at: null },
      { id: "sloc_01M5N34AHR36A1KPRHG1ZQQJ4T", name: "CD Franqueado Exemplo (Operação Hiperlocal Cidade)", deleted_at: null },
    ]
    expect(findStockLocationByName(locs, "CD Franqueado Exemplo")?.id).toBe("sloc_01M5N34AHR36A1KPRHG1ZQQJ4T")
    expect(findStockLocationByName([{ id: "x", name: "CD Franqueado Exemplo (X)", deleted_at: "2026-01-01" }], "CD Franqueado Exemplo")).toBeUndefined()
  })

  it("agrupa produtos por canal a partir de product.sales_channels e so vincula o que falta", () => {
    const products = [
      { id: "p1", sales_channels: [{ id: "sc_loja" }, { id: "sc_pdv" }] },
      { id: "p2", sales_channels: [{ id: "sc_loja" }] },
      { id: "p3", sales_channels: [] },
      { id: "p4", sales_channels: null },
    ]
    const by = productsByChannel(products)
    expect(by.get("sc_loja")).toEqual([{ id: "p1" }, { id: "p2" }])
    expect(by.get("sc_pdv")).toEqual([{ id: "p1" }])
    const links = planChannelLinks(["p1", "p2"], [
      { id: "sc_loja", products: by.get("sc_loja") ?? [] },
      { id: "sc_pdv", products: by.get("sc_pdv") ?? [] },
    ])
    expect(links).toEqual([{ channel_id: "sc_pdv", add: ["p2"] }])
    // tudo ja vinculado: nada a fazer
    expect(planChannelLinks(["p1"], [{ id: "sc_loja", products: by.get("sc_loja")! }])).toEqual([])
  })
})
