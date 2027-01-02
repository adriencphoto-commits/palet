"""Assemble les deux jeux et l'écran de choix en une seule page : index.html (et version.json)."""
import re, base64, time, json, pathlib
R = pathlib.Path(__file__).resolve().parent
import sys; sys.dont_write_bytecode = True; sys.path.insert(0, str(R)); import langue  # version espagnole, voir langue.py
v = time.strftime('%Y%m%d%H%M', time.gmtime())
b64 = lambda p: base64.b64encode(p.read_bytes()).decode()
def police(dossier, nom, fichier, poids):
    return "@font-face{font-family:'%s';font-weight:%s;font-display:block;src:url(data:font/woff2;base64,%s) format('woff2')}" % (nom, poids, b64(dossier / 'polices' / fichier))
PALET, QUILLES = R / 'source', R / 'quilles' / 'source'
RESEAU = ['commun/ami', 'commun/voix', 'commun/net', 'commun/session', 'commun/verdict', 'commun/fete']  # le jeu à deux, partagé par les deux jeux
JEUX = {
    'palet': (PALET, ['formes', 'outils', 'matieres', 'physique', 'gens', 'decor', 'son', *RESEAU, 'commun/menu', 'jeu'], [police(PALET, 'Abril Fatface', 'abril-fatface-latin-400-normal.woff2', '400'), police(PALET, 'Jost', 'jost-latin-wght-normal.woff2', '100 900')]),
    'quilles': (QUILLES, ['formes', 'outils', 'matieres', 'physique', 'gens', 'decor', 'son', *RESEAU, 'commun/menu', 'jeu'], [police(QUILLES, 'Gabarito', 'gabarito-latin-wght-normal.woff2', '400 900')]),
}
o = (R / 'accueil' / 'index.html').read_text(encoding='utf-8')
def poser(marque, texte):
    global o
    assert o.count(marque) == 1, marque
    o = o.replace(marque, texte)
poser('/*@FONTS@*/', '\n'.join(JEUX['palet'][2] + JEUX['quilles'][2]))
for nom, (S, parties, _) in JEUX.items():
    s = ''.join(((R if f.startswith('commun/') else S) / (f + '.js')).read_text(encoding='utf-8') + '\n' for f in parties)
    s = s.replace('/*@GESTES@*/', (R / 'commun' / 'gestes.js').read_text(encoding='utf-8'))
    s = re.sub(r"^if \(typeof module !== 'undefined'\).*$", '', s, flags=re.M).replace("'@V@'", "'" + v + "'")
    if nom == 'palet': s = s.replace('/*@AO@*/{}/*@@*/', (S / 'ao.json').read_text())
    assert '</script' not in s
    page = (S / 'index.html').read_text(encoding='utf-8')
    css = page[page.index('<style>') + 7:page.index('</style>')].replace('/*@FONTS@*/', '').replace('/*@INTERFACE@*/', (R / 'commun' / 'interface.css').read_text(encoding='utf-8'))
    corps = page[page.index('<canvas id="vue"'):page.index('<script src=')]
    poser('/*@CSS-%s@*/' % nom, css); poser('/*@CORPS-%s@*/' % nom, corps); poser('/*@CODE-%s@*/' % nom, '{\n' + s + '}'); poser('/*@IMG-%s@*/' % nom, 'data:image/webp;base64,' + b64(R / 'accueil' / (nom + '.webp')))
o = langue.traduire(o, R / 'langue.json')
(R / 'index.html').write_text(o, encoding='utf-8')
(R / 'version.json').write_text(json.dumps({'v': int(v)}) + '\n')
print(len(o) // 1024, 'Ko, version', v)
