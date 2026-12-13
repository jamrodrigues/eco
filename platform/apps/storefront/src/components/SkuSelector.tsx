"use client"

import type { ProductDetail } from "@/lib/medusa"
import { isOptionValueAvailable } from "@/lib/medusa"

export default function SkuSelector({
  product,
  selection,
  onSelect,
}: {
  product: ProductDetail
  selection: Record<string, string>
  onSelect: (optionTitle: string, value: string) => void
}) {
  return (
    <div className="space-y-3">
      {product.options.map((option) => (
        <div key={option.id}>
          <p className="text-xs text-muted mb-1.5">{option.title}</p>
          <div className="flex flex-wrap gap-2">
            {option.values.map(({ value }) => {
              const isSelected = selection[option.title] === value
              const available = isOptionValueAvailable(
                product,
                selection,
                option.title,
                value
              )

              if (!available) {
                return (
                  <button
                    key={value}
                    type="button"
                    disabled
                    data-testid={`option-${option.title}-${value}`}
                    className="px-4 py-2 min-h-11 text-sm rounded border border-dashed border-neutral-300 bg-neutral-100 text-neutral-600 cursor-not-allowed"
                  >
                    {value}
                  </button>
                )
              }

              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => onSelect(option.title, value)}
                  data-testid={`option-${option.title}-${value}`}
                  className={`relative px-4 py-2 min-h-11 text-sm rounded border transition-colors ${
                    isSelected
                      ? "border-action text-link font-semibold"
                      : "border-fieldBorder text-ink hover:border-action"
                  }`}
                >
                  {value}
                  {isSelected && (
                    <span
                      className="check-triangle absolute bottom-0 right-0 w-0 h-0"
                      style={{
                        borderStyle: "solid",
                        borderWidth: "0 0 14px 14px",
                        borderColor: "transparent transparent rgb(var(--action)) transparent",
                      }}
                    >
                      <span className="absolute -bottom-[13px] -right-0 text-white">
                        <span className="material-symbols-outlined text-[9px] leading-none">check</span>
                      </span>
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
