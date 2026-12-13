"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams, useRouter } from "next/navigation"
import { brandConfig } from "@/config/brand.config"
import AuthShell from "@/components/auth/AuthShell"
import Field from "@/components/auth/Field"
import ErrorBox from "@/components/auth/ErrorBox"
import { primaryButton, touchLink } from "@/components/auth/styles"
import { loginCustomer, registerCustomer } from "@/lib/auth"
import { getMyCoins } from "@/lib/coins"
import { friendlyError } from "@/lib/errors"
import {
  safeNext,
  validatePassword,
  passwordChecks,
  looksLikeBot,
  signupBonusFromLedger,
  welcomeMessage,
} from "@/lib/auth-form"

type Mode = "password" | "register"
type Errors = Record<string, string>

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  )
}

function useFieldFocus() {
  const refs = useRef<Record<string, HTMLInputElement | null>>({})
  const register = (name: string) => (el: HTMLInputElement | null) => {
    refs.current[name] = el
  }
  const focusFirst = (errors: Errors, order: string[]) => {
    const first = order.find((k) => errors[k])
    if (first) refs.current[first]?.focus()
  }
  const focus = (name: string) => refs.current[name]?.focus()
  return { register, focusFirst, focus }
}

function LoginForm() {
  const [mode, setMode] = useState<Mode>("password")
  const searchParams = useSearchParams()
  const next = safeNext(searchParams.get("next"))
  const [welcome, setWelcome] = useState<string | null>(null)
  const router = useRouter()

  // A aba "Cadastrar-se" é a mesma rota: o título acompanha o modo.
  useEffect(() => {
    document.title = `${mode === "register" ? "Criar conta" : "Entrar"} — ${brandConfig.storeName}`
  }, [mode])

  useEffect(() => {
    if (!welcome) return
    const t = setTimeout(() => router.push(next), 3500)
    return () => clearTimeout(t)
  }, [welcome, next, router])

  if (welcome) {
    return (
      <AuthShell>
        <div role="status" className="text-center py-4">
          <h1 className="font-bold text-lg text-ink mb-2">{welcome}</h1>
          <p className="text-sm text-textSecondary mb-4">Você já está logado. Boas compras!</p>
          <button type="button" onClick={() => router.push(next)} className={primaryButton}>
            Continuar
          </button>
        </div>
      </AuthShell>
    )
  }

  const tab = (m: Mode) =>
    `flex-1 min-h-12 text-sm font-semibold border-b-2 ${
      mode === m ? "text-link border-link" : "text-textSecondary border-transparent"
    }`

  return (
    <AuthShell>
      <h1 className="sr-only">{mode === "register" ? "Criar conta" : "Entrar"}</h1>
      <div role="tablist" aria-label="Entrar ou cadastrar" className="flex mb-4 border-b border-black/[.09]">
        <button
          type="button"
          role="tab"
          id="tab-entrar"
          aria-selected={mode === "password"}
          aria-controls="painel-auth"
          onClick={() => setMode("password")}
          className={tab("password")}
        >
          Entrar com senha
        </button>
        <button
          type="button"
          role="tab"
          id="tab-cadastro"
          aria-selected={mode === "register"}
          aria-controls="painel-auth"
          onClick={() => setMode("register")}
          className={tab("register")}
        >
          Cadastrar-se
        </button>
      </div>
      <div id="painel-auth" role="tabpanel" aria-labelledby={mode === "register" ? "tab-cadastro" : "tab-entrar"}>
        {mode === "register" ? (
          <RegisterPanel onDone={setWelcome} />
        ) : (
          <LoginPanel next={next} />
        )}
      </div>
    </AuthShell>
  )
}

function LoginPanel({ next }: { next: string }) {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const { register, focusFirst, focus } = useFieldFocus()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs: Errors = {}
    if (!email.trim()) errs.email = "Informe seu e-mail."
    else if (!EMAIL_RE.test(email.trim())) errs.email = "Digite um e-mail válido, como nome@email.com."
    if (!password) errs.password = "Informe sua senha."
    setErrors(errs)
    setFormError(null)
    if (Object.keys(errs).length) {
      focusFirst(errs, ["email", "password"])
      return
    }
    setSubmitting(true)
    try {
      await loginCustomer(email.trim(), password)
      router.push(next)
    } catch (err) {
      setFormError(friendlyError(err, "Não foi possível entrar. Tente novamente."))
      focus("password")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && <ErrorBox>{formError}</ErrorBox>}
      <Field
        id="login-email"
        label="E-mail"
        type="email"
        value={email}
        onChange={setEmail}
        autoComplete="username"
        inputMode="email"
        error={errors.email}
        inputRef={register("email")}
      />
      <Field
        id="login-senha"
        label="Senha"
        type="password"
        value={password}
        onChange={setPassword}
        autoComplete="current-password"
        error={errors.password}
        inputRef={register("password")}
      />
      <button type="submit" disabled={submitting} aria-busy={submitting} className={primaryButton}>
        {submitting ? "Entrando..." : "Entrar"}
      </button>
      <div className="text-center">
        <Link href="/esqueci-senha" className={touchLink}>
          Esqueci minha senha
        </Link>
      </div>
    </form>
  )
}

