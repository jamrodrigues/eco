import type { Config } from "tailwindcss"

/**
 * Tokens de cor: uma fonte so, as custom properties do :root em
 * app/globals.css (canais RGB, para aceitar alpha: `bg-action/10`).
 * Papeis em docs/ux/cores/ e no cabecalho do globals.css. A cor viva da marca
 * (brand-500) fica so para superficie, icone, gradiente e logo; texto e botao
 * usam action/link, que passam em contraste AA com branco.
 */
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`

const scale = (prefix: string, steps: number[]) =>
  Object.fromEntries(steps.map((s) => [String(s), v(`${prefix}-${s}`)]))

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  darkMode: undefined, // tema claro apenas, de proposito (o tema escuro foi descartado)
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: v("brand-500"),
          ...scale("brand", [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]),
        },
        neutral: scale("neutral", [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]),
        cta: { DEFAULT: v("cta"), hover: v("cta-hover") },
        action: { DEFAULT: v("action"), hover: v("action-hover") },
        link: v("link"),
        success: { DEFAULT: v("success"), bg: v("success-bg") },
        warning: { DEFAULT: v("warning"), bg: v("warning-bg") },
        danger: { DEFAULT: v("danger"), bg: v("danger-bg") },
        info: { DEFAULT: v("info"), bg: v("info-bg") },
        petrol: v("petrol"),
        amber: v("amber"),
        ink: v("ink"),
        muted: v("muted"),
        placeholder: v("placeholder"),
        fieldBorder: v("field-border"),
        canvas: v("canvas"),
        surface: v("surface"),
      },
      maxWidth: {
        container: "1200px",
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      spacing: {
        header: "119px",
        headerTopBar: "34px",
        headerMainBar: "85px",
      },
      backgroundImage: {
        // Marca viva a esquerda (logo, icones), action a direita (texto branco
        // pequeno so cai em cima da faixa que passa em 4,5:1: >= 55%).
        "header-gradient": `linear-gradient(90deg, rgb(var(--brand-500)), rgb(var(--action)) 55%)`,
      },
    },
  },
  plugins: [],
}

export default config
