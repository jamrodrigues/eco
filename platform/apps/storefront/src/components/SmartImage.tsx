import Image from "next/image"
import { isOptimizableImage } from "@/lib/image-hosts"

type Props = {
  src: string
  alt: string
  /** Largura renderizada por faixa de tela (ex.: "(max-width: 768px) 50vw, 200px"). Obrigatorio com `fill`. */
  sizes?: string
  /** Imagem do LCP: carrega ja, sem lazy, com fetchpriority alta. */
  priority?: boolean
  className?: string
  /** Sem `fill`: dimensoes intrinsecas (evitam layout shift). */
  width?: number
  height?: number
  /** Preenche o pai (que precisa ser `relative` e ter tamanho). */
  fill?: boolean
}

/**
 * Imagem da loja: usa next/image (AVIF/WebP + srcset) quando a origem e
 * conhecida (caminho interno ou upload em <backend>/static/ — ver
 * lib/image-hosts). Qualquer outra URL (ex.: link https do admin) cai em <img>
 * comum, para nunca quebrar por falta de remotePatterns.
 */
export default function SmartImage({ src, alt, sizes, priority, className, width, height, fill }: Props) {
  if (isOptimizableImage(src)) {
    return fill ? (
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={className} />
    ) : (
      <Image
        src={src}
        alt={alt}
        width={width ?? 0}
        height={height ?? 0}
        sizes={sizes}
        priority={priority}
        className={className}
      />
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      sizes={sizes}
      loading={priority ? undefined : "lazy"}
      decoding="async"
      {...(priority ? { fetchPriority: "high" as const } : {})}
      className={fill ? `absolute inset-0 h-full w-full ${className ?? ""}` : className}
    />
  )
}
