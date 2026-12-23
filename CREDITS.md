# Crédits et licences

Tous les graphismes ajoutés ici sont **libres de droits**. Aucun asset ne vient d'un jeu commercial.

## Modèles 3D

| Dossier | Contenu | Auteur | Licence | Source |
| --- | --- | --- | --- | --- |
| `assets/kenney/course/` | piste, arche d'arrivée, forêt, tentes, camions, moto, fumée | Kenney (kenney.nl) | CC0 1.0 (domaine public) | [Starter Kit Racing](https://github.com/KenneyNL/Starter-Kit-Racing) |
| `assets/kenney/ville/` | immeubles, garages, arbres, fontaine, trottoirs | Kenney (kenney.nl) | CC0 1.0 | [Starter Kit City Builder](https://github.com/KenneyNL/Starter-Kit-City-Builder) |
| `assets/kenney/plateforme/` | cube à pièces, nuages, drapeau, personnage, plateformes | Kenney (kenney.nl) | CC0 1.0 | [Starter Kit 3D Platformer](https://github.com/KenneyNL/Starter-Kit-3D-Platformer) |
| `assets/kenney/arene/` | colonnes, statues, murs, arbres, bannières (pack Mini Arena) | Kenney (kenney.nl) | CC0 1.0 | [Starter Kit Basic Scene](https://github.com/KenneyNL/Starter-Kit-Basic-Scene) |

CC0 : réutilisation libre, même sans citer l'auteur. On le cite quand même : merci Kenney !
Texte de la licence : https://creativecommons.org/publicdomain/zero/1.0/

## Bibliothèques

| Fichier | Projet | Licence |
| --- | --- | --- |
| `lib/three.min.js`, `lib/three-gltf.js` | [three.js](https://threejs.org) r147 (moteur 3D et chargeur GLTF) | MIT (`lib/three-LICENSE.txt`) |
| `lib/peerjs.min.js` | [PeerJS](https://peerjs.com) 1.5.4 | MIT |
| `lib/qrcode.js` | qrcode-generator 1.4.4 (Kazuhiko Arase) | MIT |

## Jeux libres intégrés

| Dossier | Jeu | Auteur | Licence |
| --- | --- | --- | --- |
| `jeux/hexgl/` | [HexGL](https://github.com/BKcore/HexGL), course futuriste en 3D | Thibaut « BKcore » Despoulain (vaisseau : Charnel, piste : Nobiax, sons : voir `jeux/hexgl/audio/LICENSE`) | MIT, certains fichiers en CC BY-NC 3.0 : usage non commercial. Détails et liste des changements dans `jeux/hexgl/LISEZMOI.md` |

## Dictionnaire

| Fichier | Source | Licence |
| --- | --- | --- |
| `jeux/mots/mots.txt` | [an-array-of-french-words](https://github.com/words/an-array-of-french-words) 2.0.0 (Zeke Sikelianos, d'après la liste de Letterpress), filtrée et sans accents par `jeux/mots/fabriquer-dico.js` | MIT (`jeux/mots/LICENCE-dictionnaire.txt`) |

## Polices

- [Fredoka](https://fonts.google.com/specimen/Fredoka) (Google Fonts), licence SIL Open Font License 1.1.

## Le Réveillon Fou : voix du Père Noël
- Fichiers `jeux/reveillon/voix/*.mp3` générés avec [Coqui TTS](https://github.com/idiap/coqui-ai-TTS) (MPL 2.0), modèle `tts_models/fr/css10/vits` (licence BSD-3-Clause, voix du jeu de données CSS10 français, issu de livres audio LibriVox du domaine public), en style « conteur » (plus lent, plus grave, un peu d écho) avec ffmpeg. Textes dans `jeux/reveillon/voix/textes.json`.
