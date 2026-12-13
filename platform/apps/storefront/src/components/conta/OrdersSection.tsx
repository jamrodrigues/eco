"use client"

import { useState } from "react"
import Link from "next/link"
import MaterialIcon from "@/components/MaterialIcon"
import type { MyOrder } from "@/lib/orders"
import { ORDER_TABS, orderMatchesTab, type OrderTabKey } from "@/lib/account"

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  not_paid: "Aguardando pagamento",
  awaiting: "Aguardando pagamento",
  authorized: "Pagamento autorizado",
  partially_authorized: "Pagamento parcialmente autorizado",
  captured: "Pago",
  partially_captured: "Parcialmente pago",
  partially_refunded: "Parcialmente reembolsado",
  refunded: "Reembolsado",
  canceled: "Cancelado",
  requires_action: "Ação necessária",
}

const formatBRL = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" })

export default function OrdersSection({ orders }: { orders: MyOrder[] }) {
  const [tab, setTab] = useState<OrderTabKey>("all")
  const filtered = orders.filter((o) => orderMatchesTab(o, tab))

  return (
    <div>
      <h2 className="font-bold text-lg text-ink mb-3">Minhas compras</h2>
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1" role="tablist" aria-label="Filtrar pedidos">
        {ORDER_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`min-h-11 px-4 rounded-full border text-sm font-semibold whitespace-nowrap ${
              tab === t.key ? "bg-action text-white border-action" : "border-fieldBorder text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="py-10 text-center">
          <MaterialIcon name="shopping_bag" className="text-5xl text-textSecondary mb-2" />
          {orders.length === 0 ? (
            <>
              <p className="font-semibold text-ink">Você ainda não fez pedidos</p>
              <p className="text-sm text-textSecondary mb-4">Quando comprar, seus pedidos aparecem aqui.</p>
              <Link href="/busca" className="inline-flex items-center min-h-11 px-6 bg-action hover:bg-action-hover text-white font-semibold rounded">
                Ver ofertas
              </Link>
            </>
          ) : (
            <p className="text-sm text-textSecondary">Nenhum pedido nesta categoria.</p>
          )}
        </div>
      )}

      <ul className="space-y-3">
        {filtered.map((order) => (
          <li key={order.id} className="border border-black/[.12] rounded p-3 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold">Pedido #{order.display_id}</p>
                <p className="text-textSecondary text-xs">{formatDate(order.created_at)}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">{formatBRL(order.total)}</p>
                <p className="text-textSecondary text-xs">
                  {PAYMENT_STATUS_LABEL[order.payment_status] || order.payment_status}
                </p>
              </div>
            </div>
            {order.items?.length > 0 && (
              <div className="flex items-center gap-2 mt-2 pt-2 border-t border-black/[.06]">
                <div className="flex -space-x-2 shrink-0">
                  {order.items.slice(0, 3).map((item) => (
                    <div key={item.id} className="w-10 h-10 rounded border border-white bg-canvas overflow-hidden shrink-0">
                      {item.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.thumbnail} alt={item.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-textSecondary">
                          <MaterialIcon name="hide_image" className="text-sm" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-textSecondary text-xs line-clamp-1 min-w-0">
                  {order.items.map((i) => i.title).join(", ")}
                </p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
