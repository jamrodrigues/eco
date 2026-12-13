import test from "node:test"
import assert from "node:assert/strict"
import { getFallbackInstitutionalPage, INSTITUTIONAL_FALLBACK } from "./institutional-fallback.ts"

test("páginas legais exigidas existem (cadastro, cookies, rodapé)", () => {
  for (const slug of ["privacidade", "termos", "cookies", "politicas", "devolucoes-reembolsos", "entrega", "pagamento", "fale-conosco", "central-de-ajuda", "como-comprar", "sobre-nos"]) {
    const p = getFallbackInstitutionalPage(slug)
    assert.ok(p && p.title && p.body.length > 0, `faltou ${slug}`)
  }
})

test("apelidos resolvem para a página certa; slug desconhecido é null", () => {
  assert.equal(getFallbackInstitutionalPage("trocas")?.title, "Trocas, Devoluções e Garantia")
  assert.equal(getFallbackInstitutionalPage("carreiras"), null)
})

test("textos legais avisam que são provisórios e não inventam contato", () => {
  for (const slug of ["privacidade", "termos", "cookies"]) {
    const text = INSTITUTIONAL_FALLBACK[slug].body.join("\n")
    assert.match(text, /Versão provisória/)
    assert.match(text, /\[TELEFONE\/WHATSAPP A DEFINIR\]/)
    assert.doesNotMatch(text, /\(\d{2}\)\s?\d{4,5}-?\d{4}/)
  }
})

test("dados reais da empresa nos termos; contato pendente segue marcado", () => {
  const termos = INSTITUTIONAL_FALLBACK.termos.body.join("\n")
  assert.match(termos, /Vrumm Motos/)
  assert.match(termos, /69\.233\.612\/0001-20/)
  assert.match(termos, /Satuba/)
  assert.match(termos, /\[TELEFONE\/WHATSAPP A DEFINIR\]/)
  assert.match(INSTITUTIONAL_FALLBACK.privacidade.body.join("\n"), /\[A DEFINIR\]/)
})

test("nenhuma página promete frete grátis fora da retirada na loja", () => {
  for (const [slug, page] of Object.entries(INSTITUTIONAL_FALLBACK)) {
    const text = page.body.join("\n")
    assert.doesNotMatch(text, /frete gr[áa]tis|cupom de frete/i, `${slug} promete frete grátis`)
  }
})

test("trocas citam arrependimento de 7 dias e prazos legais do CDC", () => {
  const t = INSTITUTIONAL_FALLBACK["devolucoes-reembolsos"].body.join("\n")
  assert.match(t, /7 dias corridos/)
  assert.match(t, /art\. 49/)
  assert.match(t, /90 dias/)
  assert.match(t, /30 dias/)
})
