"""Gera o bloco :root do globals.css a partir da paleta aprovada e mede contraste WCAG.
Uso: python3 docs/ux/cores/tokens.py css    -> imprime o bloco :root
     python3 docs/ux/cores/tokens.py contrast -> imprime os pares medidos
Valores como canais RGB (R G B) para o Tailwind aplicar alpha: rgb(var(--x) / <alpha-value>)."""
import math, sys

def s2l(c): return c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
def hex2rgb(h): return [int(h[i:i+2], 16) for i in (1, 3, 5)]
def lum(h):
    r, g, b = [s2l(c/255) for c in hex2rgb(h)]
    return .2126*r + .7152*g + .0722*b
def cr(a, b):
    x, y = sorted([lum(a), lum(b)])
    return (y+.05)/(x+.05)
def oklch(h):
    r, g, b = [s2l(c/255) for c in hex2rgb(h)]
    l = (0.4122214708*r+0.5363325363*g+0.0514459929*b) ** (1/3)
    m = (0.2119034982*r+0.6806995451*g+0.1073969566*b) ** (1/3)
    s = (0.0883024619*r+0.2817188376*g+0.6299787005*b) ** (1/3)
    L = 0.2104542553*l+0.7936177850*m-0.0040720468*s
    a = 1.9779984951*l-2.4285922050*m+0.4505937099*s
    bb = 0.0259040371*l+0.7827717662*m-0.8086757660*s
    return L, math.hypot(a, bb), math.degrees(math.atan2(bb, a)) % 360

BRAND = dict(zip([50,100,200,300,400,500,600,700,800,900,950],
  "#FFF4F1 #FFE7DF #FFCEBF #FFAD93 #FF8763 #FF5A1F #D64B26 #B03E25 #8B3021 #68231B #441411".split()))
NEUTRAL = dict(zip([50,100,200,300,400,500,600,700,800,900],
  "#FFF8F6 #F7F0EE #EAE3E1 #D6CFCD #A9A3A1 #76706E #5C5351 #463E3B #2C2522 #1D1614".split()))
TOKENS = {}
for k, v in BRAND.items(): TOKENS[f"brand-{k}"] = v
for k, v in NEUTRAL.items(): TOKENS[f"neutral-{k}"] = v
TOKENS.update({
  "cta": "#FF5A1F", "cta-hover": "#E8490F", "action": "#D43A00", "action-hover": "#8B3021", "link": "#B03E25",
  "success": "#327528", "success-bg": "#E6F8E2",
  "warning": "#845A00", "warning-bg": "#FFEFD9",
  "danger": "#A04037", "danger-bg": "#FFEDEA",
  "info": "#007082", "info-bg": "#DBF8FF",
  "petrol": "#00758C", "amber": "#8B5F00",
  "ink": NEUTRAL[900], "muted": NEUTRAL[600], "placeholder": NEUTRAL[500],
  "field-border": "#8A8480", "canvas": NEUTRAL[50], "surface": "#FFFFFF",
})

def css():
    out = [":root {"]
    for k, v in TOKENS.items():
        L, C, H = oklch(v)
        r, g, b = hex2rgb(v)
        out.append(f"  --{k}: {r} {g} {b}; /* {v} · oklch({L:.3f} {C:.3f} {H:.0f}) */")
    out.append("}")
    return "\n".join(out)

PAIRS = [
 ("branco sobre action (botao)", "#FFFFFF", TOKENS["action"]),
 ("branco sobre action-hover", "#FFFFFF", TOKENS["action-hover"]),
 ("link sobre branco", TOKENS["link"], "#FFFFFF"),
 ("link sobre canvas", TOKENS["link"], TOKENS["canvas"]),
 ("action (preco) sobre branco", TOKENS["action"], "#FFFFFF"),
 ("action (preco) sobre canvas", TOKENS["action"], TOKENS["canvas"]),
 ("action sobre brand-50 (chip ativo)", TOKENS["action"], BRAND[50]),
 ("branco sobre brand (logo/icone, so graficos)", "#FFFFFF", BRAND[500]),
 ("branco sobre gradiente, ponta escura action", "#FFFFFF", TOKENS["action"]),
 ("ink sobre canvas", TOKENS["ink"], TOKENS["canvas"]),
 ("muted sobre branco", TOKENS["muted"], "#FFFFFF"),
 ("muted sobre canvas", TOKENS["muted"], TOKENS["canvas"]),
 ("placeholder sobre branco", TOKENS["placeholder"], "#FFFFFF"),
 ("field-border sobre branco (3:1 componente)", TOKENS["field-border"], "#FFFFFF"),
 ("success sobre success-bg", TOKENS["success"], TOKENS["success-bg"]),
 ("success sobre branco", TOKENS["success"], "#FFFFFF"),
 ("branco sobre success", "#FFFFFF", TOKENS["success"]),
 ("warning sobre warning-bg", TOKENS["warning"], TOKENS["warning-bg"]),
 ("danger sobre danger-bg", TOKENS["danger"], TOKENS["danger-bg"]),
 ("danger sobre branco", TOKENS["danger"], "#FFFFFF"),
 ("branco sobre danger (badge)", "#FFFFFF", TOKENS["danger"]),
 ("info sobre info-bg", TOKENS["info"], TOKENS["info-bg"]),
 ("info (Pix) sobre branco", TOKENS["info"], "#FFFFFF"),
 ("branco sobre info", "#FFFFFF", TOKENS["info"]),
 ("petrol sobre branco", TOKENS["petrol"], "#FFFFFF"),
 ("amber (estrela) sobre branco", TOKENS["amber"], "#FFFFFF"),
 ("amber sobre warning-bg", TOKENS["amber"], TOKENS["warning-bg"]),
 ("branco sobre ink (barra escura)", "#FFFFFF", TOKENS["ink"]),
]
if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "contrast":
        for n, f, b in PAIRS: print(f"{cr(f, b):5.2f}:1  {n}  ({f} / {b})")
    else: print(css())
