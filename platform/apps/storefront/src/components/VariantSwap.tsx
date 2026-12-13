"use client"

import { useEffect, useState } from "react"
import { getProductByHandle, type ProductDetail } from "@/lib/medusa"

export default function VariantSwap({
  productHandle,
  currentVariantId,
  currentVariantTitle,
  onSwap,
}: {
  productHandle: string
  currentVariantId: string
  currentVariantTitle: string
  onSwap: (newVariantId: string) => void
}) {
  const [product, setProduct] = useState<ProductDetail | null>(null)

  useEffect(() => {
    getProductByHandle(productHandle).then(setProduct).catch(() => {})
  }, [productHandle])

  if (!product || product.variants.length <= 1) {
    return <p className="text-xs text-muted">Variação: {currentVariantTitle}</p>
  }

  return (
    <label className="text-xs text-muted flex items-center gap-1 min-w-0">
      <span className="shrink-0">Variação:</span>
      <select
        value={currentVariantId}
        onChange={(e) => {
          if (e.target.value !== currentVariantId) onSwap(e.target.value)
        }}
        className="border border-fieldBorder rounded px-2 py-2 min-h-11 text-xs min-w-0 max-w-full flex-1 truncate"
      >
        {product.variants.map((v) => (
          <option key={v.id} value={v.id} disabled={v.inventory_quantity === 0}>
            {v.title}
            {v.inventory_quantity === 0 ? " (esgotado)" : ""}
          </option>
        ))}
      </select>
    </label>
  )
}
