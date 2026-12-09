# Miss Belgica

Un bingo de café à l'ancienne, jouable sur téléphone et sur ordinateur : cinq billes, vingt-cinq trous et deux cartes. Machine imaginaire, dans l'esprit des bingos électromécaniques des années 1951-1980. Les crédits sont fictifs.

**Jouer :** https://stefanmartin1967.github.io/miss-belgica/

Sur un téléphone Android, le bouton « Installer sur ce téléphone » en bas de page (ou le menu de Chrome, « Ajouter à l'écran d'accueil ») pose une icône Miss Belgica. Le jeu s'ouvre alors en plein écran et marche aussi sans réseau.

## Fichiers

- `index.html` : le jeu entier, en un seul fichier. Il est **produit** par `outils/build.js` : ne pas le modifier à la main.
- `manifest.webmanifest`, `sw.js`, `icons/` : l'installation sur l'écran d'accueil et le fonctionnement hors ligne.
- `outils/src.html` : la page (style, fronton, commandes, dessin du plateau).
- `outils/engine.js` : le plateau et la physique de la bille (trous, plots, champignons, anti-blocage).
- `outils/sim.js`, `outils/stats.js` : simulations de milliers de billes, pour vérifier qu'aucune ne se coince et que les trous sortent de façon équilibrée.

## Publier une modification

```
node outils/build.js
node outils/sim.js outils/engine.js 3000
```

Puis changer `VERSION` dans `sw.js`, pour que les téléphones où le jeu est installé reprennent la nouvelle version.
