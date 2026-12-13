"use client"

import { useRef, useState } from "react"
import Field from "@/components/auth/Field"
import ErrorBox from "@/components/auth/ErrorBox"
import { primaryButton } from "@/components/auth/styles"
import { updateMyProfile, type CurrentCustomer } from "@/lib/auth"
import { friendlyError } from "@/lib/errors"
import { buildProfileMetadata, isProfileDirty, maskPhone, type ProfileForm } from "@/lib/account"

const GENDERS = [
  { value: "feminino", label: "Feminino" },
  { value: "masculino", label: "Masculino" },
  { value: "outros", label: "Outro" },
  { value: "", label: "Prefiro não informar" },
]

function formFrom(c: CurrentCustomer): ProfileForm {
  const m = (c.metadata || {}) as Record<string, unknown>
  return {
    first_name: c.first_name || "",
    last_name: c.last_name || "",
    phone: c.phone ? maskPhone(c.phone) : "",
    gender: typeof m.gender === "string" ? m.gender : "",
    birth_date: typeof m.birth_date === "string" ? m.birth_date : "",
  }
}

export default function ProfileSection({
  customer,
  token,
  onSaved,
  onToast,
}: {
  customer: CurrentCustomer
  token: string
  onSaved: (c: CurrentCustomer) => void
  onToast: (m: string) => void
}) {
  const [initial, setInitial] = useState(() => formFrom(customer))
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const refs = useRef<Record<string, HTMLInputElement | null>>({})
  const dirty = isProfileDirty(initial, form)
  const set = (patch: Partial<ProfileForm>) => setForm((f) => ({ ...f, ...patch }))

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!form.first_name.trim()) errs.first_name = "Informe seu nome."
    if (!form.last_name.trim()) errs.last_name = "Informe seu sobrenome."
    const phoneDigits = form.phone.replace(/\D/g, "")
    if (phoneDigits && phoneDigits.length < 10) errs.phone = "Telefone incompleto. Use DDD + número."
    setErrors(errs)
    setFormError(null)
    const first = ["first_name", "last_name", "phone"].find((k) => errs[k])
    if (first) {
      refs.current[first]?.focus()
      return
    }
    setSaving(true)
    try {
      const metadata = buildProfileMetadata(customer.metadata, form)
      const updated = await updateMyProfile(token, {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        ...(phoneDigits ? { phone: form.phone } : {}),
        metadata,
      })
      onSaved(updated)
      const next = { ...form, first_name: form.first_name.trim(), last_name: form.last_name.trim() }
      setInitial(next)
      setForm(next)
      onToast("Perfil salvo.")
    } catch (err) {
      setFormError(friendlyError(err, "Não foi possível salvar o perfil."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <h2 className="font-bold text-lg text-ink">Meu perfil</h2>
      <p className="text-sm text-textSecondary mb-5">Gerenciar e proteger sua conta</p>
      <form onSubmit={handleSave} noValidate className="space-y-4 max-w-xl">
        {formError && <ErrorBox>{formError}</ErrorBox>}
        <Field
          id="perfil-nome"
          label="Nome"
          inline
          value={form.first_name}
          onChange={(v) => set({ first_name: v })}
          autoComplete="given-name"
          error={errors.first_name}
          inputRef={(el) => {
            refs.current.first_name = el
          }}
        />
        <Field
          id="perfil-sobrenome"
          label="Sobrenome"
          inline
          value={form.last_name}
          onChange={(v) => set({ last_name: v })}
          autoComplete="family-name"
          error={errors.last_name}
          inputRef={(el) => {
            refs.current.last_name = el
          }}
        />
        <Field
          id="perfil-email"
          label="E-mail"
          inline
          type="email"
          value={customer.email}
          onChange={() => {}}
          disabled
          hint="O e-mail é o seu login e não pode ser alterado por aqui."
        />
        <Field
          id="perfil-telefone"
          label="Telefone"
          inline
          type="tel"
          value={form.phone}
          onChange={(v) => set({ phone: maskPhone(v) })}
          autoComplete="tel"
          inputMode="tel"
          optional
          placeholder="(00) 00000-0000"
          error={errors.phone}
          inputRef={(el) => {
            refs.current.phone = el
          }}
        />
        <fieldset className="md:grid md:grid-cols-[160px_1fr] md:gap-x-4">
          <legend className="text-sm font-semibold text-ink mb-1 md:float-left md:w-[160px] md:text-right md:mb-0">
            Sexo <span className="font-normal text-textSecondary">(opcional)</span>
          </legend>
          <div className="md:col-start-2 flex flex-wrap gap-x-5">
            {GENDERS.map((g) => (
              <label key={g.label} className="inline-flex items-center gap-2 min-h-11 text-sm text-ink cursor-pointer">
                <input
                  type="radio"
                  name="perfil-sexo"
                  checked={form.gender === g.value}
                  onChange={() => set({ gender: g.value })}
                  className="h-5 w-5 accent-action"
                />
                {g.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="md:grid md:grid-cols-[160px_1fr] md:gap-x-4">
          <div className="md:col-start-2">
            <button type="submit" disabled={!dirty || saving} aria-busy={saving} className={`${primaryButton} md:w-auto md:px-8 disabled:bg-black/20 disabled:text-textSecondary`}>
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
