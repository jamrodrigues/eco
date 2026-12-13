import { notFound } from "next/navigation"
import Link from "next/link"
import { getInstitutionalPage } from "@/lib/medusa"
import { getFallbackInstitutionalPage } from "@/content/institutional-fallback"
import Header from "@/components/Header"
import Footer from "@/components/Footer"
import BottomNav from "@/components/BottomNav"

export default async function InstitutionalPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params

  // Backend primeiro (editável no Admin); se a página não existe lá ou o
  // backend falhou, usa o conteúdo de reserva do storefront (páginas
  // legais nunca podem dar 404). Sem nenhum dos dois, 404 de verdade.
  let page: { title: string; body: string[] } | null = null
  try {
    page = await getInstitutionalPage(slug)
  } catch {
    page = getFallbackInstitutionalPage(slug)
  }
  if (!page) notFound()

  return (
    <>
      <Header />
      <section className="w-full max-w-container mx-auto px-4 py-10 mb-20 md:mb-10 min-h-[50vh]">
        <Link href="/" className="text-sm text-brand hover:underline">
          ← Voltar para a Home
        </Link>
        <h1 className="text-2xl font-bold text-textPrimary mt-4 mb-4">{page.title}</h1>
        <div className="space-y-3 text-textSecondary max-w-2xl">
          {page.body.map((paragraph, i) =>
            paragraph.startsWith("## ") ? (
              <h2 key={i} className="text-lg font-semibold text-textPrimary pt-3">
                {paragraph.slice(3)}
              </h2>
            ) : (
              <p key={i}>{paragraph}</p>
            )
          )}
        </div>
      </section>
      <Footer />
      <BottomNav />
    </>
  )
}
