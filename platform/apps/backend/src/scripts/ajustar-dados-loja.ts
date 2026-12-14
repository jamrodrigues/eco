import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  cancelOrderWorkflow,
  deleteStockLocationsWorkflow,
  linkProductsToSalesChannelWorkflow,
  updateProductsWorkflow,
  updateRegionsWorkflow,
  updateShippingOptionsWorkflow,
  updateStockLocationsWorkflow,
} from "@medusajs/medusa/core-flows"
import { FRANCHISE_HYPERLOCAL_MODULE } from "../modules/franchise-hyperlocal"
import { STORE_COINS_MODULE } from "../modules/store-coins"
import {
  cartIdOfOrder,
  paymentCollectionsOfOrder,
  reverseOrderCoinsLocked,
} from "../modules/store-coins/order-coins"
import {
  MOTO_PRODUCT_HANDLES,
  planChannelLinks,
  productsByChannel,
  findStockLocationByName,
  planDisableInStore,
  planMatrizUpdate,
  planOrderCancels,
  planProductsDraft,
  planRegionProviders,
  planStockLocationDelete,
} from "./lib/ajustar-dados-plan"

/**
 * Ajustes permanentes dos dados da demo (loja Vruumoto). Idempotente: rodar de novo
 * nao muda nada. Usa services/workflows do Medusa (sem SQL).
 *
 *   DRY MODE (padrao): imprime o que faria, nao grava.
 *     npx medusa exec ./src/scripts/ajustar-dados-loja.ts
 *   Gravar:
 *     APPLY=1 npx medusa exec ./src/scripts/ajustar-dados-loja.ts
 *   (DRY_RUN=1 forca o modo seco mesmo com APPLY=1.)
 *
 * Opcionais: STOREFRONT_SALES_CHANNEL_ID (canal da loja; padrao: "Vruumoto — Peças de Moto"),
 * PDV_SALES_CHANNEL_ID (canal do balcao; padrao: "PDV Ponto Físico (Balcão)").
 * Nao desativa canais nem revoga chaves: so relata.
 */

const STOREFRONT_CHANNEL_NAME = "Vruumoto — Peças de Moto"
const PDV_CHANNEL_NAME = "PDV Ponto Físico (Balcão)"
const CAMPINAS_NAME = "CD Franqueado Exemplo"
const MOTOBOY_NAME_HINT = "Entrega Expressa na Sua Cidade"

