import Link from "next/link"
import { brandConfig } from "@/config/brand.config"

/**
 * Moldura comum de login, esqueci-senha e redefinir-senha.
 * Desktop: painel da marca à esquerda. Celular: faixa compacta no topo
 * com wordmark e "Voltar à loja"; o formulário começa logo abaixo.
 */
export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 flex flex-col md:flex-row">
      <header className="md:hidden bg-header-gradient text-white flex items-center justify-between px-4 h-14">
        <Link href="/" className="font-extrabold text-xl">
          {brandConfig.storeName}
        </Link>
        <Link href="/" className="inline-flex items-center min-h-11 text-sm font-semibold underline">
          ← Voltar à loja
        </Link>
      </header>

      <aside className="hidden md:flex md:w-1/2 bg-header-gradient text-white items-center justify-center p-12">
        <div className="max-w-sm">
          <p className="text-3xl font-extrabold mb-3">{brandConfig.storeName}</p>
          <p className="text-lg">{brandConfig.storeTagline}</p>
          <Link href="/" className="inline-flex items-center min-h-11 mt-6 font-semibold underline">
            ← Voltar à loja
          </Link>
        </div>
      </aside>

      <div className="flex-1 flex items-start md:items-center justify-center p-4 md:p-6">
        <div className="w-full max-w-sm bg-surface border border-black/[.09] rounded p-5 md:p-6">
          {children}
        </div>
      </div>
    </div>
  )
}
