# Pliki produkcyjne logo H4 (herb fantasy). Użycie: OUT=deploy/www/static python3 skrypty/logo/eksport.py
import sys, importlib.util, os
S = os.path.dirname(os.path.abspath(__file__))
import tempfile
sys.argv = ['herb.py', tempfile.mkdtemp(), 'x']  # herb.py zapisuje też podgląd; tu nie jest potrzebny
spec = importlib.util.spec_from_file_location('herb', os.path.join(S, 'herb.py')); h = importlib.util.module_from_spec(spec); spec.loader.exec_module(h)
OUT = os.environ['OUT']
H4 = h.herb(h.wieza(), korona_nad=True)
PROSTY = h.tarcza(h.wieza())
TYT = '<title>OTServRank</title>'
def z_tytulem(svg): return svg.replace('<defs>', TYT + '<defs>', 1)
open(f'{OUT}/logo.svg','w').write(z_tytulem(h.logo_poziome(H4)))
open(f'{OUT}/logo-jasne-tlo.svg','w').write(z_tytulem(h.logo_poziome(H4, jasne_tlo=True)))
open(f'{OUT}/logo-pion.svg','w').write(z_tytulem(h.pionowe(H4)))
open(f'{OUT}/znak.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">{TYT}<g transform="translate(24 23) scale(.96)">{H4}</g></svg>')
# favicon: sama tarcza z wieżą, wypełnia kwadrat
open(f'{OUT}/favicon.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">{TYT}<rect width="32" height="32" rx="6" fill="#1a1c20"/><g transform="translate(16 14.6) scale(.82)">{PROSTY}</g></svg>')
# duża ikona na telefon: pełny herb
IKONA = os.path.join(os.path.dirname(sys.argv[1]) if False else sys.argv[1], 'ikona-180.svg')
open(IKONA,'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="180" height="180"><rect width="48" height="48" fill="#1a1c20"/><g transform="translate(24 23.5) scale(.92)">{H4}</g></svg>')
import re
m = re.search(r'viewBox="0 0 ([0-9.]+) 48"', open(f'{OUT}/logo.svg').read()); print('logo szer/wys', m.group(1), '48')
print('ikona 180 px do rasteryzacji:', IKONA)
