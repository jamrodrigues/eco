import test from "node:test"
import assert from "node:assert/strict"
import { shippingView, pixLine } from "./checkout-pricing.ts"

const pricing = {
  item_total: 11400,
  shipping_total: 1490,
  coins_discount: 0,
  pix_discount: 1140,
  total: 11750,
}

test("frete pago: mostra o valor, nunca grátis", () => {
  assert.deepEqual(shippingView(1490, pricing), { amount: 1490, free: false })
})

test("retirada na loja: frete R$ 0 vindo da própria opção é grátis", () => {
  assert.deepEqual(shippingView(0, { ...pricing, shipping_total: 0 }), { amount: 0, free: true })
})

test("sem pricing usa o frete do carrinho; zero continua grátis só com método escolhido", () => {
  assert.deepEqual(shippingView(1490, null), { amount: 1490, free: false })
  assert.deepEqual(shippingView(0, null), { amount: 0, free: true })
})

test("total coerente: itens + frete - pix", () => {
  assert.equal(pricing.item_total + shippingView(1490, pricing).amount - pricing.pix_discount, pricing.total)
})

test("pix: aparece quando selecionado mesmo zerado; some nos outros métodos", () => {
  assert.deepEqual(pixLine(pricing, "pix"), { show: true, amount: 1140 })
  assert.deepEqual(pixLine(null, "pix"), { show: true, amount: 0 })
  assert.deepEqual(pixLine(pricing, "card"), { show: false, amount: 1140 })
})
