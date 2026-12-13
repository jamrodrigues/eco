import Link from "next/link"
import MaterialIcon from "./MaterialIcon"

const tabs = [
  { icon: "home", label: "Início", href: "/" },
  { icon: "search", label: "Busca", href: "/busca" },
  { icon: "shopping_cart", label: "Carrinho", href: "/cart" },
  { icon: "account_circle", label: "Eu", href: "/conta" },
]

export default function BottomNav() {
  return (
    <nav aria-label="Navegação principal" data-bottom-bar className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-black/[.09] flex">
      {tabs.map((tab) => (
        <Link
          key={tab.label}
          href={tab.href}
          className="flex-1 flex flex-col items-center justify-center py-1.5 text-xs text-muted"
        >
          <MaterialIcon name={tab.icon} className="text-lg leading-none" />
          <span>{tab.label}</span>
        </Link>
      ))}
    </nav>
  )
}
