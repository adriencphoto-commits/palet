"""Précalcule l'ombre ambiante du décor (cuire.c) : un caractère par sommet, plus une image pour le sol.
Demande playwright, gcc et une copie de babylon.js à côté. À relancer après chaque changement de géométrie, avant construire.py. Résultat : source/ao.json."""
import asyncio, json, base64, subprocess, struct, io, pathlib, numpy as np
from PIL import Image, ImageFilter
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent; S = R / 'source'
B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
CUIT = ['murs', 'granits', 'toit', 'volets', 'objets', 'bois', 'verdure', 'arche', 'battants']
js = ''.join((S / (f + '.js')).read_text() + '\n' for f in ['formes', 'outils', 'matieres', 'physique', 'gens', 'decor'])
H = '<!DOCTYPE html><canvas id=v width=64 height=64></canvas><script src="/b.js"></script><script>window.__cuire=[];' + js + '''
const engine=new BABYLON.Engine(document.getElementById('v'));const scene=new BABYLON.Scene(engine);scene.useRightHandedSystem=true;const D=batir(scene);
window.donne=()=>window.__cuire.map(m=>{const b=a=>{const u=new Uint8Array(a.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};return [m.nom,b(new Float32Array(m.p)),b(new Float32Array(m.n)),b(new Uint32Array(m.i))]})</script>'''
async def geo():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); p = await b.new_page(); p.on('pageerror', lambda e: print('ERR', str(e)[:400]))
        async def rt(r):
            u = r.request.url
            if u.endswith('b.js'): await r.fulfill(path=str(R / 'babylon.js'), content_type='text/javascript')
            elif u.endswith('/'): await r.fulfill(body=H, content_type='text/html')
            else: await r.abort()
        await p.route('**/*', rt); await p.goto('http://localhost/'); d = await p.evaluate('donne()'); await b.close(); return d
D = {n: (np.frombuffer(base64.b64decode(a), 'f4').reshape(-1, 3), np.frombuffer(base64.b64decode(b), 'f4').reshape(-1, 3), np.frombuffer(base64.b64decode(c), 'u4')) for n, a, b, c in asyncio.run(geo())}
def cuire(murs, P, N, rayons, portee):
    T = np.concatenate([D[n][0][D[n][2]].reshape(-1, 9) for n in murs]).astype('f4')
    (R / 'cuire.bin').write_bytes(struct.pack('4i', len(T), len(P), rayons, int(portee * 1000)) + T.tobytes() + P.astype('f4').tobytes() + N.astype('f4').tobytes())
    subprocess.run([str(R / 'cuire'), str(R / 'cuire.bin'), str(R / 'cuire.out')], check=True); return np.frombuffer((R / 'cuire.out').read_bytes(), 'u1')
subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-o', str(R / 'cuire'), str(R / 'cuire.c'), '-lm', '-lpthread'], check=True)
decor = ['murs', 'granits', 'toit', 'volets', 'objets', 'bois', 'verdure', 'sol']; ao = {}
for n in CUIT:
    if n not in D: continue
    P, N, I = D[n]; m = decor if n in decor else [n]; o = cuire(m, P, N, 32 if n == 'verdure' else 56, 1.1 if n != 'verdure' else 0.45); ao[n] = ''.join(B64[v] for v in o); print(n, len(P), 'moyenne', round(float(o.mean()) / 63, 2))
# le sol : une image de 13 x 13 m, x de -4 à 9, z de -10 à 3
W = 640; g = (np.arange(W) + 0.5) / W * 13; X, Z = np.meshgrid(-4 + g, -10 + g); P = np.stack([X.ravel(), np.full(W * W, 0.002), Z.ravel()], 1); N = np.tile([0, 1, 0], (W * W, 1))
o = cuire([n for n in decor if n != 'sol'], P, N, 40, 1.3).reshape(W, W); im = Image.fromarray((o.astype('f4') / 63 * 255).clip(0, 255).astype('u1')).filter(ImageFilter.GaussianBlur(1.1)); b = io.BytesIO(); im.save(b, 'JPEG', quality=72); ao['_sol'] = base64.b64encode(b.getvalue()).decode()
(S / 'ao.json').write_text(json.dumps(ao)); print('total', len(json.dumps(ao)) // 1024, 'Ko')
for f in ['cuire.bin', 'cuire.out', 'cuire']: (R / f).unlink()
