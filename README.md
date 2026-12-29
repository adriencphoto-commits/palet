# Palet breton et quilles finlandaises

Deux jeux de lancer au même endroit, en réalité virtuelle ou augmentée (Meta Quest), ou à jouer sur téléphone et ordinateur.

**Jouer : https://adriencphoto-commits.github.io/palet/**

Un écran d'accueil laisse choisir le jeu. Pour en ouvrir un directement, ajoute `#palet` ou `#quilles` à l'adresse.

## Palet breton

- En VR, tu es sur une terrasse face à la mer d'Iroise, visible tout autour de toi
- En AR, le quai apparaît devant toi dans une trouée de brume, ton sol et ta pièce restent visibles autour (largeur réglable)
- Seul contre Soizic, Yann, Gwenola ou Fañch, sur quatre niveaux
- À deux en ligne avec un code à six chiffres et la voix, en casque ou à l'écran : le personnage de ton ami suit sa tête et ses mains
- À deux sur le même appareil, ou à l'entraînement

## Quilles finlandaises

- En AR, les douze quilles sont posées sur ton vrai sol, et le but est d'arriver à 50 points pile
- Seul contre Aino, Eero, Helmi ou Urho, sur quatre niveaux
- À deux en ligne avec un code à six chiffres, ou seul avec le moins de lancers possible

## Fichiers

- `index.html` : les deux jeux et l'écran de choix, en une seule page (c'est elle qui est en ligne)
- `version.json` : numéro de version
- `accueil/` : l'écran de choix et ses deux images
- `source/` : le code du palet breton, rangé par parties
- `commun/` : le jeu à deux partagé (identité, voix, liaison, session, gestes). `session.js` permet de changer de jeu à deux sans nouveau code
- `quilles/source/` : le code des quilles finlandaises
- `construire.py` : fabrique `index.html` et `version.json` (`python3 construire.py`)
- `cuire.py` et `cuire.c` : précalculent l'ombre ambiante du quai (`source/ao.json`), à relancer si la géométrie change

Polices Abril Fatface, Jost et Gabarito sous licence SIL OFL (textes dans les dossiers `polices/`). Moteur 3D Babylon.js et PeerJS chargés depuis jsDelivr.

Sons du dossier `sons/` (mer, lac, palets, quilles et hourra) créés avec ElevenLabs (elevenlabs.io), offre gratuite, usage non commercial.

## Interface commune

Les menus suivent la même feuille de style dans tous les jeux Ludaro (commun/interface.css). L'original est dans le dépôt `ludaro`, `commun/interface.css`. Ici, on ne règle que les couleurs, avec les variables `--ui-*`.

## Espagnol

Les sources restent en français. `langue.json` donne l'espagnol de chaque texte et `langue.py` fabrique la page bilingue (mode d'emploi en tête du fichier). `construire.py` s'en charge.
