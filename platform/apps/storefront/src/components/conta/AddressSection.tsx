"use client"

import { useState } from "react"
import { useFieldRefs } from "@/components/auth/useFieldRefs"
import Field from "@/components/auth/Field"
import ErrorBox from "@/components/auth/ErrorBox"
import { primaryButton } from "@/components/auth/styles"
import {
  createMyAddress,
  deleteMyAddress,
  listMyAddresses,
  updateMyAddress,
  type AddressInput,
  type CustomerAddress,
} from "@/lib/addresses"
import { getShippingByCep } from "@/lib/medusa"
import { friendlyError } from "@/lib/errors"
import { buildAddress1, isValidCep, maskCep, maskPhone, parseAddress1 } from "@/lib/account"
import type { CurrentCustomer } from "@/lib/auth"

type Form = {
  fullName: string
  phone: string
  cep: string
  uf: string
  city: string
  neighborhood: string
  street: string
  number: string
  noNumber: boolean
  complement: string
  reference: string
  kind: "Residencial" | "Comercial" | ""
  isDefault: boolean
}

function emptyForm(customer: CurrentCustomer): Form {
  return {
    fullName: [customer.first_name, customer.last_name].filter(Boolean).join(" "),
    phone: customer.phone ? maskPhone(customer.phone) : "",
    cep: "",
    uf: "",
    city: "",
    neighborhood: "",
    street: "",
    number: "",
    noNumber: false,
    complement: "",
    reference: "",
    kind: "",
    isDefault: false,
  }
}

function formFromAddress(a: CustomerAddress): Form {
  const p = parseAddress1(a.address_1)
  const m = (a.metadata || {}) as Record<string, unknown>
  return {
    fullName: [a.first_name, a.last_name].filter(Boolean).join(" "),
    phone: a.phone ? maskPhone(a.phone) : "",
    cep: maskCep(a.postal_code || ""),
    uf: (a.province || "").toUpperCase().slice(0, 2),
    city: a.city || "",
    neighborhood: typeof m.neighborhood === "string" ? m.neighborhood : "",
    street: p.street,
    number: p.number,
    noNumber: p.noNumber,
    complement: a.address_2 || "",
    reference: typeof m.reference === "string" ? m.reference : "",
    kind: a.address_name === "Residencial" || a.address_name === "Comercial" ? a.address_name : "",
    isDefault: a.is_default_shipping,
  }
}

function toInput(f: Form): AddressInput {
  const parts = f.fullName.trim().split(/\s+/)
  return {
    address_name: f.kind || undefined,
    first_name: parts[0] || "",
    last_name: parts.slice(1).join(" "),
    phone: f.phone || undefined,
    address_1: buildAddress1(f.street, f.number, f.noNumber),
    address_2: f.complement.trim() || undefined,
    city: f.city.trim(),
    province: f.uf.trim().toUpperCase(),
    postal_code: f.cep,
    country_code: "br",
    is_default_shipping: f.isDefault,
    // O checkout lê o bairro daqui (addressFromSaved).
    metadata: { neighborhood: f.neighborhood.trim(), reference: f.reference.trim() },
  }
}

