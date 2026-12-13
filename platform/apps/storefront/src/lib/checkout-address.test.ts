import test from "node:test"
import assert from "node:assert/strict"
import {
  EMPTY_CHECKOUT_ADDRESS,
  addressFromSaved,
  isValidCpf,
  isValidCep,
  validateCheckoutForm,
  normalizeUf,
} from "./checkout-address.ts"

test("endereço inicial é totalmente vazio (sem dado de mentira)", () => {
  for (const [k, v] of Object.entries(EMPTY_CHECKOUT_ADDRESS)) {
    if (k === "country_code") assert.equal(v, "br")
    else assert.equal(v, "", `campo ${k} deveria começar vazio`)
  }
})

test("usa o endereço padrão de entrega salvo; senão o primeiro; senão nada", () => {
  const a = { id: "a", is_default_shipping: false, first_name: "Ana", last_name: "S", phone: "82999990000", address_1: "Rua A, 1", address_2: null, city: "Maceió", province: "AL", postal_code: "57120000", country_code: "br" }
  const b = { ...a, id: "b", is_default_shipping: true, address_1: "Rua B, 2" }
  assert.equal(addressFromSaved([a, b])?.address_1, "Rua B, 2")
  assert.equal(addressFromSaved([a])?.address_1, "Rua A, 1")
  assert.equal(addressFromSaved([]), null)
})

test("CEP e CPF", () => {
  assert.equal(isValidCep("57120-000"), true)
  assert.equal(isValidCep("5712"), false)
  assert.equal(isValidCpf("529.982.247-25"), true)
  assert.equal(isValidCpf("111.111.111-11"), false)
  assert.equal(isValidCpf("123"), false)
})

test("formulário vazio acusa todos os obrigatórios em pt-BR", () => {
  const errors = validateCheckoutForm({ address: EMPTY_CHECKOUT_ADDRESS, email: "", method: "pix" })
  for (const f of ["first_name", "last_name", "phone", "postal_code", "address_1", "city", "province", "email", "cpf"]) {
    assert.ok(errors[f], `faltou erro para ${f}`)
  }
  assert.equal(errors.neighborhood, undefined)
  assert.match(errors.postal_code, /CEP/)
})

test("boleto exige bairro; formulário completo não tem erros", () => {
  const address = { ...EMPTY_CHECKOUT_ADDRESS, first_name: "Ana", last_name: "Souza", phone: "(82) 99999-0000", postal_code: "57120-000", address_1: "Rua A, 10", city: "Satuba", province: "AL", cpf: "529.982.247-25" }
  assert.ok(validateCheckoutForm({ address, email: "ana@x.com", method: "boleto" }).neighborhood)
  assert.deepEqual(validateCheckoutForm({ address, email: "ana@x.com", method: "pix" }), {})
})

test("UF por extenso ou com acento vira sigla", () => {
  assert.equal(normalizeUf("São Paulo"), "SP")
  assert.equal(normalizeUf("sao paulo"), "SP")
  assert.equal(normalizeUf("alagoas"), "AL")
  assert.equal(normalizeUf("Rio Grande do Norte"), "RN")
  assert.equal(normalizeUf("al"), "AL")
  assert.equal(normalizeUf("Atlantida"), "Atlantida")
})

test("endereço salvo com estado por extenso entra normalizado e passa na validação", () => {
  const saved = { id: "a", is_default_shipping: true, first_name: "Ana", last_name: "S", phone: "82999990000", address_1: "Rua A, 1", address_2: null, city: "Maceió", province: "Alagoas", postal_code: "57120000", country_code: "br" }
  assert.equal(addressFromSaved([saved])?.province, "AL")
})

test("retirada na loja não exige endereço de entrega, mas mantém contato e CPF", () => {
  const address = { ...EMPTY_CHECKOUT_ADDRESS, first_name: "Ana", last_name: "Souza", phone: "82999990000", cpf: "529.982.247-25" }
  assert.deepEqual(validateCheckoutForm({ address, email: "a@b.co", method: "pix", pickup: true }), {})
  const e = validateCheckoutForm({ address: EMPTY_CHECKOUT_ADDRESS, email: "", method: "pix", pickup: true })
  assert.ok(e.first_name && e.phone && e.email && e.cpf)
  assert.equal(e.postal_code, undefined)
  assert.equal(e.address_1, undefined)
})

test("bairro do endereço salvo (metadata.neighborhood) chega ao checkout", () => {
  const saved = { id: "a", is_default_shipping: true, first_name: "Ana", last_name: "S", phone: "82999990000", address_1: "Rua A, 1", address_2: null, city: "Maceió", province: "AL", postal_code: "57120-000", country_code: "br", metadata: { neighborhood: "Centro" } }
  assert.equal(addressFromSaved([saved])?.neighborhood, "Centro")
  assert.equal(addressFromSaved([{ ...saved, metadata: null }])?.neighborhood, "")
})