function RegisterPanel({ onDone }: { onDone: (msg: string) => void }) {
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")
  const [privacy, setPrivacy] = useState(false)
  const [marketing, setMarketing] = useState(false)
  const [honeypot, setHoneypot] = useState("")
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const mountedAt = useRef(0)
  const { register, focusFirst } = useFieldFocus()

  useEffect(() => {
    mountedAt.current = Date.now()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)

    // Proteção invisível (só no cliente: o cadastro usa as rotas nativas do Medusa).
    if (looksLikeBot({ honeypot, mountedAt: mountedAt.current, now: Date.now() })) {
      setFormError("Não foi possível criar a conta agora. Aguarde alguns segundos e tente de novo.")
      return
    }

    const errs: Errors = {}
    if (!firstName.trim()) errs.firstName = "Informe seu nome."
    if (!lastName.trim()) errs.lastName = "Informe seu sobrenome."
    if (!email.trim()) errs.email = "Informe seu e-mail."
    else if (!EMAIL_RE.test(email.trim())) errs.email = "Digite um e-mail válido, como nome@email.com."
    const pwErr = validatePassword(password)
    if (pwErr) errs.password = pwErr
    if (!privacy) errs.privacy = "Aceite a Política de Privacidade para criar sua conta."
    setErrors(errs)
    if (Object.keys(errs).length) {
      focusFirst(errs, ["firstName", "lastName", "email", "password", "privacy"])
      return
    }

    setSubmitting(true)
    try {
      const token = await registerCustomer({
        email: email.trim(),
        password,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone,
        privacy_accepted: privacy,
        marketing_consent: marketing,
      })
      onDone(welcomeMessage(await fetchSignupBonus(token)))
    } catch (err) {
      setFormError(friendlyError(err, "Não foi possível criar sua conta. Tente novamente."))
    } finally {
      setSubmitting(false)
    }
  }

  const checks = passwordChecks(password)

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && <ErrorBox>{formError}</ErrorBox>}
      <div className="grid grid-cols-2 gap-3">
        <Field
          id="reg-nome"
          label="Nome"
          value={firstName}
          onChange={setFirstName}
          autoComplete="given-name"
          error={errors.firstName}
          inputRef={register("firstName")}
        />
        <Field
          id="reg-sobrenome"
          label="Sobrenome"
          value={lastName}
          onChange={setLastName}
          autoComplete="family-name"
          error={errors.lastName}
          inputRef={register("lastName")}
        />
      </div>
      <Field
        id="reg-email"
        label="E-mail"
        type="email"
        value={email}
        onChange={setEmail}
        autoComplete="email"
        inputMode="email"
        error={errors.email}
        inputRef={register("email")}
      />
      <Field
        id="reg-telefone"
        label="Telefone"
        type="tel"
        value={phone}
        onChange={setPhone}
        autoComplete="tel"
        inputMode="tel"
        optional
      />
      <Field
        id="reg-senha"
        label="Senha"
        type="password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        error={errors.password}
        inputRef={register("password")}
        hint={
          <ul>
            {checks.map((c) => (
              <li key={c.id} className={c.ok ? "text-ink font-semibold" : undefined}>
                <span aria-hidden="true">{c.ok ? "✓ " : "• "}</span>
                {c.label}
                <span className="sr-only">{c.ok ? " (atendido)" : " (pendente)"}</span>
              </li>
            ))}
          </ul>
        }
      />

      {/* Honeypot: fora da tela, ignorado por leitores de tela e teclado. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", top: "auto", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor="reg-site">Não preencha este campo</label>
        <input
          id="reg-site"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      <div>
        <label className="flex items-start gap-3 text-sm text-ink min-h-11 cursor-pointer">
          <input
            ref={register("privacy")}
            type="checkbox"
            checked={privacy}
            onChange={(e) => setPrivacy(e.target.checked)}
            aria-invalid={errors.privacy ? true : undefined}
            aria-describedby={errors.privacy ? "reg-privacidade-erro" : undefined}
            className="mt-0.5 h-6 w-6 shrink-0 accent-action"
          />
          <span className="pt-0.5">
            Li e aceito a{" "}
            <Link href="/institucional/privacidade" target="_blank" className="text-link underline font-semibold">
              Política de Privacidade
            </Link>
            .
          </span>
        </label>
        {errors.privacy && (
          <p id="reg-privacidade-erro" className="text-sm text-danger mt-1">
            {errors.privacy}
          </p>
        )}
      </div>
      <label className="flex items-start gap-3 text-sm text-ink min-h-11 cursor-pointer">
        <input
          type="checkbox"
          checked={marketing}
          onChange={(e) => setMarketing(e.target.checked)}
          className="mt-0.5 h-6 w-6 shrink-0 accent-action"
        />
        <span className="pt-0.5">Quero receber ofertas e novidades por e-mail (opcional).</span>
      </label>

      <button type="submit" disabled={submitting} aria-busy={submitting} className={primaryButton}>
        {submitting ? "Criando conta..." : "Criar conta"}
      </button>
    </form>
  )
}

/**
 * Bônus real do cadastro: o backend credita as moedas num subscriber
 * assíncrono, então consulta o extrato algumas vezes. Sem resposta, a
 * mensagem sai sem número (nunca inventa).
 */
async function fetchSignupBonus(token: string): Promise<number | null> {
  for (let i = 0; i < 4; i++) {
    try {
      const { ledger } = await getMyCoins(token)
      const bonus = signupBonusFromLedger(ledger)
      if (bonus) return bonus
    } catch {
      return null
    }
    await new Promise((r) => setTimeout(r, 700))
  }
  return null
}
