"use client"

import { useState } from "react"

type FieldProps = {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  type?: "text" | "email" | "tel" | "password"
  autoComplete?: string
  inputMode?: "text" | "email" | "tel" | "numeric"
  error?: string | null
  hint?: React.ReactNode
  optional?: boolean
  inputRef?: (el: HTMLInputElement | null) => void
  onBlur?: () => void
  disabled?: boolean
  maxLength?: number
  placeholder?: string
  /** Desktop: label numa coluna à esquerda (painel da conta). */
  inline?: boolean
}

/**
 * Campo de formulário acessível: label visível acima, 16px (evita zoom no
 * iOS), erro inline ligado por aria-describedby e, em senha, botão de
 * mostrar/ocultar com aria-pressed.
 */
export default function Field({
  id,
  label,
  value,
  onChange,
  type = "text",
  autoComplete,
  inputMode,
  error,
  hint,
  optional,
  inputRef,
  onBlur,
  disabled,
  maxLength,
  placeholder,
  inline,
}: FieldProps) {
  const [shown, setShown] = useState(false)
  const isPassword = type === "password"
  const describedBy = [error ? `${id}-erro` : null, hint ? `${id}-dica` : null]
    .filter(Boolean)
    .join(" ")

  return (
    <div className={inline ? "md:grid md:grid-cols-[160px_1fr] md:gap-x-4 md:items-start" : undefined}>
      <label
        htmlFor={id}
        className={`block text-sm font-semibold text-ink mb-1 ${inline ? "md:text-right md:pt-3 md:mb-0" : ""}`}
      >
        {label}
        {optional && <span className="font-normal text-textSecondary"> (opcional)</span>}
      </label>
      <div>
      <div className="relative">
        <input
          onBlur={onBlur}
          disabled={disabled}
          maxLength={maxLength}
          placeholder={placeholder}
          id={id}
          ref={inputRef}
          type={isPassword && shown ? "text" : type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          inputMode={inputMode}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          autoCapitalize={type === "email" ? "none" : undefined}
          spellCheck={type === "email" ? false : undefined}
          className={`w-full min-h-11 border rounded px-3 py-2 text-base text-ink placeholder:text-placeholder outline-none focus:outline focus:outline-[3px] focus:outline-link focus:outline-offset-0 ${
            error ? "border-danger" : "border-fieldBorder"
          } ${isPassword ? "pr-12" : ""} ${disabled ? "bg-black/[.04] text-textSecondary" : "bg-white"}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? "Ocultar senha" : "Mostrar senha"}
            aria-pressed={shown}
            className="absolute right-0 top-0 h-full min-w-11 px-3 text-sm font-semibold text-link"
          >
            {shown ? "Ocultar" : "Mostrar"}
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-erro`} className="text-sm text-danger mt-1">
          {error}
        </p>
      )}
      {hint && (
        <div id={`${id}-dica`} className="text-sm text-textSecondary mt-1">
          {hint}
        </div>
      )}
      </div>
    </div>
  )
}
