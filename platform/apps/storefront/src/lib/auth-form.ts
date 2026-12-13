/**
 * Lógica pura dos formulários de login/cadastro (testável sem React).
 */

/** Tempo mínimo entre montar o formulário de cadastro e enviar (anti-bot). */
export const MIN_FILL_MS = 3000

/**
 * Aceita só caminho interno em `?next=` (evita open redirect). Recusa
 * controles/espaço (o navegador remove TAB/CR/LF e `/\t/evil` viraria
 * `//evil`) e confere por resolução de URL que a origem não muda.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/")) return "/"
  if (/[\u0000-\u0020\u007f\\]/.test(next)) return "/"
  if (next.startsWith("//")) return "/"
  try {
    const base = "https://x.invalid"
    const url = new URL(next, base)
    if (url.origin !== base) return "/"
    const out = url.pathname + url.search + url.hash
    return out.startsWith("//") ? "/" : out
  } catch {
    return "/"
  }
}

/**
 * Regra real de senha: o backend (`/store/customers/me/password`) exige
 * mínimo de 8 caracteres e o provider emailpass nativo não impõe outra.
 */
export const PASSWORD_MIN_LENGTH = 8

export function passwordChecks(password: string) {
  return [
    {
      id: "min8",
      label: `Mínimo de ${PASSWORD_MIN_LENGTH} caracteres`,
      ok: password.length >= PASSWORD_MIN_LENGTH,
    },
  ]
}

export function validatePassword(password: string): string | null {
  if (!password) return "Informe a senha."
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`
  }
  return null
}

export function looksLikeBot(opts: { honeypot: string; mountedAt: number; now: number }): boolean {
  if (opts.honeypot.trim() !== "") return true
  return opts.now - opts.mountedAt < MIN_FILL_MS
}

export function signupBonusFromLedger(
  ledger: { type: string; amount: number }[]
): number | null {
  const tx = ledger.find((t) => t.type === "signup_bonus" && t.amount > 0)
  return tx ? tx.amount : null
}

export function welcomeMessage(coins: number | null): string {
  if (!coins) return "Conta criada!"
  return `Conta criada! Você ganhou ${coins} ${coins === 1 ? "moeda" : "moedas"}.`
}
