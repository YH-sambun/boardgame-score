import json, sys
from PIL import Image
# sprite.py cellsdir names.json out.png size cols
cd, names, out, S, cols = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
rows = (len(names) + cols - 1) // cols
sp = Image.new('RGBA', (cols*S, rows*S), (0,0,0,0))
for i, n in enumerate(names):
    sp.paste(Image.open(f'{cd}/{n}.png').convert('RGBA'), ((i%cols)*S, (i//cols)*S))
# palette quantize with transparency
q = sp.quantize(colors=128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
q.save(out, optimize=True)
print(out, sp.size)
