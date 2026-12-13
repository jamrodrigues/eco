import test from "node:test"
import assert from "node:assert/strict"
import {
  maskPhone,
  maskCep,
  isValidCep,
  buildAddress1,
  parseAddress1,
  orderMatchesTab,
  paymentStatusLabel,
  coinsBalanceView,
  isPixSimulationEnabled,
  coinsToBRL,
  filterLedger,
  nextExpiration,
  isProfileDirty,
  buildProfileMetadata,
} from "./account.ts"

test("máscara de telefone BR", () => {
  assert.equal(maskPhone("11987654321"), "(11) 98765-4321")
  assert.equal(maskPhone("1132224444"), "(11) 3222-4444")
  assert.equal(maskPhone("119"), "(11) 9")
  assert.equal(maskPhone("1"), "(1")
  assert.equal(maskPhone(""), "")
  assert.equal(maskPhone("(11) 98765-4321999"), "(11) 98765-4321")
})

test("CEP: máscara e validação", () => {
  assert.equal(maskCep("01310100"), "01310-100")
  assert.equal(maskCep("013"), "013")
  assert.equal(isValidCep("01310-100"), true)
  assert.equal(isValidCep("0131010"), false)
})

test("address_1 compatível com o checkout (número no fim)", () => {
  assert.equal(buildAddress1("Av. Paulista", "1578", false), "Av. Paulista, 1578")
  assert.equal(buildAddress1("Av. Paulista", "", true), "Av. Paulista, S/N")
  assert.deepEqual(parseAddress1("Av. Paulista, 1578"), { street: "Av. Paulista", number: "1578", noNumber: false })
  assert.deepEqual(parseAddress1("Rua A, S/N"), { street: "Rua A", number: "", noNumber: true })
  assert.deepEqual(parseAddress1("Rua sem numero"), { street: "Rua sem numero", number: "", noNumber: false })
  assert.deepEqual(parseAddress1(null), { street: "", number: "", noNumber: false })
})

test("abas de pedidos usam só status reais do backend", () => {
  const o = (status: string, payment_status: string) => ({ status, payment_status })
  assert.equal(orderMatchesTab(o("pending", "not_paid"), "awaiting"), true)
  assert.equal(orderMatchesTab(o("pending", "captured"), "paid"), true)
  assert.equal(orderMatchesTab(o("pending", "captured"), "awaiting"), false)
  assert.equal(orderMatchesTab(o("pending", "partially_refunded"), "refunded"), true)
  assert.equal(orderMatchesTab(o("canceled", "not_paid"), "canceled"), true)
  assert.equal(orderMatchesTab(o("pending", "captured"), "all"), true)
})

test("moedas valem reais pela taxa real", () => {
  assert.equal(coinsToBRL(100, 100), 1)
  assert.equal(coinsToBRL(450, 100), 4.5)
  assert.equal(coinsToBRL(10, 0), 0)
})

test("filtra extrato por ganhos e gastos", () => {
  const l = [
    { id: "1", amount: 100 },
    { id: "2", amount: -50 },
  ]
  assert.deepEqual(filterLedger(l, "earned").map((t) => t.id), ["1"])
  assert.deepEqual(filterLedger(l, "spent").map((t) => t.id), ["2"])
  assert.equal(filterLedger(l, "all").length, 2)
})

test("próxima expiração: menor data futura de lançamento positivo", () => {
  const now = new Date("2026-12-13T00:00:00Z")
  const l = [
    { amount: 10, expires_at: "2026-12-01T00:00:00Z" },
    { amount: 10, expires_at: "2027-02-01T00:00:00Z" },
    { amount: 10, expires_at: "2027-01-01T00:00:00Z" },
    { amount: -5, expires_at: "2026-12-20T00:00:00Z" },
    { amount: 10, expires_at: null },
  ]
  assert.equal(nextExpiration(l, now), "2027-01-01T00:00:00Z")
  assert.equal(nextExpiration([{ amount: 10, expires_at: null }], now), null)
})

test("perfil: salvar só quando algo mudou", () => {
  const a = { first_name: "Ana", last_name: "S", phone: "(11) 91111-1111", gender: "", birth_date: "" }
  assert.equal(isProfileDirty(a, { ...a }), false)
  assert.equal(isProfileDirty(a, { ...a, first_name: " Ana " }), false)
  assert.equal(isProfileDirty(a, { ...a, gender: "f" }), true)
})

test("metadata do perfil manda \"\" para apagar (merge do Medusa)", () => {
  const m = buildProfileMetadata({ gender: "feminino", birth_date: "1990-01-01", outro: 1 }, { gender: "", birth_date: "" })
  assert.equal(m.gender, "")
  assert.equal(m.birth_date, "")
  assert.equal(m.outro, 1)
  assert.equal(buildProfileMetadata(null, { gender: "outros", birth_date: "" }).gender, "outros")
})

test("Pix não pago (authorized) aparece como Aguardando pagamento, nunca como autorizado", () => {
  const o = (status: string, payment_status: string) => ({ status, payment_status })
  assert.equal(paymentStatusLabel(o("pending", "authorized")), "Aguardando pagamento")
  assert.equal(paymentStatusLabel(o("pending", "partially_authorized")), "Aguardando pagamento")
  assert.equal(paymentStatusLabel(o("pending", "not_paid")), "Aguardando pagamento")
  assert.equal(paymentStatusLabel(o("pending", "awaiting")), "Aguardando pagamento")
  assert.equal(orderMatchesTab(o("pending", "authorized"), "awaiting"), true)
  assert.equal(orderMatchesTab(o("pending", "authorized"), "paid"), false)
})

test("rótulos de pagamento cobrem todos os payment_status do Medusa", () => {
  const o = (payment_status: string) => ({ status: "pending", payment_status })
  assert.equal(paymentStatusLabel(o("captured")), "Pago")
  assert.equal(paymentStatusLabel(o("partially_captured")), "Parcialmente pago")
  assert.equal(paymentStatusLabel(o("partially_refunded")), "Parcialmente reembolsado")
  assert.equal(paymentStatusLabel(o("refunded")), "Reembolsado")
  assert.equal(paymentStatusLabel(o("canceled")), "Cancelado")
  assert.equal(paymentStatusLabel(o("requires_action")), "Ação necessária")
  assert.equal(paymentStatusLabel(o("algo_novo")), "Status do pagamento indisponível")
  assert.equal(paymentStatusLabel({ status: "canceled", payment_status: "captured" }), "Cancelado")
})

test("saldo de moedas negativo: mostra 0 e sinaliza a dívida", () => {
  assert.deepEqual(coinsBalanceView(120), { shown: 120, owes: false })
  assert.deepEqual(coinsBalanceView(0), { shown: 0, owes: false })
  assert.deepEqual(coinsBalanceView(-240), { shown: 0, owes: true })
})

test("simulação de Pix: fechada por padrão", () => {
  assert.equal(isPixSimulationEnabled({}), false)
  assert.equal(isPixSimulationEnabled({ NODE_ENV: "production" }), false)
  assert.equal(isPixSimulationEnabled({ NODE_ENV: "test" }), false)
  assert.equal(isPixSimulationEnabled({ NODE_ENV: "development" }), true)
  assert.equal(isPixSimulationEnabled({ NODE_ENV: "production", NEXT_PUBLIC_ALLOW_PIX_SIMULATION: "true" }), true)
  assert.equal(isPixSimulationEnabled({ NODE_ENV: "production", NEXT_PUBLIC_ALLOW_PIX_SIMULATION: "1" }), false)
})
