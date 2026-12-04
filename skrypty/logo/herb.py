# Runda 6: herb fantasy. Tarcza, miecze, ładunek, własne litery z szeryfami. Płaskie fasety, bez gradientów.
import os, sys
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
JAS, AKC, AKC_C, AKC_J = '#eceef1', '#f0a030', '#c27a14', '#ffc65a'
STAL_J, STAL_C, CIEM, CIEN = '#dfe3e8', '#9099a5', '#1a1c20', '#0b0c0e'

# --- litery: linie środkowe (grubość 2.6) + szeryfy (prostokąty), siatka wys. 12
LIT = {
 'O': (9, [('M3.1 1.3H5.9L7.7 3.1V8.9L5.9 10.7H3.1L1.3 8.9V3.1Z', 2.6)], []),
 'T': (9, [('M0 1.3H9', 2.6), ('M4.5 0V12', 2.6)], [(2.2,10.6,4.6,1.4),(0,0,1.3,4.2),(7.7,0,1.3,4.2)]),
 'S': (8, [('M6.9 4.2V1.3H2.9L1.3 2.9V4.5L2.9 6.1H5.1L6.7 7.7V9.1L5.1 10.7H0.8V7.8', 2.6)], []),
 'E': (8, [('M2.3 0V12', 2.6), ('M0 1.3H8', 2.6), ('M0 10.7H8', 2.6), ('M2.3 6H6.4', 2.4)], [(6.8,0,1.2,4.0),(6.8,8,1.2,4.0),(5.6,4.2,1.0,3.6)]),
 'R': (9, [('M2.3 0V12', 2.6), ('M0 1.3H5.8L7.5 3V4.7L5.8 6.4H2.3', 2.6), ('M4.4 6.4L7.9 12', 2.7)], [(0,10.6,4.6,1.4),(6.4,10.6,2.6,1.4)]),
 'V': (9.4, [('M1.7 0L4.7 11.6', 2.7), ('M7.7 0L4.7 11.6', 2.3)], [(0,0,3.6,1.4),(6.0,0,3.4,1.4)]),
 'A': (9.4, [('M1.6 12L4.7 0.4', 2.3), ('M7.8 12L4.7 0.4', 2.7), ('M2.8 7.8H6.6', 2.0)], [(0,10.6,3.4,1.4),(6.2,10.6,3.2,1.4),(3.2,0,3.0,1.4)]),
 'N': (9.4, [('M1.9 0V12', 2.2), ('M7.5 0V12', 2.2), ('M1.9 0.4L7.5 11.6', 2.8)], [(0,10.6,3.8,1.4),(5.6,0,3.8,1.4),(0,0,2.8,1.4)]),
 'K': (9.4, [('M2.3 0V12', 2.6), ('M8.2 0.7L2.8 6.6', 2.5), ('M4.6 4.9L8.4 11.4', 2.7)], [(0,0,4.6,1.4),(0,10.6,4.6,1.4),(6.6,0,2.8,1.4),(6.8,10.6,2.6,1.4)]),
}
ODST = 0.9
def szer_napisu(t): return sum(LIT[c][0] for c in t) + ODST*(len(t)-1)

def litera(c, kolor):
    w, linie, szer = LIT[c]
    s = ''.join(f'<path d="{d}" stroke="{kolor}" stroke-width="{g}"/>' for d, g in linie)
    s += ''.join(f'<rect x="{x}" y="{y}" width="{ww}" height="{h}" fill="{kolor}"/>' for x, y, ww, h in szer)
    return s

def napis(t, kolory, x, y, skala=1.0, cien=True):
    out, cx = [], 0.0
    for i, c in enumerate(t):
        out.append(f'<g transform="translate({cx:.2f} 0)" clip-path="url(#pas)">{litera(c, kolory[i])}</g>')
        cx += LIT[c][0] + ODST
    tresc = ''.join(out)
    g = f'<g fill="none" stroke-linejoin="miter" stroke-miterlimit="10">{tresc}</g>'
    cien_g = ''
    if cien:
        cz = ''.join(o.replace(f'"{k}"', f'"{CIEN}"') for o in out for k in [None] if True)
        # cień: ta sama treść w kolorze cienia, przesunięta w dół
        cz = tresc
        for k in set(kolory): cz = cz.replace(f'"{k}"', f'"{CIEN}"')
        cien_g = f'<g fill="none" stroke-linejoin="miter" stroke-miterlimit="10" transform="translate(0.5 0.9)">{cz}</g>'
    return f'<g transform="translate({x} {y}) scale({skala})">{cien_g}{g}</g>'

DEFS = '<defs><clipPath id="pas"><rect x="-1" y="0" width="14" height="12"/></clipPath></defs>'

