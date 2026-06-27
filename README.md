# 📚 Docs by Anas Haddou

> Bibliothèque numérique interactive de rapports de projets, déployable sur Vercel.

## 🔗 Demo

Déployez sur [Vercel](https://vercel.com) en 1 clic.

## 🗂 Structure

```
docs-portfolio/
├── index.html       # Page d'accueil (bibliothèque)
├── reader.html      # Lecteur PDF interactif
├── style.css        # Design premium glassmorphism
├── books.js         # Données des livres
├── main.js          # Logique de la bibliothèque
├── reader.js        # Logique du lecteur PDF.js
├── vercel.json      # Configuration Vercel
└── docs/
    ├── MINISHOP.pdf
    ├── smartgrid.pdf
    ├── DJANGONOTES.pdf
    ├── Rapport-PlayerPredict.pdf
    ├── TELECOM-CHURN.pdf
    ├── erpJeeSMARTSTOCK.pdf
    ├── erpmobile.pdf
    ├── hospital_uml.pdf
    ├── java_projet.pdf
    └── DevOps.pdf
```

## 🚀 Déploiement sur Vercel

```bash
# 1. Installer Vercel CLI
npm i -g vercel

# 2. Se placer dans le dossier
cd docs-portfolio

# 3. Déployer
vercel --prod
```

## ✨ Fonctionnalités

- 📖 Navigation page par page avec animation de tournage de livre
- 🔍 Recherche en temps réel par titre, description, technologie
- 🏷 Filtres par catégorie (Web, IA & Data, Mobile, Desktop, DevOps)
- 🔖 Marque-pages persistants (localStorage)
- 📍 Dernière page lue mémorisée par livre
- 👁 Compteur de vues par livre
- ✨ Badge "Nouveau" automatique (projets < 6 mois)
- 🔎 Zoom + / Zoom − avec raccourcis clavier
- 📱 Navigation tactile (swipe)
- ⛶ Mode plein écran
- ⬇ Téléchargement PDF

## ⌨️ Raccourcis clavier

| Touche | Action |
|--------|--------|
| `→` / `↓` | Page suivante |
| `←` / `↑` | Page précédente |
| `+` | Zoom avant |
| `-` | Zoom arrière |
| `0` | Réinitialiser zoom |
| `F` | Plein écran |

## 🎨 Stack technique

- HTML5, CSS Vanilla, JavaScript ES6+
- [PDF.js](https://mozilla.github.io/pdf.js/) v3.11
- Google Fonts (Inter)
- Vercel (déploiement statique)
