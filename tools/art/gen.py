import json, sys, base64, urllib.request, os
# usage: gen.py out.png "prompt" [ref1.png ref2.png ...]
out, prompt, *refs = sys.argv[1:]
parts = [{"text": prompt}]
for r in refs:
    parts.append({"inline_data": {"mime_type": "image/png", "data": base64.b64encode(open(r,'rb').read()).decode()}})
model = os.environ.get('MODEL', 'gemini-3.1-flash-image')
body = {"contents": [{"parts": parts}], "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": os.environ.get('AR','1:1')}}}
req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent", data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": os.environ.get("GEMINI_API_KEY", "")})
try:
    d = json.load(urllib.request.urlopen(req, timeout=180))
except urllib.error.HTTPError as e:
    print('ERR', e.code, e.read()[:400]); sys.exit(1)
for c in d.get('candidates', []):
    for p in c.get('content', {}).get('parts', []):
        if 'inlineData' in p:
            open(out, 'wb').write(base64.b64decode(p['inlineData']['data'])); print('ok', out); sys.exit(0)
print('no image', str(d)[:400]); sys.exit(1)
