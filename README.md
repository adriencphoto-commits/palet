# Palet breton AR

Un jeu de palet breton sur un quai d'Iroise, en réalité augmentée (Meta Quest), ou à jouer sur téléphone et ordinateur.

**Jouer : https://adriencphoto-commits.github.io/palet/**

- En AR, ton mur s'ouvre sur le quai et tu lances depuis chez toi
- Seul contre Soizic, Yann, Gwenola ou Fañch, sur quatre niveaux
- À deux chacun son tour, ou à l'entraînement

## Fichiers

- `index.html` : le jeu complet, en une seule page (c'est elle qui est en ligne)
- `version.json` : numéro de version
- `source/` : le code d'origine, rangé par parties
- `construire.py` : fabrique `index.html` et `version.json` à partir de `source/` (`python3 construire.py`)
- `cuire.py` et `cuire.c` : précalculent l'ombre ambiante du décor (`source/ao.json`), à relancer si la géométrie change

Polices Abril Fatface et Jost sous licence SIL OFL (textes dans `source/polices/`). Moteur 3D Babylon.js chargé depuis jsDelivr.
