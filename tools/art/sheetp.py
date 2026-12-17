import json, sys, subprocess
items = json.load(open('tools/art/pieces.json'))
k = int(sys.argv[1]); chunk = items[k*9:(k+1)*9]
while len(chunk) < 9: chunk.append(["spare", "a chibi waving hello"])
cells = ' '.join(f'{i+1}) {d}.' for i, (_, d) in enumerate(chunk))
p = ("Pixel art icon sheet in 16-bit retro game style. A 3x3 grid of nine separate icons on a plain flat pure white background, each centered in its own equal cell with white space around it, nothing crossing cell borders. "
 "Characters are cute 2-head-tall chibi SD style: huge round head, tiny body, big simple dot eyes, rosy cheeks. Animals and objects are drawn in the same cute chibi way. "
 "The subject fills most of its cell and reads clearly at small size. Consistent limited bright palette, thick dark brown outline, crisp visible square pixels, no anti-aliasing, whole body visible, compact silhouette that fits a round board square, no background scenery, no text, no letters. "
 "Match the art style, outline, proportions and palette of the attached reference sheet exactly. Cells in reading order: " + cells)
r = subprocess.run(['python3','-I','tools/art/gen.py',f'tools/art/out/p{k}.png',p,'tools/art/out/sheet0.png'])
