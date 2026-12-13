/**
 * Tradução central de erros do backend (Medusa devolve mensagens em inglês)
 * para pt-BR. Toda tela de conta, carrinho e checkout deve exibir erros
 * através de `friendlyError`, nunca `err.message` cru.
 *
 * Ordem: 1) padrões conhecidos; 2) mensagem que já está em português
 * (as rotas customizadas do backend já respondem em pt-BR) passa direto;
 * 3) fallback genérico em pt-BR.
 */

export const GENERIC_ERROR = "Algo deu errado. Tente novamente em instantes."

const PATTERNS: { test: RegExp; message: string }[] = [
  {
    test: /invalid email or password|invalid credentials|incorrect (email|password)/i,
    message: "E-mail ou senha incorretos. Confira os dados ou use “Esqueci minha senha”.",
  },
  {
    test: /already exists|already registered|duplicate/i,
    message: "Já existe uma conta com este e-mail. Tente entrar ou recupere sua senha.",
  },
  {
    test: /promotion code .* (is )?invalid|promotion .* not found|invalid promo|promo.*invalid/i,
    message: "Este cupom não é válido ou não está disponível no momento.",
  },
  {
    test: /already completed|cart.* completed/i,
    message: "Este carrinho já foi finalizado. Atualize a página para começar um novo.",
  },
  {
    test: /inventory|out of stock|insufficient stock|not enough stock/i,
    message: "Um dos itens não tem estoque suficiente. Ajuste a quantidade e tente novamente.",
  },
  {
    test: /password.*(short|least|length|weak)/i,
    message: "A senha é muito curta. Use pelo menos 8 caracteres.",
  },
  {
    test: /unauthorized|unauthenticated|invalid token|jwt|token.*expired|session expired/i,
    message: "Sua sessão expirou. Entre novamente para continuar.",
  },
  {
    test: /not found/i,
    message: "Não encontramos o que você procurava. Atualize a página e tente de novo.",
  },
  {
    test: /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|timed out/i,
    message: "Não foi possível falar com a loja. Verifique sua conexão e tente novamente.",
  },
  {
    test: /invalid request|validation|must be|is required|should not be empty/i,
    message: "Alguns dados estão inválidos. Confira os campos e tente novamente.",
  },
  {
    test: /payment/i,
    message: "Não foi possível processar o pagamento. Tente novamente ou escolha outra forma de pagamento.",
  },
]

// Palavras muito comuns em português e raras em mensagens técnicas em inglês.
const PT_HINT =
  /[áàâãéêíóôõúç]|\b(não|nao|senha|informe|preencha|precisa|carrinho|endereço|cliente|sessão|pedido|inválid|obrigatório|tente|cupom|moedas|erro ao|não foi possível)\b/i

function rawMessage(err: unknown): string {
  if (typeof err === "string") return err
  if (err instanceof Error) return err.message
  if (err && typeof err === "object" && "message" in err) {
    const m = (err as { message?: unknown }).message
    return typeof m === "string" ? m : ""
  }
  return ""
}

export function friendlyError(err: unknown, fallback: string = GENERIC_ERROR): string {
  const msg = rawMessage(err).trim()
  if (!msg) return fallback
  for (const p of PATTERNS) {
    if (p.test.test(msg)) return p.message
  }
  if (PT_HINT.test(msg)) return msg
  return fallback
}
