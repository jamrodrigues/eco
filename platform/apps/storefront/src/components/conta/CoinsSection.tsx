"use client"

import { useState } from "react"
import Link from "next/link"
import MaterialIcon from "@/components/MaterialIcon"
import type { CoinTransaction, MyCoins } from "@/lib/coins"
import { coinsBalanceView, coinsToBRL, filterLedger, nextExpiration } from "@/lib/account"

const COIN_TYPE_LABEL: Record<CoinTransaction["type"], string> = {
  purchase_cashback: "Cashback de compra",
  signup_bonus: "Bônus de cadastro",
  review_bonus: "Bônus de avaliação",
  referral_bonus: "Bônus de indicação",
  redeemed: "Usado em compra",
  expired: "Expiração",
  manual_admin_adjust: "Ajuste administrativo",
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" })

const KINDS = [
  { key: "all", label: "Todo o histórico" },
  { key: "earned", label: "Ganhos" },
  { key: "spent", label: "Gastos" },
] as const

export default function CoinsSection({ coins }: { coins: MyCoins }) {
  const [kind, setKind] = useState<(typeof KINDS)[number]["key"]>("all")
  const rows = filterLedger(coins.ledger, kind)
  const s = coins.settings
  const expires = nextExpiration(coins.ledger)
  const balance = coinsBalanceView(coins.coins_balance)

  return (
    <div>
      <h2 className="font-bold text-lg text-ink mb-3">Minhas moedas</h2>
      <div className="bg-canvas border border-black/[.12] rounded p-4 mb-3 flex flex-wrap items-center gap-3">
        <MaterialIcon name="monetization_on" className="text-3xl leading-none" />
        <div className="min-w-0">
          <p className="text-xl font-bold text-ink">{balance.shown} moedas disponíveis</p>
          {balance.owes && (
            <p className="text-sm text-muted">
              Moedas estornadas de um pedido cancelado serão descontadas dos próximos ganhos.
            </p>
          )}
          {s && s.coins_per_real > 0 && (
            <p className="text-sm text-muted">
              equivalem a {brl(coinsToBRL(balance.shown, s.coins_per_real))}
            </p>
          )}
          {expires && <p className="text-sm text-muted">Próxima expiração: {fmtDate(expires)}</p>}
        </div>
        <Link href="/cart" className="ml-auto inline-flex items-center min-h-11 px-4 bg-action hover:bg-action-hover text-white text-sm font-semibold rounded">
          Usar no carrinho
        </Link>
      </div>

      {s && s.coins_per_real > 0 && (
        <ul className="text-sm text-muted mb-5 list-disc pl-5 space-y-1">
          <li>
            {s.coins_per_real} moedas = {brl(1)}.
          </li>
          <li>
            Use até {s.max_redeem_per_order} moedas ({brl(coinsToBRL(s.max_redeem_per_order, s.coins_per_real))}) por pedido,
            com a conta logada.
          </li>
          <li>
            {s.expiration_days
              ? `As moedas ganhas valem por ${s.expiration_days} dias.`
              : "As moedas ganhas não têm prazo de validade."}
          </li>
        </ul>
      )}

      <div className="flex gap-2 mb-3 overflow-x-auto" role="tablist" aria-label="Filtrar extrato">
        {KINDS.map((k) => (
          <button
            key={k.key}
            type="button"
            role="tab"
            aria-selected={kind === k.key}
            onClick={() => setKind(k.key)}
            className={`min-h-11 px-4 rounded-full border text-sm font-semibold whitespace-nowrap ${
              kind === k.key ? "bg-action text-white border-action" : "border-fieldBorder text-ink"
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>

      {rows.length === 0 && (
        <p className="text-muted text-sm py-6 text-center">Nenhuma movimentação nesta categoria.</p>
      )}
      <ul className="space-y-2">
        {rows.map((t) => (
          <li key={t.id} className="border border-black/[.12] rounded p-3 flex items-center justify-between text-sm">
            <div>
              <p className="font-semibold">{COIN_TYPE_LABEL[t.type] || t.type}</p>
              <p className="text-muted text-xs">{fmtDate(t.created_at)}</p>
            </div>
            <p className={`font-semibold ${t.amount >= 0 ? "text-success" : "text-danger"}`}>
              {t.amount >= 0 ? "+" : ""}
              {t.amount}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
