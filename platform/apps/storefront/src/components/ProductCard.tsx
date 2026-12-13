import Link from "next/link"
import type { MedusaProduct } from "@/lib/medusa"
import { formatBRL } from "@/lib/medusa"
import { brandConfig } from "@/config/brand.config"
import { discountPercent, formatRatingLabel, formatSoldLabel } from "@/lib/social-proof"
import NoPhoto from "./NoPhoto"
import SmartImage from "./SmartImage"

export default function ProductCard({ product }: { product: MedusaProduct }) {
  const variant = product.variants?.[0]
  const price = variant?.calculated_price?.calculated_amount ?? 0
  const discount = discountPercent(price, variant?.calculated_price?.original_amount)
  const soldLabel = formatSoldLabel(product.metadata?.sold_count)
  const ratingLabel = formatRatingLabel(
    product.metadata?.review_avg,
    product.metadata?.review_count
  )

  return (
    <Link
      href={`/produto/${product.handle}`}
      className="group block bg-surface border border-black/[.09] rounded overflow-hidden transition-transform hover:-translate-y-0.5 hover:border-action"
    >
      <div className="relative aspect-square bg-canvas">
        {product.thumbnail ? (
          <SmartImage
            src={product.thumbnail}
            alt={product.title}
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1280px) 20vw, 220px"
            className="object-cover"
          />
        ) : (
          <NoPhoto />
        )}
        {brandConfig.features.showOfficialBadge && (
          <span className="absolute top-1 left-1 bg-danger text-white text-xs font-bold px-1.5 py-0.5 rounded">
            {brandConfig.officialBadgeLabel}
          </span>
        )}
        {discount > 0 && (
          <span className="absolute top-1 right-1 bg-warning-bg text-warning text-xs font-bold px-1.5 py-0.5 rounded">
            -{discount}%
          </span>
        )}
      </div>
      <div className="p-2">
        <p className="text-xs leading-4 text-ink line-clamp-2 min-h-[32px]">
          {product.title}
        </p>
        <div className="mt-1">
          <span className="inline-block border border-dashed border-info text-info text-xs px-1 rounded">
            Pix: 10% de desconto
          </span>
        </div>
        {ratingLabel && (
          <p className="mt-1 text-xs text-muted">{ratingLabel}</p>
        )}
        <div className="flex items-center justify-between mt-1">
          <span className="text-action font-extrabold text-base tabular">{formatBRL(price)}</span>
          {soldLabel && <span className="text-muted text-xs">{soldLabel}</span>}
        </div>
      </div>
    </Link>
  )
}