export default function AddressSection({
  customer,
  token,
  addresses,
  onChange,
  onToast,
}: {
  customer: CurrentCustomer
  token: string
  addresses: CustomerAddress[]
  onChange: (a: CustomerAddress[]) => void
  onToast: (m: string) => void
}) {
  const [editing, setEditing] = useState<{ id: string | null; form: Form } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)

  async function refresh() {
    onChange(await listMyAddresses(token))
  }

  async function handleDelete(id: string) {
    setListError(null)
    try {
      await deleteMyAddress(token, id)
      setConfirmDelete(null)
      await refresh()
      onToast("Endereço excluído.")
    } catch (e) {
      setListError(friendlyError(e, "Não foi possível excluir o endereço."))
    }
  }

  async function handleDefault(a: CustomerAddress) {
    setListError(null)
    try {
      await updateMyAddress(token, a.id, { is_default_shipping: true })
      await refresh()
      onToast("Endereço padrão atualizado.")
    } catch (e) {
      setListError(friendlyError(e, "Não foi possível definir o endereço padrão."))
    }
  }

  if (editing) {
    return (
      <AddressForm
        initial={editing.form}
        editingId={editing.id}
        token={token}
        onCancel={() => setEditing(null)}
        onSaved={async () => {
          setEditing(null)
          await refresh()
          onToast("Endereço salvo.")
        }}
      />
    )
  }

  const btn =
    "inline-flex items-center min-h-11 px-3 text-sm font-semibold text-link underline"

  return (
    <div>
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="font-bold text-lg text-ink">Meus endereços</h2>
          <p className="text-sm text-textSecondary">Usados para preencher a entrega no checkout</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ id: null, form: { ...emptyForm(customer), isDefault: addresses.length === 0 } })}
          className="shrink-0 min-h-11 px-4 bg-action hover:bg-action-hover text-white text-sm font-semibold rounded"
        >
          + Adicionar endereço
        </button>
      </div>
      {listError && <ErrorBox>{listError}</ErrorBox>}

      {addresses.length === 0 ? (
        <p className="text-sm text-textSecondary py-8 text-center">
          Você ainda não tem endereços salvos. Adicione um para agilizar suas compras.
        </p>
      ) : (
        <ul className="space-y-3 mt-3">
          {addresses.map((a) => {
            const m = (a.metadata || {}) as Record<string, unknown>
            const bairro = typeof m.neighborhood === "string" ? m.neighborhood : ""
            return (
              <li key={a.id} className="border border-black/[.12] rounded p-4 text-sm">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold text-ink">
                    {[a.first_name, a.last_name].filter(Boolean).join(" ")}
                    {a.phone && <span className="font-normal text-textSecondary"> | {a.phone}</span>}
                  </p>
                  {a.is_default_shipping && (
                    <span className="text-xs font-semibold text-action border border-action rounded px-2 py-0.5">
                      Padrão
                    </span>
                  )}
                  {a.address_name && (
                    <span className="text-xs text-textSecondary border border-black/[.15] rounded px-2 py-0.5">
                      {a.address_name}
                    </span>
                  )}
                </div>
                <p className="text-textSecondary mt-1">
                  {a.address_1}
                  {a.address_2 ? ` - ${a.address_2}` : ""}
                </p>
                <p className="text-textSecondary">
                  {[bairro, a.city].filter(Boolean).join(", ")}
                  {a.province ? ` - ${a.province}` : ""} · CEP {maskCep(a.postal_code || "")}
                </p>
                <div className="flex flex-wrap gap-x-2 mt-2 -ml-3">
                  <button type="button" className={btn} onClick={() => setEditing({ id: a.id, form: formFromAddress(a) })}>
                    Editar
                  </button>
                  {!a.is_default_shipping && (
                    <button type="button" className={btn} onClick={() => handleDefault(a)}>
                      Definir como padrão
                    </button>
                  )}
                  {confirmDelete === a.id ? (
                    <span className="inline-flex items-center gap-1">
                      <button type="button" className="min-h-11 px-3 text-sm font-semibold text-danger underline" onClick={() => handleDelete(a.id)}>
                        Confirmar exclusão
                      </button>
                      <button type="button" className={btn} onClick={() => setConfirmDelete(null)}>
                        Cancelar
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="inline-flex items-center min-h-11 px-3 text-sm font-semibold text-danger underline" onClick={() => setConfirmDelete(a.id)}>
                      Excluir
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function AddressForm({
  initial,
  editingId,
  token,
  onCancel,
  onSaved,
}: {
  initial: Form
  editingId: string | null
  token: string
  onCancel: () => void
  onSaved: () => Promise<void>
}) {
  const [f, setF] = useState<Form>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [cepHint, setCepHint] = useState<string | null>(null)
  const [cepLoading, setCepLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const fieldRefs = useFieldRefs()
  const ref = fieldRefs.register
  const set = (patch: Partial<Form>) => setF((cur) => ({ ...cur, ...patch }))

  async function lookupCep(value: string) {
    if (!isValidCep(value)) return
    setCepLoading(true)
    setCepHint(null)
    try {
      const { address } = await getShippingByCep(value.replace(/\D/g, ""))
      const street = address?.logradouro || ""
      if (!street && !address?.cidade) {
        setCepHint("Não foi possível buscar o endereço agora. Preencha os campos manualmente.")
        return
      }
      setF((cur) => ({
        ...cur,
        street: street || cur.street,
        neighborhood: address?.bairro || cur.neighborhood,
        city: address?.cidade || cur.city,
        uf: (address?.uf || cur.uf).toUpperCase(),
      }))
      setErrors((e) => ({ ...e, cep: "" }))
      // Rua preenchida: o próximo passo é o número; sem rua, o campo da rua.
      setTimeout(() => fieldRefs.focus(street ? "number" : "street"), 0)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ""
      setCepHint(
        /n[ãa]o encontrado|404/i.test(msg)
          ? "CEP não encontrado. Confira os números ou preencha o endereço manualmente."
          : "Não foi possível buscar o endereço agora. Preencha os campos manualmente."
      )
    } finally {
      setCepLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const nameParts = f.fullName.trim().split(/\s+/).filter(Boolean)
    if (nameParts.length < 2) errs.fullName = "Informe nome e sobrenome."
    const ph = f.phone.replace(/\D/g, "")
    if (ph.length < 10) errs.phone = "Informe o telefone com DDD."
    if (!isValidCep(f.cep)) errs.cep = "Informe um CEP com 8 números."
    if (!/^[A-Za-z]{2}$/.test(f.uf.trim())) errs.uf = "Use a sigla do estado, ex.: SP."
    if (!f.city.trim()) errs.city = "Informe a cidade."
    if (!f.neighborhood.trim()) errs.neighborhood = "Informe o bairro."
    if (!f.street.trim()) errs.street = "Informe a rua ou avenida."
    if (!f.noNumber && !f.number.trim()) errs.number = "Informe o número ou marque “Sem número”."
    setErrors(errs)
    setFormError(null)
    const order = ["fullName", "phone", "cep", "uf", "city", "neighborhood", "street", "number"]
    const first = order.find((k) => errs[k])
    if (first) {
      fieldRefs.focus(first)
      return
    }
    setSaving(true)
    try {
      const input = toInput(f)
      if (editingId) await updateMyAddress(token, editingId, input)
      else await createMyAddress(token, input)
      await onSaved()
    } catch (err) {
      setFormError(friendlyError(err, "Não foi possível salvar o endereço."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <h2 className="font-bold text-lg text-ink mb-4">{editingId ? "Editar endereço" : "Novo endereço"}</h2>
      <form onSubmit={handleSubmit} noValidate className="space-y-4 max-w-xl">
        {formError && <ErrorBox>{formError}</ErrorBox>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field id="end-nome" label="Nome completo" value={f.fullName} onChange={(v) => set({ fullName: v })} autoComplete="name" error={errors.fullName} inputRef={ref("fullName")} />
          <Field id="end-telefone" label="Telefone" type="tel" value={f.phone} onChange={(v) => set({ phone: maskPhone(v) })} autoComplete="tel" inputMode="tel" error={errors.phone} inputRef={ref("phone")} placeholder="(00) 00000-0000" />
        </div>
        <Field
          id="end-cep"
          label="CEP"
          value={f.cep}
          onChange={(v) => {
            const masked = maskCep(v)
            set({ cep: masked })
            if (isValidCep(masked)) void lookupCep(masked)
          }}
          autoComplete="postal-code"
          inputMode="numeric"
          maxLength={9}
          error={errors.cep}
          inputRef={ref("cep")}
          placeholder="00000-000"
          hint={cepLoading ? "Buscando endereço..." : cepHint ? <span role="status">{cepHint}</span> : "Preenchemos rua, bairro e cidade para você."}
        />
        <div className="grid grid-cols-[88px_1fr] gap-4">
          <Field id="end-uf" label="UF" value={f.uf} onChange={(v) => set({ uf: v.toUpperCase().slice(0, 2) })} autoComplete="address-level1" maxLength={2} error={errors.uf} inputRef={ref("uf")} />
          <Field id="end-cidade" label="Cidade" value={f.city} onChange={(v) => set({ city: v })} autoComplete="address-level2" error={errors.city} inputRef={ref("city")} />
        </div>
        <Field id="end-bairro" label="Bairro" value={f.neighborhood} onChange={(v) => set({ neighborhood: v })} error={errors.neighborhood} inputRef={ref("neighborhood")} />
        <Field id="end-rua" label="Rua / Avenida" value={f.street} onChange={(v) => set({ street: v })} autoComplete="address-line1" error={errors.street} inputRef={ref("street")} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 items-start">
          <Field id="end-numero" label="Número" value={f.noNumber ? "" : f.number} onChange={(v) => set({ number: v })} inputMode="numeric" disabled={f.noNumber} error={errors.number} inputRef={ref("number")} />
          <label className="flex items-center gap-3 min-h-11 text-sm text-ink cursor-pointer sm:mt-6">
            <input type="checkbox" checked={f.noNumber} onChange={(e) => set({ noNumber: e.target.checked, number: "" })} className="h-6 w-6 accent-action" />
            Sem número
          </label>
        </div>
        <Field id="end-complemento" label="Complemento" optional value={f.complement} onChange={(v) => set({ complement: v })} autoComplete="address-line2" />
        <Field id="end-referencia" label="Ponto de referência" optional value={f.reference} onChange={(v) => set({ reference: v })} />
        <fieldset>
          <legend className="text-sm font-semibold text-ink mb-1">
            Salvar como <span className="font-normal text-textSecondary">(opcional)</span>
          </legend>
          <div className="flex gap-5">
            {(["Residencial", "Comercial"] as const).map((k) => (
              <label key={k} className="inline-flex items-center gap-2 min-h-11 text-sm cursor-pointer">
                <input type="radio" name="end-tipo" checked={f.kind === k} onChange={() => set({ kind: k })} className="h-5 w-5 accent-action" />
                {k}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-3 min-h-11 text-sm text-ink cursor-pointer">
          <input type="checkbox" checked={f.isDefault} onChange={(e) => set({ isDefault: e.target.checked })} className="h-6 w-6 accent-action" />
          Definir como endereço padrão
        </label>
        <div className="flex gap-3">
          <button type="button" onClick={onCancel} className="min-h-11 px-6 border border-fieldBorder rounded font-semibold text-sm text-ink">
            Cancelar
          </button>
          <button type="submit" disabled={saving} aria-busy={saving} className={`${primaryButton} md:w-auto md:px-8`}>
            {saving ? "Salvando..." : "Salvar endereço"}
          </button>
        </div>
      </form>
    </div>
  )
}
