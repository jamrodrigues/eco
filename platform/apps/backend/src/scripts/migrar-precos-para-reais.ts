import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { STORE_COINS_MODULE } from "../modules/store-coins"
import { getNetRedeemedForCart, undoRedeem } from "../modules/store-coins/ledger"
import {
  PRICE_UNIT_KEY,
  PRICE_UNIT_MAJOR,
  alreadyMigrated,
  planPriceMigration,
  planPromotionMigration,
  planCartDeletion,
  refundOpenCartCoins,
  type PriceRow,
} from "./lib/migrar-precos-plan"

/**
 * Migra os preços da loja de CENTAVOS para REAIS (o Medusa e o admin leem
 * reais: 11394 -> 113.94). Roda UMA vez, logo depois do deploy do backend e
 * do storefront que já esperam reais.
 *
 *   DRY-RUN (padrão): imprime antes/depois por item, não grava.
 *     npx medusa exec ./src/scripts/migrar-precos-para-reais.ts
 *   Gravar:
 *     APPLY=1 npx medusa exec ./src/scripts/migrar-precos-para-reais.ts
 *
 * Guarda: store.metadata.price_unit="major". Se existir, não faz nada. Só é
 * escrito no FIM de um APPLY bem-sucedido (todos os valores relidos batem).
 *
 * Cobre: preços de variantes, de opções de frete e de price lists (todos são
 * linhas de Price do módulo de pricing) e promoções de valor fixo.
 * Carrinhos abertos: soft delete no APPLY (antes de gravar "major").
 * Pedidos antigos: não migra (a decisão foi cancelar os de teste).
 */
