import type { Metadata } from "next"
import { brandConfig } from "@/config/brand.config"

export const metadata: Metadata = {
  title: `Redefinir senha — ${brandConfig.storeName}`,
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
