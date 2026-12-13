import math
def s2l(c): return c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4
def l2s(c): return 12.92*c if c<=0.0031308 else 1.055*c**(1/2.4)-0.055
def hex2rgb(h): return [int(h[i:i+2],16)/255 for i in (1,3,5)]
def rgb2oklch(rgb):
    r,g,b=[s2l(c) for c in rgb]
    l=0.4122214708*r+0.5363325363*g+0.0514459929*b
    m=0.2119034982*r+0.6806995451*g+0.1073969566*b
    s=0.0883024619*r+0.2817188376*g+0.6299787005*b
    l,m,s=[x**(1/3) for x in (l,m,s)]
    L=0.2104542553*l+0.7936177850*m-0.0040720468*s
    a=1.9779984951*l-2.4285922050*m+0.4505937099*s
    bb=0.0259040371*l+0.7827717662*m-0.8086757660*s
    return L,math.hypot(a,bb),math.degrees(math.atan2(bb,a))%360
def oklch2lin(L,C,H):
    a=C*math.cos(math.radians(H)); b=C*math.sin(math.radians(H))
    l=(L+0.3963377774*a+0.2158037573*b)**3
    m=(L-0.1055613458*a-0.0638541728*b)**3
    s=(L-0.0894841775*a-1.2914855480*b)**3
    return [4.0767416621*l-3.3077115913*m+0.2309699292*s,
            -1.2684380046*l+2.6097574011*m-0.3413193965*s,
            -0.0041960863*l-0.7034186147*m+1.7076147010*s]
def to_hex(L,C,H):
    lo,hi=0,C  # reduz croma até caber no sRGB
    if all(-1e-6<=x<=1+1e-6 for x in oklch2lin(L,C,H)): c=C
    else:
        for _ in range(30):
            mid=(lo+hi)/2
            if all(-1e-6<=x<=1+1e-6 for x in oklch2lin(L,mid,H)): lo=mid
            else: hi=mid
        c=lo
    rgb=[min(1,max(0,l2s(x))) for x in oklch2lin(L,c,H)]
    return '#'+''.join(f'{round(x*255):02X}' for x in rgb),c
def lum(h): r,g,b=[s2l(c) for c in hex2rgb(h)]; return .2126*r+.7152*g+.0722*b
def cr(a,b): x,y=sorted([lum(a),lum(b)]); return (y+.05)/(x+.05)
L0,C0,H0=rgb2oklch(hex2rgb('#FF5A1F'))
print(f"BASE #FF5A1F = oklch({L0:.3f} {C0:.3f} {H0:.1f})\n")
print("ESCALA TONAL (mesmo matiz; croma em sino; leve giro de matiz nos escuros p/ não 'barrear')")
steps={50:.975,100:.945,200:.89,300:.82,400:.75,500:L0,600:.60,700:.52,800:.44,900:.36,950:.27}
for k,L in steps.items():
    t=1-abs(L-L0)/0.75; C=C0*max(0.12,t**1.3) if k!=500 else C0
    H=H0-(0 if L>=L0 else (L0-L)*25)   # escuros puxam p/ vermelho-terra
    hx,c=to_hex(L,C,H)
    print(f" {k:>3}  {hx}  L{L:.2f} C{c:.3f} H{H:.0f}  branco {cr(hx,'#FFFFFF'):.2f}  preto-texto {cr(hx,'#1C1917'):.2f}")
print("\nHARMONIAS (mesma luminosidade/croma, só gira o matiz)")
for nome,dh in [("complementar (azul-petróleo)",180),("análoga quente (âmbar)",+40),("análoga fria (vermelho)",-25),("triádica A (verde-azulado)",120),("triádica B (violeta)",240),("split-compl. A",150),("split-compl. B",210)]:
    hx,_=to_hex(L0,C0,(H0+dh)%360); dk,_=to_hex(0.52,C0*0.8,(H0+dh)%360)
    print(f" {nome:30} {hx}  versão p/ texto {dk} (branco {cr(dk,'#FFFFFF'):.2f})")
print("\nSEMÂNTICAS harmonizadas (L/C da família da marca, matiz canônico levemente puxado p/ o laranja)")
for nome,h in [("sucesso / frete grátis",150),("aviso",80),("erro",27),("info / Pix",230)]:
    hh=h+(H0-h)*0.08
    bg,_=to_hex(0.96,0.035,hh); fg,_=to_hex(0.50,0.13,hh)
    print(f" {nome:24} texto {fg} (sobre branco {cr(fg,'#FFFFFF'):.2f})  fundo {bg} (texto sobre fundo {cr(fg,bg):.2f})")
print("\nNEUTROS aquecidos (cinzas com 1-2% do matiz da marca)")
print(' '+'  '.join(to_hex(L,0.008 if L>.5 else 0.012,H0)[0] for L in [.985,.96,.92,.86,.72,.55,.45,.37,.27,.21]))
