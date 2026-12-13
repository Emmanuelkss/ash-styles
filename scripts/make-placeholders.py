"""Generates branded placeholder artwork (braid patterns) until real photos are uploaded."""
import math, random, sys, os
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
slugs = ["knotless-braids","goddess-braids","fulani-braids","alicia-keys-braids","jayda-wayda-braids","french-braids",
         "soft-locs","island-twists","cornrows","sew-in","boys-cornrows","boys-twists","boys-retwist-barrel","boys-freestyle","hero","about"]
palettes = [
  ("#17111a","#3a2530","#f188a7","#f7d5d4","#8f6772"),
  ("#2a1a22","#8f6772","#f7d5d4","#f188a7","#fbf6f3"),
  ("#1d1418","#5c3b47","#f188a7","#e9b8c4","#f7d5d4"),
  ("#3a2530","#17111a","#f7d5d4","#f188a7","#c98a9e"),
]
def strand(x0, amp, period, phase, h, step=6):
    pts=[]
    y=-40
    while y<=h+40:
        x=x0+amp*math.sin((y/period)*2*math.pi+phase)
        pts.append(f"{x:.1f},{y:.1f}")
        y+=step
    return "M"+" L".join(pts)
for i,slug in enumerate(slugs):
    rnd=random.Random(slug)
    bg1,bg2,c1,c2,c3=palettes[i%len(palettes)]
    W,H=(1600,1000) if slug in("hero","about") else (800,1000)
    cols=rnd.randint(4,7) if W==800 else 11
    gap=W/cols
    amp=gap*0.22
    period=rnd.randint(90,140)
    sw=gap*0.2
    paths=[]
    for c in range(cols+1):
        x0=c*gap+rnd.uniform(-6,6)
        for k,col in enumerate((c1,c2,c3)):
            paths.append(f'<path d="{strand(x0,amp,period,k*2*math.pi/3+c*0.7,H)}" stroke="{col}" stroke-opacity="{0.55 if k else 0.8}" stroke-width="{sw:.1f}" fill="none" stroke-linecap="round"/>')
    sx,sy=W*0.78,H*0.2
    r=W*0.07
    star=" ".join(f"{sx+(r if j%2==0 else r*0.42)*math.cos(math.pi/5*j-math.pi/2):.1f},{sy+(r if j%2==0 else r*0.42)*math.sin(math.pi/5*j-math.pi/2):.1f}" for j in range(10))
    svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{bg1}"/><stop offset="1" stop-color="{bg2}"/></linearGradient>
<radialGradient id="v" cx="0.5" cy="0.4" r="0.8"><stop offset="0.4" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></radialGradient></defs>
<rect width="{W}" height="{H}" fill="url(#g)"/>
<g opacity="0.9">{"".join(paths)}</g>
<rect width="{W}" height="{H}" fill="url(#v)"/>
<polygon points="{star}" fill="#f188a7" opacity="0.95"/>
</svg>'''
    open(os.path.join(out,f"{slug}.svg"),"w").write(svg)
print("ok",len(slugs))
