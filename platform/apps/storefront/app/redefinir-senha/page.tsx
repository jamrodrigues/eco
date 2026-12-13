"use client"

import { Suspense, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import AuthShell from "@/components/auth/AuthShell"
import Field from "@/components/auth/Field"
import ErrorBox from "@/components/auth/ErrorBox"
import { primaryButton, touchLink } from "@/components/auth/styles"
import { passwordChecks, validatePassword } from "@/lib/auth-form"
import { confirmPasswordReset } from "@/lib/auth"
import { friendlyError } from "@/lib/errors"

export default function RedefinirSenhaPage() {
  return (
    <Suspense fallback={null}>
      <RedefinirSenhaForm />
    </Suspense>
  )
}

function RedefinirSenhaForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get("token") || ""
  const email = searchParams.get("email") || ""

  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirm?: string }>({})
  const passwordRef = useRef<HTMLInputElement | null>(null)
  const confirmRef = useRef<HTMLInputElement | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs: { password?: string; confirm?: string } = {}
    const pwErr = validatePassword(password)
    if (pwErr) errs.password = pwErr
    if (password !== confirmPassword) errs.confirm = "As senhas não coincidem."
    setFieldErrors(errs)
    setError(null)
    if (errs.password || errs.confirm) {
      ;(errs.password ? passwordRef : confirmRef).current?.focus()
      return
    }
    setSubmitting(true)
    try {
      await confirmPasswordReset(token, email, password)
      setDone(true)
    } catch (err) {
      setError(friendlyError(err, "Não foi possível redefinir a senha. O link pode ter expirado."))
    } finally {
      setSubmitting(false)
    }
  }

  const checks = passwordChecks(password)

  return (
    <AuthShell>
      <h1 className="font-bold text-lg text-ink mb-1">Redefinir senha</h1>

      {!token || !email ? (
        <div role="alert" className="mt-3">
          <p className="text-sm text-danger">
            Link inválido ou expirado. Peça um novo link para redefinir a senha.
          </p>
          <div className="text-center mt-4">
            <Link href="/esqueci-senha" className={touchLink}>
              Esqueci minha senha
            </Link>
          </div>
        </div>
      ) : done ? (
        <div role="status">
          <p className="text-sm text-ink mt-3">Senha redefinida! Já pode entrar com a nova senha.</p>
          <button type="button" onClick={() => router.push("/login")} className={`${primaryButton} mt-4`}>
            Ir para o login
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4 mt-3">
          {error && <ErrorBox>{error}</ErrorBox>}
          <Field
            id="red-senha"
            label="Nova senha"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            error={fieldErrors.password}
            inputRef={(el) => {
              passwordRef.current = el
            }}
            hint={
              <ul>
                {checks.map((c) => (
                  <li key={c.id} className={c.ok ? "text-ink font-semibold" : undefined}>
                    <span aria-hidden="true">{c.ok ? "✓ " : "• "}</span>
                    {c.label}
                  </li>
                ))}
              </ul>
            }
          />
          <Field
            id="red-confirmar"
            label="Confirmar nova senha"
            type="password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            error={fieldErrors.confirm}
            inputRef={(el) => {
              confirmRef.current = el
            }}
          />
          <button type="submit" disabled={submitting} aria-busy={submitting} className={primaryButton}>
            {submitting ? "Salvando..." : "Redefinir senha"}
          </button>
        </form>
      )}
    </AuthShell>
  )
}
