import test from "node:test"
import assert from "node:assert/strict"
import { shippingView, pixLine } from "./checkout-pricing.ts"

const pricing = {
  item_total: 114,
  shipping_total: 14.9,
  coins_discount: 0,
  pix_discount: 11.4,
  total: 117.5,
}

test("frete pago: mostra o valor, nunca grátis", () => {
  assert.deepEqual(shippingView(14.9, pricing), { amount: 14.9, free: false })
})

test("retirada na loja: frete R$ 0 vindo da própria opção é grátis", () => {
  assert.deepEqual(shippingView(0, { ...pricing, shipping_total: 0 }), { amount: 0, free: true })
})

test("sem pricing usa o frete do carrinho; zero continua grátis só com método escolhido", () => {
  assert.deepEqual(shippingView(14.9, null), { amount: 14.9, free: false })
  assert.deepEqual(shippingView(0, null), { amount: 0, free: true })
})

test("total coerente: itens + frete - pix", () => {
  const cents = (n: number) => Math.round(n * 100)
  assert.equal(cents(pricing.item_total) + cents(shippingView(14.9, pricing).amount) - cents(pricing.pix_discount), cents(pricing.total))
})

test("pix: aparece quando selecionado mesmo zerado; some nos outros métodos", () => {
  assert.deepEqual(pixLine(pricing, "pix"), { show: true, amount: 11.4 })
  assert.deepEqual(pixLine(null, "pix"), { show: true, amount: 0 })
  assert.deepEqual(pixLine(pricing, "card"), { show: false, amount: 11.4 })
})
