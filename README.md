# Portfolio — Baptiste Vincent

Portfolio de BUT Informatique (IUT de Laval, parcours Réalisation d'applications), présenté comme l'écran d'accueil d'une console de salon.

- Fond animé en 3D avec [Three.js](https://threejs.org/) : nappes de lumière et particules.
- Démarrage, sélection de l'utilisateur, rangée de tuiles qui s'ouvrent en plein écran.
- Contenu : profil, expériences, compétences, auto-évaluations BUT 1 et BUT 2, projets, culture, infographies recherche et ambitions.

## Lancer en local

Le site utilise des modules JavaScript : il faut un petit serveur.

```bash
python -m http.server 5173
```

Puis ouvrir http://localhost:5173.

## Modifier le contenu

Tout le texte est dans [`js/data.js`](js/data.js). Les images sont dans `assets/`, les documents joints dans `docs/`.

| Dossier | Contenu |
|---|---|
| `index.html` | Structure de la page |
| `css/style.css` | Styles et animations |
| `js/main.js` | Fond 3D, navigation, rendu des sections |
| `js/data.js` | Tout le contenu du portfolio |
| `assets/` | Photos, captures, grilles d'auto-évaluation |
| `docs/` | Pièces jointes (cahier des charges ÉcoGestUM) |
