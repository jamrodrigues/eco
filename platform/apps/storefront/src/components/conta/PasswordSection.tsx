"use client"

import { useState } from "react"
import { useFieldRefs } from "@/components/auth/useFieldRefs"
import Field from "@/components/auth/Field"
import ErrorBox from "@/components/auth/ErrorBox"
import { primaryButton } from "@/components/auth/styles"
import { changeMyPassword } from "@/lib/auth"
import { friendlyError } from "@/lib/errors"
import { passwordChecks, validatePassword } from "@/lib/auth-form"

export default function PasswordSection({
  token,
  onToast,
}: {
  token: string
  onToast: (m: string) => void
}) {
  const [oldPw, setOldPw] = useState("")
  const [pw, setPw] = useState("")
  const [confirm, setConfirm] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const fieldRefs = useFieldRefs()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!oldPw) errs.old = "Informe a senha atual."
    const pwErr = validatePassword(pw)
    if (pwErr) errs.pw = pwErr
    if (pw !== confirm) errs.confirm = "As senhas não conferem."
    setErrors(errs)
    setFormError(null)
    const first = ["old", "pw", "confirm"].find((k) => errs[k])
    if (first) {
      fieldRefs.focus(first)
      return
    }
    setSaving(true)
    try {
      await changeMyPassword(token, oldPw, pw)
      setOldPw("")
      setPw("")
      setConfirm("")
      onToast("Senha alterada.")
    } catch (err) {
      const msg = friendlyError(err, "Não foi possível trocar a senha.")
      if (/atual|incorret/i.test(msg)) {
        setErrors({ old: msg })
        fieldRefs.focus("old")
      } else {
        setFormError(msg)
      }
    } finally {
      setSaving(false)
    }
  }

  const checks = passwordChecks(pw)
  const ref = fieldRefs.register

  return (
    <div>
      <h2 className="font-bold text-lg text-ink">Trocar senha</h2>
      <p className="text-sm text-textSecondary mb-5">
        Para sua segurança, confirme a senha atual antes de definir uma nova.
      </p>
      <form onSubmit={handleSubmit} noValidate className="space-y-4 max-w-md">
        {formError && <ErrorBox>{formError}</ErrorBox>}
        <Field id="senha-atual" label="Senha atual" type="password" value={oldPw} onChange={setOldPw} autoComplete="current-password" error={errors.old} inputRef={ref("old")} />
        <Field
          id="senha-nova"
          label="Nova senha"
          type="password"
          value={pw}
          onChange={setPw}
          autoComplete="new-password"
          error={errors.pw}
          inputRef={ref("pw")}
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
        <Field id="senha-confirmar" label="Confirmar nova senha" type="password" value={confirm} onChange={setConfirm} autoComplete="new-password" error={errors.confirm} inputRef={ref("confirm")} />
        <button type="submit" disabled={saving} aria-busy={saving} className={`${primaryButton} md:w-auto md:px-8`}>
          {saving ? "Salvando..." : "Trocar senha"}
        </button>
      </form>
    </div>
  )
}