export default async function ajustarDadosLoja({ container }: { container: MedusaContainer }) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query: any = container.resolve(ContainerRegistrationKeys.QUERY)
  const apply = process.env.APPLY === "1" && process.env.DRY_RUN !== "1"
  const tag = apply ? "[APLICANDO]" : "[DRY-RUN]"
  const say = (msg: string) => logger.info(`${tag} ${msg}`)
  say(apply ? "gravando alteracoes" : "nada sera gravado (use APPLY=1 para gravar)")

  const step = async (name: string, fn: () => Promise<void>) => {
    try {
      await fn()
    } catch (e: any) {
      logger.error(`${tag} ${name} FALHOU: ${e?.message ?? e}`)
    }
  }

  // 1. Pagar.me fora da regiao
  await step("1 regiao", async () => {
    const { data: regions } = await query.graph({ entity: "region", fields: ["id", "name", "payment_providers.id"] })
    let any = false
    for (const r of regions) {
      const plan = planRegionProviders({ id: r.id, payment_providers: r.payment_providers ?? [] })
      if (!plan) continue
      any = true
      say(`1. regiao ${r.name}: remove ${plan.removed.join(", ")}; fica ${plan.next.join(", ")}`)
      if (apply) {
        await updateRegionsWorkflow(container).run({
          input: { selector: { id: r.id }, update: { payment_providers: plan.next } },
        })
      }
    }
    if (!any) say("1. regiao: ja sem provedores Pagar.me (nada a fazer)")
  })

  // 2. Endereco/nome da Matriz
  let matrizId: string | undefined
  await step("2 matriz", async () => {
    const { data: locs } = await query.graph({
      entity: "stock_location",
      fields: ["id", "name", "address.address_1", "address.city", "address.province", "address.postal_code", "address.country_code"],
    })
    const matriz = locs.find((l: any) => String(l.name).startsWith("Loja Física Matriz"))
    if (!matriz) return say("2. Matriz nao encontrada (pulando)")
    matrizId = matriz.id
    const plan = planMatrizUpdate(matriz)
    if (!plan) return say("2. Matriz: ja esta com nome e endereco corretos")
    say(`2. Matriz ${matriz.id} (${matriz.name}, nome mantido): endereco -> ${JSON.stringify(plan.update.address)}`)
    if (apply) {
      await updateStockLocationsWorkflow(container).run({ input: { selector: { id: matriz.id }, update: plan.update } })
    }
  })

  // 3. Campinas + franchise_units de exemplo
  await step("3 campinas", async () => {
    const { data: locs } = await query.graph({
      entity: "stock_location",
      fields: [
        "id", "name",
        "fulfillment_sets.service_zones.shipping_options.id",
        "fulfillment_sets.service_zones.shipping_options.name",
        "fulfillment_sets.service_zones.shipping_options.rules.attribute",
        "fulfillment_sets.service_zones.shipping_options.rules.value",
      ],
    })
    const campinas: any = findStockLocationByName(locs as any[], CAMPINAS_NAME)
    let stocked = 0
    let reservations = 0
    const options: { id: string; name: string; enabled: boolean }[] = []
    if (campinas) {
      const { data: levels } = await query.graph({ entity: "inventory_level", fields: ["id", "stocked_quantity"], filters: { location_id: campinas.id } })
      stocked = levels.reduce((s: number, l: any) => s + Number(l.stocked_quantity ?? 0), 0)
      const { data: res } = await query.graph({ entity: "reservation_item", fields: ["id"], filters: { location_id: campinas.id } })
      reservations = res.length
      for (const fs of campinas.fulfillment_sets ?? [])
        for (const z of fs.service_zones ?? [])
          for (const o of z.shipping_options ?? []) {
            const rule = (o.rules ?? []).find((r: any) => r.attribute === "enabled_in_store")
            options.push({ id: o.id, name: o.name, enabled: !(rule && String(rule.value) === "false") })
          }
    }
    say(`3. Campinas: ${campinas ? `${campinas.name} (${campinas.id})` : "NAO ENCONTRADA"}; shipping options lidas=${options.length} (ativas=${options.filter((o) => o.enabled).length}); estoque=${stocked}; reservas=${reservations}`)
    for (const o of options) say(`3.   shipping option "${o.name}" (${o.id}) ativa=${o.enabled}`)
    const plan = planStockLocationDelete({ location: campinas, stockedQuantity: stocked, reservations, shippingOptions: options })
    if (plan.action === "skip") say(`3. stock location Campinas: ${plan.reason}`)
    else if (plan.action === "blocked") logger.warn(`${tag} 3. Campinas NAO apagada, depende: ${plan.reason}`)
    else {
      say(`3. apaga (soft delete) stock location ${campinas!.name} (${plan.id}); sem estoque, reservas ou frete ativo`)
      if (apply) await deleteStockLocationsWorkflow(container).run({ input: { ids: [plan.id] } })
    }

    const franchise: any = container.resolve(FRANCHISE_HYPERLOCAL_MODULE)
    const units = await franchise.listFranchiseUnits()
    if (!units.length) return say("3. franchise_units: ja removidas")
    say(`3. apaga (soft delete) ${units.length} franchise_unit de exemplo: ${units.map((u: any) => u.name).join(", ")}`)
    if (apply) await franchise.softDeleteFranchiseUnits(units.map((u: any) => u.id))
  })

  // 4. Motoboy desativado na loja (reversivel: troque a regra para "true")
  await step("4 motoboy", async () => {
    const { data: opts } = await query.graph({
      entity: "shipping_option",
      fields: ["id", "name", "rules.id", "rules.attribute", "rules.operator", "rules.value"],
    })
    const moto = opts.filter((o: any) => String(o.name).includes(MOTOBOY_NAME_HINT))
    if (!moto.length) return say("4. opcao Motoboy nao encontrada (pulando)")
    for (const o of moto) {
      const plan = planDisableInStore({ id: o.id, rules: o.rules ?? [] })
      if (!plan) { say(`4. "${o.name}": ja desativada na loja`); continue }
      say(`4. desativa na loja "${o.name}" (enabled_in_store=false; nao apaga)`)
      if (apply) await updateShippingOptionsWorkflow(container).run({ input: [{ id: o.id, rules: plan.rules as any }] })
    }
  })

  // 5. Produtos de exemplo em draft (reversivel)
  await step("5 produtos", async () => {
    const { data: products } = await query.graph({ entity: "product", fields: ["id", "handle", "status"] })
    const ids = planProductsDraft(products)
    if (!ids.length) return say("5. produtos de exemplo: todos ja em draft")
    say(`5. coloca ${ids.length} produto(s) de exemplo em draft (nao apaga)`)
    if (apply) await updateProductsWorkflow(container).run({ input: { selector: { id: ids }, update: { status: "draft" as any } } })
  })

  // 6. Canais: 4 produtos de moto na loja e no PDV; so relata o resto
  await step("6 canais", async () => {
    const { data: channels } = await query.graph({ entity: "sales_channel", fields: ["id", "name", "is_disabled"] })
    const { data: allProducts } = await query.graph({ entity: "product", fields: ["id", "sales_channels.id"] })
    const byChannel = productsByChannel(allProducts)
    const storefrontId = process.env.STOREFRONT_SALES_CHANNEL_ID
    const pdvId = process.env.PDV_SALES_CHANNEL_ID
    const storefront = channels.find((c: any) => (storefrontId ? c.id === storefrontId : c.name === STOREFRONT_CHANNEL_NAME))
    const pdv = channels.find((c: any) => (pdvId ? c.id === pdvId : c.name === PDV_CHANNEL_NAME))
    say(`6. canal da loja deduzido: ${storefront ? `${storefront.name} (${storefront.id})` : "NAO ENCONTRADO"}; PDV: ${pdv ? `${pdv.name} (${pdv.id})` : "NAO ENCONTRADO"}`)
    const { data: moto } = await query.graph({ entity: "product", fields: ["id", "handle"], filters: { handle: [...MOTO_PRODUCT_HANDLES] } })
    const targets = [storefront, pdv].filter(Boolean).map((c: any) => ({ id: c.id, products: byChannel.get(c.id) ?? [] }))
    for (const link of planChannelLinks(moto.map((p: any) => p.id), targets)) {
      say(`6. vincula ${link.add.length} produto(s) de moto ao canal ${link.channel_id}`)
      if (apply) await linkProductsToSalesChannelWorkflow(container).run({ input: { id: link.channel_id, add: link.add } })
    }
    if (!planChannelLinks(moto.map((p: any) => p.id), targets).length) say("6. produtos de moto ja estao na loja e no PDV")

    // so relatorio: canais e chaves publicaveis
    for (const c of channels) say(`6. [relato] canal ${c.name} (${c.id}) produtos=${(byChannel.get(c.id) ?? []).length} desativado=${!!c.is_disabled}`)
    const { data: keys } = await query.graph({ entity: "api_key", fields: ["id", "title", "token", "type", "revoked_at", "sales_channels.id", "sales_channels.name"], filters: { type: "publishable" } })
    for (const k of keys)
      say(`6. [relato] chave ${String(k.token).slice(0, 8)}... "${k.title}" revogada=${!!k.revoked_at} canais=${(k.sales_channels ?? []).map((s: any) => s.name).join(", ")}`)
  })

  // 7. Pedidos de teste #1-#4
  await step("7 pedidos", async () => {
    const { data: orders } = await query.graph({ entity: "order", fields: ["id", "display_id", "status", "customer_id"], filters: { display_id: [1, 2, 3, 4] } })
    const withPay: any[] = []
    for (const o of orders) {
      const cols = await paymentCollectionsOfOrder(query, o.id)
      const captured = cols.some((c: any) => Number((c.captured_amount as any)?.value ?? c.captured_amount) > 0)
      withPay.push({ ...o, captured })
    }
    const plan = planOrderCancels(withPay)
    for (const s of plan.skipped) logger.warn(`${tag} 7. pedido #${s.display_id} NAO cancelado: ${s.reason}`)
    if (!plan.cancel.length) return say("7. pedidos de teste: nada a cancelar")
    for (const id of plan.cancel) {
      const o = withPay.find((x) => x.id === id)
      say(`7. cancela pedido #${o.display_id} (${id})`)
      if (!apply) continue
      try {
        await cancelOrderWorkflow(container).run({ input: { order_id: id } })
        // estorno de moedas direto (idempotente): nao depende do subscriber order.canceled rodar neste processo
        if (o.customer_id) {
          const r = await reverseOrderCoinsLocked(container.resolve(Modules.LOCKING) as any, container.resolve(STORE_COINS_MODULE), {
            orderId: id,
            cartId: await cartIdOfOrder(query, id),
            customerId: o.customer_id,
          })
          say(`7. #${o.display_id}: cashback estornado=${r.cashbackReversed}, moedas devolvidas=${r.coinsRefunded}`)
        }
      } catch (e: any) {
        logger.warn(`${tag} 7. pedido #${o.display_id} nao pode ser cancelado: ${e?.message ?? e}`)
      }
    }
  })

  say("fim")
}
