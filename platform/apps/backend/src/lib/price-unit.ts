/**
 * Marcador da unidade de preço da loja: store.metadata.price_unit.
 *  - "major": preços em reais (o código atual espera isto);
 *  - ausente ou outro valor ("migrating"): preços ainda em centavos, ou
 *    migração incompleta. Fechar pedido nesse estado cobraria 100x.
 */
export const PRICE_UNIT_KEY = "price_unit"
export const PRICE_UNIT_MAJOR = "major"

export function isPriceUnitMajor(metadata: Record<string, unknown> | null | undefined): boolean {
  return metadata?.[PRICE_UNIT_KEY] === PRICE_UNIT_MAJOR
}

export function checkPriceUnit(metadata: Record<string, unknown> | null | undefined): {
  ok: boolean
  message?: string
} {
  if (isPriceUnitMajor(metadata)) return { ok: true }
  return {
    ok: false,
    message: "A loja está atualizando os preços. Tente finalizar a compra em alguns minutos.",
  }
}

/** Grava o marcador (idempotente). Usado pelos seeds e pelo script de migração. */
export async function markPriceUnitMajor(storeService: any): Promise<void> {
  const [store] = await storeService.listStores({}, { take: 1 })
  if (!store || isPriceUnitMajor(store.metadata)) return
  await storeService.updateStores(store.id, {
    metadata: { ...(store.metadata ?? {}), [PRICE_UNIT_KEY]: PRICE_UNIT_MAJOR },
  })
}
