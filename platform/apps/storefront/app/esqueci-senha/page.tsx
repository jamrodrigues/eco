"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import AuthShell from "@/components/auth/AuthShell"
import Field from "@/components/auth/Field"
import { primaryButton, touchLink } from "@/components/auth/styles"
import { requestPasswordReset } from "@/lib/auth"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function EsqueciSenhaPage() {
  const [email, setEmail] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const emailRef = useRef<HTMLInputElement | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!EMAIL_RE.test(email.trim())) {
      setError(email.trim() ? "Digite um e-mail válido, como nome@email.com." : "Informe seu e-mail.")
      emailRef.current?.focus()
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await requestPasswordReset(email.trim())
    } catch {
      // Não revela se o e-mail existe ou não — mesma mensagem sempre.
    } finally {
      setSent(true)
      setSubmitting(false)
    }
  }

  return (
    <AuthShell>
      <h1 className="font-bold text-lg text-ink mb-1">Esqueci minha senha</h1>
      {sent ? (
        <div role="status">
          <p className="text-sm text-ink mt-3">
            Se esse e-mail tiver uma conta, enviamos um link para redefinir a senha. Confira sua
            caixa de entrada e também a caixa de spam.
          </p>
          <div className="text-center mt-4">
            <Link href="/login" className={touchLink}>
              Voltar para o login
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4 mt-3">
          <p className="text-sm text-textSecondary">Informe o e-mail do seu cadastro.</p>
          <Field
            id="esq-email"
            label="E-mail"
            type="email"
            value={email}
            onChange={setEmail}
            autoComplete="email"
            inputMode="email"
            error={error}
            inputRef={(el) => {
              emailRef.current = el
            }}
          />
          <button type="submit" disabled={submitting} aria-busy={submitting} className={primaryButton}>
            {submitting ? "Enviando..." : "Enviar link de redefinição"}
          </button>
          <div className="text-center">
            <Link href="/login" className={touchLink}>
              Voltar para o login
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  )
}