# --- miecz pionowy (sztych w górę), środek jelca w (0,8)
def miecz():
    return (f'<g transform="translate(0 6)"><path fill="{STAL_J}" d="M0 -33.5L-2.3 -29.2V8H0z"/><path fill="{STAL_C}" d="M0 -33.5L2.3 -29.2V8H0z"/>'
            f'<path fill="#6f7884" d="M-.35 -26h.7V5h-.7z"/><path fill="{AKC_J}" d="M-6.4 7H0V10H-5.4z"/><path fill="{AKC_C}" d="M6.4 7H0V10H5.4z"/>'
            f'<path fill="#5a3d24" d="M-1.1 10h2.2v5.6h-2.2z"/><path fill="#3b2817" d="M-1.1 11.4h2.2v.6h-2.2zM-1.1 13.2h2.2v.6h-2.2z"/>'
            f'<path fill="{AKC_J}" d="M0 15.2L-2 17.3L0 19.4z"/><path fill="{AKC_C}" d="M0 15.2L2 17.3L0 19.4z"/></g>')

TARCZA = 'M-13 -14H13V-1C13 8 7 14.5 0 18C-7 14.5 -13 8 -13 -1Z'
TARCZA_W = 'M-10.6 -11.6H10.6V-1.2C10.6 6.6 5.6 12 0 15.1C-5.6 12 -10.6 6.6 -10.6 -1.2Z'

def tarcza(ladunek, rama=True):
    s = f'<path fill="{CIEN}" d="{TARCZA}" transform="translate(.6 1)"/>'
    # rama: lewa połowa jasna, prawa ciemniejsza (faseta)
    s += f'<path fill="{AKC}" d="{TARCZA}"/>'
    s += f'<path fill="{AKC_C}" d="M0 -14H13V-1C13 8 7 14.5 0 18Z"/>'
    s += f'<path fill="{AKC_J}" d="M-13 -14H13V-12.6H-13z"/>'
    # pole: dwa odcienie grafitu
    s += f'<path fill="#2c3037" d="{TARCZA_W}"/><path fill="#24272d" d="M0 -11.6H10.6V-1.2C10.6 6.6 5.6 12 0 15.1Z"/>'
    # nity
    for x, y in [(-11.8, -12.8), (11.8, -12.8)]:
        s += f'<circle cx="{x}" cy="{y}" r=".7" fill="{CIEM}"/>'
    return s + ladunek

def wieza():
    # wieża z trzema blankami, brama, okno; prawa strona w cieniu
    return '<g transform="translate(0 -0.6) scale(1.2)">' + (f'<path fill="{JAS}" d="M-6 -8h2.6v1.8h1.9V-8h3v1.8h1.9V-8H6v3.4l-1.4 1.2V8.5h-9.2V-3.4L-6 -4.6z"/>'
            f'<path fill="#b9bec6" d="M0 -8h1.5v1.8h1.9V-8H6v3.4l-1.4 1.2V8.5H0z"/>'
            f'<path fill="{CIEM}" d="M-2 8.5V4.4a2 2 0 0 1 4 0v4.1z"/><path fill="{CIEM}" d="M-.7 -2.2h1.4v3h-1.4z"/>'
            f'<path fill="{AKC}" d="M-7 8.5h14v1.6h-14z"/>') + '</g>'

def korona():
    return (f'<path fill="{AKC}" d="M-7 6V-4l3.6 3.4L0 -7.4l3.4 6.8L7 -4V6z"/>'
            f'<path fill="{AKC_C}" d="M0 -7.4l3.4 6.8L7 -4V6H0z"/>'
            f'<path fill="{JAS}" d="M-7.4 6.4h14.8v2.6h-14.8z"/><path fill="#b9bec6" d="M0 6.4h7.4v2.6H0z"/>'
            f'<circle cx="0" cy="1.6" r="1.2" fill="{CIEM}"/><circle cx="-4" cy="2.4" r=".8" fill="{CIEM}"/><circle cx="4" cy="2.4" r=".8" fill="{CIEM}"/>')

def herb(ladunek, miecze=True, korona_nad=False):
    s = ''
    if miecze:
        s += f'<g transform="translate(0 2) rotate(-42)">{miecz()}</g><g transform="translate(0 2) rotate(42)">{miecz()}</g>'
    s += tarcza(ladunek)
    if korona_nad:
        s += f'<g transform="translate(0 -17.5) scale(.62)">{korona()}</g>'
    return s

# Herb w układzie 48 x 48, środek (24, 22)
def herb_svg(tresc, w=48, h=48, cx=24, cy=23):
    return f'<g transform="translate({cx} {cy}) scale(.96)">{tresc}</g>'

KOL = [JAS]*6 + [AKC]*4
def logo_poziome(tresc_herbu, jasne_tlo=False):
    tn = szer_napisu('OTSERVRANK') * 1.55
    W = 48 + 6 + tn + 2
    kol = KOL if not jasne_tlo else [CIEM]*6 + [AKC_C]*4
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.1f} 48">{DEFS}{herb_svg(tresc_herbu)}'
    s += napis('OTSERVRANK', kol, 54, 14.7, 1.55, cien=not jasne_tlo) + '</svg>'
    return s

