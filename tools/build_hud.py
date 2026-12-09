"""Recreate the original HUD typeface and SVG sprites. Optional tools: FontTools and Node."""
import json
import re
import subprocess
from collections import defaultdict
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

root = Path(__file__).resolve().parents[1]
src = (root / 'engine/src/70-pixelfont.js').read_text()
tables = [re.search(r'const ' + k + r' = (\{.*?\n  \});', src, re.S)[1] for k in ('SRC','PAL','ICONS')]
glyphs, palette, icons = json.loads(subprocess.check_output(['node','-e','console.log(JSON.stringify(['+','.join(tables)+']))']))
out = root / 'assets/hud'
out.mkdir(exist_ok=True)
glyphs[' '] = '...'
names = {ord(ch): 'u%04X' % ord(ch) for ch in glyphs}
fb = FontBuilder(900,isTTF=True)
fb.setupGlyphOrder(['.notdef',*names.values()])
fb.setupCharacterMap(names)
shapes, metrics = {'.notdef':TTGlyphPen(None).glyph()}, {'.notdef':(400,0)}
for ch, row in glyphs.items():
    offset, row = (int(row[0]),row[2:]) if row[1:2]==':' else (0,row)
    rows=row.split('/'); pen=TTGlyphPen(None)
    for y,bits in enumerate(rows):
        top=(7-y-offset)*100
        for run in re.finditer('#+',bits):
            a,b=run.start()*100,run.end()*100
            pen.moveTo((a,top));pen.lineTo((b,top));pen.lineTo((b,top-100));pen.lineTo((a,top-100));pen.closePath()
    name=names[ord(ch)]
    shapes[name]=pen.glyph();metrics[name]=((max(map(len,rows))+1)*100,0)
fb.setupGlyf(shapes);fb.setupHorizontalMetrics(metrics);fb.setupHorizontalHeader(ascent=700,descent=-200)
fb.setupNameTable(dict(familyName='Cinderwatch HUD',styleName='Regular',psName='Cinderwatch-HUD',fullName='Cinderwatch HUD',uniqueFontIdentifier='Cinderwatch-HUD-1'))
fb.setupOS2(sTypoAscender=700,sTypoDescender=-200,usWinAscent=700,usWinDescent=200)
fb.setupPost()
fb.setupMaxp()
# Keep the typeface's original release timestamp stable across rebuilds.
fb.font.recalcTimestamp = False
fb.font['head'].created = fb.font['head'].modified = 3879636743
fb.save(out/'hud-latin.ttf')

# Extra emblems follow the native 13-pixel tower slots. Reuse native glyphs where appropriate.
icons.update(json.loads((root/'src/hero-emblems.json').read_text()))
for alias, original in {'logo':'flame','auto':'helm','ashe':'archer'}.items():
    icons[alias]=icons[original]
symbols=[]
for key,rows in icons.items():
    paths=defaultdict(list)
    for y,row in enumerate(rows):
        for x,c in enumerate(row):
            if c in palette: paths[palette[c]].append(f'M{x} {y}h1v1h-1z')
    inner=''.join(f'<path fill="{color}" d="{"".join(commands)}"/>' for color,commands in paths.items())
    symbols.append(f'<symbol id="duo-{key}" viewBox="0 0 {max(map(len,rows))} {len(rows)}" shape-rendering="crispEdges">{inner}</symbol>')
(out/'sprites.svg').write_text('\n'.join(symbols)+'\n')
