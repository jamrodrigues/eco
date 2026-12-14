/**
 * Planejadores PUROS do script ajustar-dados-loja.ts: recebem o estado atual e
 * devolvem so o que falta fazer (vazio = ja esta feito => idempotente).
 */

export const SAMPLE_PRODUCT_HANDLES = [
  "vestido-midi-canelado-lovito-gola-alta",
  "blusa-cropped-canelada-manga-longa",
  "camiseta-basica-algodao-premium",
  "bermuda-jeans-masculina-slim",
  "fone-ouvido-bluetooth-tws-case",
  "carregador-turbo-33w-usb-c",
  "smartwatch-esportivo-amoled",
  "luminaria-mesa-led-touch",
  "organizador-gavetas-multiuso",
  "jogo-panelas-antiaderente-5pcs",
  "kit-skincare-facial-vitamina-c",
  "secador-cabelo-profissional-ion-2000w",
] as const

export const MOTO_PRODUCT_HANDLES = [
  "kit-relacao-transmissao-aco-1045-vruumoto-original",
  "capacete-fechado-aerodinamico-viseira-solar-vruumoto-pro",
  "pneu-traseiro-90-90-18-sem-camara-urbano-motoboy",
  "kit-4-litros-oleo-motor-10w30-semissintetico-4t-filtro",
] as const

export const MATRIZ_TARGET = {
  address: {
    address_1: "Avenida em Projeto, 08",
    city: "Satuba",
    province: "AL",
    postal_code: "57120-000",
    country_code: "br",
  },
}

export function planRegionProviders(region: { id: string; payment_providers: { id: string }[] }) {
  const current = region.payment_providers.map((p) => p.id)
  const next = current.filter((id) => !id.startsWith("pp_pagarme-br_"))
  return next.length === current.length ? null : { region_id: region.id, next, removed: current.filter((id) => !next.includes(id)) }
}

export function planMatrizUpdate(loc: { id: string; name: string; address?: Record<string, any> | null }) {
  const a = loc.address ?? {}
  const t = MATRIZ_TARGET.address
  const same =
    a.address_1 === t.address_1 &&
    a.city === t.city &&
    a.province === t.province &&
    a.postal_code === t.postal_code &&
    String(a.country_code ?? "").toLowerCase() === t.country_code
  // Nome NAO muda: admin/pdv/checkout e lookup procuram startsWith("Loja Física Matriz").
  return same ? null : { id: loc.id, update: { address: t } }
}

export type ShippingRule = { id?: string; attribute: string; operator: string; value: string | string[] }

/** Desativa na loja (enabled_in_store=false), reversivel; nada a fazer se ja esta false. */
export function planDisableInStore(option: { id: string; rules: ShippingRule[] }) {
  const rule = option.rules.find((r) => r.attribute === "enabled_in_store")
  if (rule && String(rule.value) === "false") return null
  const rules: ShippingRule[] = option.rules
    .filter((r) => r.attribute !== "enabled_in_store")
    .map((r) => ({ id: r.id, attribute: r.attribute, operator: r.operator, value: r.value }))
  rules.push({ ...(rule?.id ? { id: rule.id } : {}), attribute: "enabled_in_store", operator: "eq", value: "false" })
  return { id: option.id, rules }
}

export function planProductsDraft(products: { id: string; handle: string; status: string }[]) {
  const sample = new Set<string>(SAMPLE_PRODUCT_HANDLES)
  return products.filter((p) => sample.has(p.handle) && p.status !== "draft").map((p) => p.id)
}

/** Produtos de moto que faltam em cada canal alvo. */
export function planChannelLinks(
  motoProductIds: string[],
  channels: { id: string; products: { id: string }[] }[]
) {
  return channels
    .map((c) => {
      const have = new Set(c.products.map((p) => p.id))
      return { channel_id: c.id, add: motoProductIds.filter((id) => !have.has(id)) }
    })
    .filter((x) => x.add.length > 0)
}

/** Nao apaga o stock location se algo ativo depende dele. */
export function planStockLocationDelete(input: {
  location: { id: string; name: string } | undefined
  stockedQuantity: number
  reservations: number
  shippingOptions: { id: string; name: string; enabled: boolean }[]
}) {
  if (!input.location) return { action: "skip" as const, reason: "ja removido ou inexistente" }
  const blockers: string[] = []
  if (input.stockedQuantity > 0) blockers.push(`${input.stockedQuantity} unidade(s) em estoque`)
  if (input.reservations > 0) blockers.push(`${input.reservations} reserva(s)`)
  for (const o of input.shippingOptions.filter((o) => o.enabled)) blockers.push(`shipping option ativa "${o.name}"`)
  return blockers.length
    ? { action: "blocked" as const, reason: blockers.join("; ") }
    : { action: "delete" as const, id: input.location.id }
}

type OrderForCancel = {
  id: string
  display_id: number
  status: string
  captured: boolean
}

export function planOrderCancels(orders: OrderForCancel[], displayIds = [1, 2, 3, 4]) {
  const cancel: string[] = []
  const skipped: { display_id: number; reason: string }[] = []
  for (const o of orders.filter((o) => displayIds.includes(o.display_id))) {
    if (o.status === "canceled") continue // ja cancelado: idempotente
    if (o.captured) skipped.push({ display_id: o.display_id, reason: "pagamento capturado: reembolsar antes de cancelar" })
    else cancel.push(o.id)
  }
  return { cancel, skipped }
}

/**
 * Produtos por canal a partir do formato REAL do query.graph de `product`
 * ({ id, sales_channels: [{ id }] }). Ler pelo lado do canal (`products.id`)
 * volta vazio: o link nao e resolvido nessa direcao.
 */
export function productsByChannel(
  products: { id: string; sales_channels?: { id: string }[] | null }[]
): Map<string, { id: string }[]> {
  const map = new Map<string, { id: string }[]>()
  for (const p of products) {
    for (const sc of p.sales_channels ?? []) {
      if (!sc?.id) continue
      const list = map.get(sc.id) ?? []
      list.push({ id: p.id })
      map.set(sc.id, list)
    }
  }
  return map
}

/** O nome real e "CD Franqueado Exemplo (Operacao Hiperlocal Cidade)": compara pelo prefixo. */
export function findStockLocationByName<T extends { name?: string | null; deleted_at?: unknown }>(
  locations: T[],
  baseName: string
): T | undefined {
  const norm = (v: string) => v.normalize("NFC").trim().toLowerCase()
  return locations.find(
    (l) => !l.deleted_at && typeof l.name === "string" && norm(l.name).startsWith(norm(baseName))
  )
}