def ikona(tresc_herbu, tlo=CIEM):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">{DEFS}<rect width="48" height="48" rx="8" fill="{tlo}"/>'
            f'<g transform="translate(24 23.5) scale(.93)">{tresc_herbu}</g></svg>')

def pionowe(tresc_herbu):
    tn = szer_napisu('OTSERVRANK')
    sk = 0.95; W = tn*sk + 34
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.1f} 96">{DEFS}'
    s += f'<g transform="translate({W/2:.1f} 33) scale(1.15)">{tresc_herbu}</g>'
    # wstęga pod herbem
    x0, x1 = 4, W-4
    s += (f'<path fill="{AKC_C}" d="M{x0} 68h10v14h-10l4-7z"/><path fill="{AKC_C}" d="M{x1} 68h-10v14h10l-4-7z"/>'
          f'<path fill="{AKC}" d="M{x0+6} 64H{x1-6}V80H{x0+6}z"/><path fill="{CIEN}" d="M{x0+6} 80l4 3v-3zM{x1-6} 80l-4 3v-3z"/>')
    s += napis('OTSERVRANK', [CIEM]*10, (W - tn*sk)/2, 66.3, sk, cien=False)
    return s + '</svg>'

WARIANTY = [
 ('H1', 'Tarcza z wieżą i skrzyżowane miecze', herb(wieza())),
 ('H2', 'Tarcza z koroną i skrzyżowane miecze', herb(korona())),
 ('H3', 'Tarcza z wieżą, korona nad tarczą, bez mieczy', herb(wieza(), miecze=False, korona_nad=True)),
 ('H4', 'Pełny herb: miecze, wieża, korona nad tarczą', herb(wieza(), korona_nad=True)),
]
for kod, opis, t in WARIANTY:
    open(f'{OUT}/{kod}-logo.svg','w').write(logo_poziome(t))
    open(f'{OUT}/{kod}-jasne.svg','w').write(logo_poziome(t, jasne_tlo=True))
    open(f'{OUT}/{kod}-ikona.svg','w').write(ikona(t))
    open(f'{OUT}/{kod}-pion.svg','w').write(pionowe(t))

v = sys.argv[2] if len(sys.argv) > 2 else '1'
sekcje = ''
for kod, opis, t in WARIANTY:
    sekcje += f'''<section class="k"><div class="nag"><b>{kod}</b> {opis}</div>
<div class="pasek"><img src="{kod}-logo.svg?v={v}" height="34"><nav>Ranking&nbsp;&nbsp; Nowe&nbsp;&nbsp; Startują wkrótce&nbsp;&nbsp; Kraje&nbsp;&nbsp; Pomoc</nav><i>Dodaj serwer</i></div>
<div class="rzad"><div class="duze"><img src="{kod}-logo.svg?v={v}" height="96"></div><div class="duze waskie"><img src="{kod}-pion.svg?v={v}" height="170"></div>
<div class="kol"><div class="jasne"><img src="{kod}-jasne.svg?v={v}" height="34"></div><div class="ik"><img src="{kod}-ikona.svg?v={v}" width="64"><img src="{kod}-ikona.svg?v={v}" width="32"><img src="{kod}-ikona.svg?v={v}" width="16"></div></div></div></section>'''
open(f'{OUT}/index.html','w').write(f'''<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Logo, runda 6</title>
<link rel="stylesheet" href="p.css?v={v}"><body><h1>OTServRank: herb fantasy (runda 6)</h1>
<p class="o">Rysowane ręcznie jako wektor, płaskie fasety zamiast gradientów, własne litery z szeryfami. Wersja pozioma do paska strony, pionowa ze wstęgą na profile i grafiki.</p>{sekcje}</body></html>''')
open(f'{OUT}/p.css','w').write('''
body{margin:0;padding:24px;background:#1f2226;color:#d7dade;font:14px system-ui,sans-serif;max-width:1180px}
h1{font-size:18px;color:#f2f3f5;margin:0 0 4px}.o{color:#9ba2ab;margin:0 0 20px}
.k{border:1px solid #353a42;border-radius:6px;background:#272a30;margin-bottom:16px;overflow:hidden}
.nag{padding:10px 14px;border-bottom:1px solid #30343b}.nag b{color:#f0a030;margin-right:6px}
.pasek{height:56px;background:#1a1c20;display:flex;align-items:center;gap:28px;padding:0 16px}
.pasek nav{color:#c9cdd2;font-size:13px;flex:1}.pasek i{font-style:normal;background:#f0a030;color:#1a1c20;font-weight:600;padding:6px 12px;border-radius:4px;font-size:13px}
.rzad{display:flex;gap:16px;align-items:center;padding:16px}.kol{display:flex;flex-direction:column;gap:12px}
.duze{padding:16px;background:#1a1c20;border-radius:4px;flex:1}.waskie{flex:none}.jasne{padding:14px;background:#f4f4f2;border-radius:4px}
.ik{display:flex;gap:12px;align-items:end}.ik img{display:block}
''')
