# 12 projets avec Opus 5.6

Opus 5.6 vient de sortir, et je voulais savoir ce qu'on peut vraiment créer avec. Voici le code des douze projets que je lui ai confiés en 24 heures : des films, des personnages, des monuments et des jeux.

Tout est en code : rien n'a été filmé, et aucun modèle 3D n'a été importé.

▶️ La vidéo, sur la chaîne [Coquelicode](https://www.youtube.com/@coquelicode) : [J'ai créé 12 projets en 24 h avec Opus 5.6 !](https://youtu.be/iHhhXj-Fy9Y)

## En images

| | | |
|---|---|---|
| [![Pirates](01-pirates/images/1.jpg)](01-pirates/)<br>**01 · Pirates** | [![L'écureuil](02-ecureuil/images/1.jpg)](02-ecureuil/)<br>**02 · L'écureuil** | [![Le crocodile](03-crocodile/images/1.jpg)](03-crocodile/)<br>**03 · Le crocodile** |
| [![Opus se présente](04-opus-se-presente/images/1.jpg)](04-opus-se-presente/)<br>**04 · Opus se présente** | [![La Sainte-Chapelle](05-sainte-chapelle/images/1.jpg)](05-sainte-chapelle/)<br>**05 · La Sainte-Chapelle** | [![La Bastille](06-bastille/images/1.jpg)](06-bastille/)<br>**06 · La Bastille** |
| [![Tour de macarons](07-tour-de-macarons/images/1.jpg)](07-tour-de-macarons/)<br>**07 · Tour de macarons** | [![La Course](08-la-course/images/1.jpg)](08-la-course/)<br>**08 · La Course** | [![Altitude](09-altitude/images/1.jpg)](09-altitude/)<br>**09 · Altitude** |
| [![Léviathan](10-leviathan/images/1.jpg)](10-leviathan/)<br>**10 · Léviathan** | [![Le dragon](11-dragon/images/1.jpg)](11-dragon/)<br>**11 · Le dragon** | [![Le vaisseau](12-vaisseau/images/1.jpg)](12-vaisseau/)<br>**12 · Le vaisseau** |

## Les projets

| # | Projet | Quoi | Technique | Durée |
|---|---|---|---|---|
| 01 | [Pirates](01-pirates/) | Film de 15 s | three.js | ≈ 30 min |
| 02 | [L'écureuil](02-ecureuil/) | Film de 15 s | C++ | ≈ 30 min |
| 03 | [Le crocodile](03-crocodile/) | Film de 20 s, un seul plan | C++ | ≈ 40 min |
| 04 | [Opus se présente](04-opus-se-presente/) | Dessin animé de 15 s | canvas 2D | 9 min |
| 05 | [La Sainte-Chapelle](05-sainte-chapelle/) | Film de 20 s | three.js + MuTracer | ≈ 2 h |
| 06 | [La Bastille](06-bastille/) | Film de 30 s, 5 sous-agents | three.js | ≈ 3 h 30 |
| 07 | [Tour de macarons](07-tour-de-macarons/) | Jeu à un seul geste | three.js | < 30 min |
| 08 | [La Course](08-la-course/) | Jeu de taxi à Marseille | three.js | ≈ 2 h 30 |
| 09 | [Altitude](09-altitude/) | Jeu de vol | three.js | ≈ 1 h |
| 10 | [Léviathan](10-leviathan/) | Film de 39 s | three.js | ≈ 1 h |
| 11 | [Le dragon](11-dragon/) | Jeu, au-dessus des volcans d'Auvergne | three.js | ≈ 2 h |
| 12 | [Le vaisseau](12-vaisseau/) | Jeu de combat spatial | three.js | ≈ 1 h |

Les durées sont approximatives, corrections comprises. Dans chaque dossier, vous trouverez aussi le texte complet de mes demandes à Opus.

## Par où commencer

- **Pour jouer tout de suite :** 07, 08, 09, 11 et 12. Cliquez sur « Code », puis « Download ZIP ». Ouvrez ensuite le fichier `index.html` du projet dans Chrome ou Edge. Rien à installer. Une bonne carte graphique aide.
- **Pour refaire un film :** 01 à 06, et 10. Ils se calculent image par image. Il faut en général Node.js, Chrome, ffmpeg, et Python avec numpy et scipy pour le son. Les commandes sont dans le dossier de chaque projet.
- Dans certains scripts, le chemin de Chrome est écrit pour Windows. Adaptez-le si vous êtes sur Mac ou Linux.

## Ce qui n'est pas dans ce dépôt

- **Les vidéos**, trop lourdes pour GitHub. Elles sont toutes dans la vidéo YouTube.
- **La musique d'ouverture** de la vidéo, qui vient de la Bibliothèque audio de YouTube.
- **Les textures de la Sainte-Chapelle**, près de 900 Mo, que les scripts fabriquent.

## Licence

Le code est gratuit, sous licence MIT ([`LICENSE`](LICENSE)). Vous pouvez l'utiliser et le modifier comme vous le souhaitez. Les éléments de tiers et leurs licences sont dans [`THIRD_PARTY.md`](THIRD_PARTY.md).
