import json, sys, subprocess
items = json.load(open('tools/art/icons.json'))
k = int(sys.argv[1]); ref = sys.argv[2:]  # sheet index
chunk = items[k*9:(k+1)*9]
while len(chunk) < 9: chunk.append(["spare", "a chibi waving hello"])
cells = ' '.join(f'{i+1}) {d}.' for i, (_, d) in enumerate(chunk))
style = ("Pixel art icon sheet in 16-bit retro game style. A 3x3 grid of nine separate icons on a plain flat pure white background, "
 "each icon centered in its own equal cell with white space around it, nothing crossing cell borders. "
 "Every icon shows one cute 2-head-tall chibi SD character: huge round head with neat hair, tiny body in a fitting colorful outfit, big simple dot eyes, rosy cheeks, cheerful. "
 "The character holds or stands next to its item, and the item is drawn large and clear so it reads at small size. "
 "Consistent limited bright palette, thick dark brown outline, crisp visible square pixels, no anti-aliasing, no shadows on the background, no text, no letters except numbers on items, no grid lines. ")
if ref: style += "Match the art style, outline, proportions and palette of the attached reference sheet exactly. "
prompt = style + "Cells in reading order: " + cells
subprocess.run(['python3', '-I', 'tools/art/gen.py', f'tools/art/out/sheet{k}.png', prompt, *ref])