export default async function migrarPrecosParaReais({ container }: { container: MedusaContainer }) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query: any = container.resolve(ContainerRegistrationKeys.QUERY)
  const pricing: any = container.resolve(Modules.PRICING)
  const promotionService: any = container.resolve(Modules.PROMOTION)
  const storeService: any = container.resolve(Modules.STORE)
  const cartService: any = container.resolve(Modules.CART)

  const apply = process.env.APPLY === "1" && process.env.DRY_RUN !== "1"
  const tag = apply ? "[APLICANDO]" : "[DRY-RUN]"
  const say = (msg: string) => logger.info(`${tag} ${msg}`)

  const [store] = await storeService.listStores({}, { take: 1 })
  if (!store) {
    logger.error("Nenhuma store encontrada; abortando.")
    return
  }
  if (alreadyMigrated(store.metadata)) {
    say(`store.metadata.${PRICE_UNIT_KEY}="${PRICE_UNIT_MAJOR}" já existe: nada a fazer.`)
    return
  }
  if (store.metadata?.[PRICE_UNIT_KEY] === "migrating") {
    logger.error(
      `store.metadata.${PRICE_UNIT_KEY}="migrating": uma execução anterior parou no meio. ` +
        "Rodar de novo dividiria por 100 duas vezes os preços inteiros já convertidos. " +
        "Confira os preços no admin, corrija à mão e ajuste o marcador antes de repetir."
    )
    return
  }
  say(apply ? "gravando alteracoes" : "nada sera gravado (use APPLY=1 para gravar)")

  // Rótulos legíveis: variante (SKU), opção de frete, price list.
  const labels = new Map<string, string>()
  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "sku", "title", "price_set.id"],
  })
  for (const v of variants) {
    if (v.price_set?.id) labels.set(`ps:${v.price_set.id}`, `variante ${v.sku ?? v.id} (${v.title ?? ""})`)
  }
  const { data: options } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "price_set.id"],
  })
  for (const o of options) {
    if (o.price_set?.id) labels.set(`ps:${o.price_set.id}`, `frete "${o.name}"`)
  }
  const priceLists = await pricing.listPriceLists({}, { take: null })
  const plTitles = new Map<string, string>(priceLists.map((pl: any) => [pl.id, pl.title]))

  const labelOf = (p: PriceRow) => {
    if (p.price_list_id) return `price list "${plTitles.get(p.price_list_id) ?? p.price_list_id}" / ${labels.get(`ps:${p.price_set_id}`) ?? p.price_set_id}`
    return labels.get(`ps:${p.price_set_id}`) ?? `price_set ${p.price_set_id}`
  }

  const prices: PriceRow[] = (await pricing.listPrices({}, { take: null })).map((p: any) => ({
    id: p.id,
    amount: p.amount,
    currency_code: p.currency_code,
    price_set_id: p.price_set_id,
    price_list_id: p.price_list_id,
  }))
  const plan = planPriceMigration(prices, labelOf)

  say(`Preços: ${plan.updates.length} a converter, ${plan.skipped.length} ignorados`)
  for (const u of plan.updates) say(`  ${u.label} [${u.id}]: ${u.before} -> ${u.after}`)
  for (const s of plan.skipped) say(`  IGNORADO ${s.label} [${s.id}]: ${s.reason}`)

  const promotions = await promotionService.listPromotions({}, { relations: ["application_method"], take: null })
  const promoPlan = planPromotionMigration(promotions)
  say(`Promoções de valor fixo: ${promoPlan.updates.length} a converter, ${promoPlan.skipped.length} ignoradas`)
  for (const u of promoPlan.updates) say(`  ${u.label} [${u.id}]: ${u.before} -> ${u.after}`)
  const spendCampaigns = (await promotionService.listCampaigns({}, { relations: ["budget"], take: null }))
    .filter((c: any) => c.budget?.type === "spend")
  if (spendCampaigns.length) {
    say(`ATENCAO: ${spendCampaigns.length} campanha(s) com orçamento por valor gasto (budget.limit em centavos): ajuste à mão.`)
  }

  const openCarts = await cartService.listCarts({ completed_at: null }, { select: ["id"], take: null })
  const coinService: any = container.resolve(STORE_COINS_MODULE)
  const coinsOf = (list: { id: string; customer_id?: string | null }[], doApply: boolean) =>
    refundOpenCartCoins({
      carts: list,
      apply: doApply,
      getNet: (customerId, cartId) => getNetRedeemedForCart(coinService, customerId, cartId),
      undo: (customerId, cartId, coins) => undoRedeem(coinService, { customerId, coins, referenceId: cartId }),
    })
  const openWithCustomer = await cartService.listCarts(
    { completed_at: null },
    { select: ["id", "customer_id", "completed_at", "deleted_at"], take: null }
  )
  const coinPreview = await coinsOf(planCartDeletion(openWithCustomer).map((id: string) => openWithCustomer.find((c: any) => c.id === id)), false)
  say(`Moedas em carrinhos abertos: ${coinPreview.carts} carrinho(s), ${coinPreview.coins} moeda(s) a devolver`)
  for (const i of coinPreview.items) say(`  carrinho ${i.cart_id} (cliente ${i.customer_id}): ${i.coins} moeda(s)`)
  say(`Carrinhos abertos: ${openCarts.length} (serão apagados no APPLY, pois guardam o preço antigo em centavos)`)

  if (!apply) {
    say("fim do dry-run: nada foi gravado.")
    return
  }

  // Grava. Marca "migrating" antes: se parar no meio, uma nova execução recusa
  // (não dá para saber quais preços inteiros já foram divididos).
  await storeService.updateStores(store.id, {
    metadata: { ...(store.metadata ?? {}), [PRICE_UNIT_KEY]: "migrating" },
  })
  // Em lote: o update do servico interno roda numa unica transacao (2.21.2).
  const done = plan.updates.length
  if (done) await pricing.updatePrices(plan.updates.map((u) => ({ id: u.id, amount: u.after })))
  for (const u of promoPlan.updates) {
    await promotionService.updatePromotions([{ id: u.id, application_method: { value: u.after } }])
  }

  // Confere relendo do banco.
  const after = await pricing.listPrices({ id: plan.updates.map((u) => u.id) }, { take: null })
  const byId = new Map<string, number>(after.map((p: any) => [p.id, Number(p.amount)]))
  const wrong = plan.updates.filter((u) => byId.get(u.id) !== u.after)
  for (const u of plan.updates) say(`  depois ${u.label} [${u.id}]: ${byId.get(u.id)}`)
  if (wrong.length) {
    logger.error(`${wrong.length} preço(s) não bateram após gravar; marcador NÃO escrito: ${wrong.map((w) => w.id).join(", ")}`)
    return
  }

  // Carrinhos abertos guardam unit_price em centavos: apaga (soft delete) todos.
  // O storefront cria um carrinho novo sozinho quando o id salvo da 404.
  const openNow = await cartService.listCarts(
    { completed_at: null },
    { select: ["id", "customer_id", "completed_at", "deleted_at"], take: null }
  )
  const cartIds = planCartDeletion(openNow)
  // Devolve as moedas resgatadas ANTES de apagar (o razao e a fonte de verdade).
  const refunded = await coinsOf(cartIds.map((id: string) => openNow.find((c: any) => c.id === id)), true)
  say(`${refunded.coins} moeda(s) devolvida(s) em ${refunded.carts} carrinho(s)`)
  if (cartIds.length) await cartService.softDeleteCarts(cartIds)
  say(`${cartIds.length} carrinho(s) aberto(s) apagado(s) (soft delete)`)

  await storeService.updateStores(store.id, {
    metadata: { ...(store.metadata ?? {}), [PRICE_UNIT_KEY]: PRICE_UNIT_MAJOR },
  })
  say(`${done} preços convertidos e store.metadata.${PRICE_UNIT_KEY}="${PRICE_UNIT_MAJOR}" gravado.`)
}
