<div align="center">

<img src="./public/assets/logo-icon.png" alt="Icône mijoté" width="84" height="84" />

# mijoté

**Votre cuisine illustrée, vivante et intelligente.**  
Gérez visuellement vos placards, votre réfrigérateur et votre congélateur, suivez vos dates limites (`J-2`) sans gaspillage, cuisinez avec ce que vous possédez déjà et préparez vos courses en quelques secondes.

[![React 19](https://img.shields.io/badge/React-19-151515?style=flat-square&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-938EC8?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind-v4-FBD160?style=flat-square&logo=tailwindcss&logoColor=151515)](https://tailwindcss.com)
[![SQLite](https://img.shields.io/badge/SQLite-Native_WAL-84A25E?style=flat-square&logo=sqlite&logoColor=white)](https://nodejs.org/api/sqlite.html)
[![Open Food Facts](https://img.shields.io/badge/Open_Food_Facts-API-F4A08E?style=flat-square)](https://world.openfoodfacts.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-FAF4EC?style=flat-square)](./LICENSE)

<br/>

<img src="./docs/screenshots/01-cuisine.png" alt="mijoté — Cuisine interactive 3D Clay" width="100%" />

</div>

---

## Pourquoi mijoté ?

La plupart des applications de cuisine sont soit de simples listes textuelles, soit des tableaux de bord chargés. **mijoté** adopte une approche inverse :

- **Une cuisine spatiale et apaisante** : vous ouvrez votre frigo, votre placard ou votre congélateur par une transition caméra fluide, puis gérez votre stock réel à la main sans friction.
- **L'IA au bon endroit, jamais intrusive** : l'assistant calcule les quantités selon le nombre de personnes, priorise les produits dont la date limite approche *uniquement* quand elle est renseignée, explique pourquoi il recommande un plat, signale les allergènes incertains et ne devine jamais une donnée non vérifiée.
- **Local-first & Open Source** : zéro abonnement cloud obligatoire — vos données sont synchronisées localement dans une base **SQLite** portable (`server/data/mijote.sqlite`) et accessibles hors-ligne.

> 🌐 **Démo en ligne** : [younsko.github.io/mijote](https://younsko.github.io/mijote/)

---

## Aperçu des écrans

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/02-frigo.png" alt="Mon frigo ouvert" />
      <p align="center"><strong>Mon frigo</strong> — Produits frais, dates limites (<code>J-2</code>) et ajustement rapide</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/03-placard.png" alt="Mon placard ouvert avec bulle -/+" />
      <p align="center"><strong>Mon placard</strong> — Paquets entamés suivis séparément (<code>320 g / 500 g</code>)</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/04-recettes.png" alt="On mange quoi ? Suggestions IA" />
      <p align="center"><strong>On mange quoi ?</strong> — Suggestions expliquées selon votre stock réel</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/05-recette-detail.png" alt="Détail recette split-screen" />
      <p align="center"><strong>Fiche recette</strong> — Adaptation automatique des portions, plaque & substitutions</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/06-courses.png" alt="Mes courses et chariot 3D" />
      <p align="center"><strong>Mes courses</strong> — Transfert confirmé des achats vers vos placards</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/07-ticket.png" alt="Vérifier le ticket OCR" />
      <p align="center"><strong>Vérifier le ticket</strong> — Validation obligatoire sans écraser les saisies manuelles</p>
    </td>
  </tr>
</table>

---

## Architecture technique

```mermaid
flowchart TB
    UI["Frontend React 19 + TypeScript + Tailwind v4<br/>(Cuisine pan/zoom, Recettes, Courses, Ticket, Profils)"]
    Store["KitchenContext + Journal InventoryEvent<br/>(Cache localStorage + synchro backend)"]
    API["Backend Proxy Express (server/index.mjs)<br/>Aucune clé API exposée côté navigateur"]
    SQLite["SQLite natif (node:sqlite WAL)<br/>server/data/mijote.sqlite"]
    OFF["Open Food Facts API<br/>(Marques, EAN, formats, allergènes)"]
    Gemini["Gemini API (@google/genai)<br/>Optionnel : OCR photo & recettes à la volée"]

    UI --> Store
    Store --> API
    API --> SQLite
    API --> OFF
    API -.-> Gemini
```

### Séparation stricte des modèles (`src/domain/models.ts`)
- `GenericProduct` vs `CommercialProductRef` (marque, référence EAN et format jamais devinés).
- `InventoryItem` : conserve séparément `remainingQuantity` et `initialPackageSize`, ainsi que `provenance`, `confidence`, `allergens` (`confirmed | uncertain`) et `expiryDate`.
- `InventoryEvent` : journal d'audit complet empêchant tout écrasement silencieux d'une quantité saisie manuellement.
- **12 avatars de profil inclusifs** (`public/assets/avatars/`) sélectionnables dans les paramètres.

---

## Démarrage rapide

### Prérequis
- **Node.js >= 22.11** (pour `node:sqlite` natif)

### Installation & lancement

```bash
git clone https://github.com/Younsko/mijote.git
cd mijote
npm install
npm run dev:all
```

- Application frontend : **http://localhost:5179**
- Backend proxy & SQLite : **http://localhost:3001**

### Configuration optionnelle (`.env`)
Copiez `.env.example` en `.env` si vous souhaitez activer l'OCR photo réel et la génération de recettes par IA côté serveur :

```env
PORT=3001
GEMINI_API_KEY=votre_cle_gemini_serveur
```

Sans `GEMINI_API_KEY`, **mijoté** reste 100 % utilisable avec son moteur local déterministe, le parseur de listes texte, l'API **Open Food Facts** et la base **SQLite**.

---

## Scripts disponibles

| Commande | Description |
| :--- | :--- |
| `npm run dev:all` | Démarre simultanément le serveur SQLite (`3001`) et Vite (`5179`) |
| `npm run dev` | Démarre uniquement le frontend Vite (`5179`) |
| `npm run server` | Démarre uniquement le backend Express + SQLite (`3001`) |
| `npm run test` | Exécute la suite de tests unitaires Vitest |
| `npm run build` | Vérification TypeScript stricte (`tsc -b`) + build de production |

---

## Licence

Distribué sous licence **MIT** — voir [`LICENSE`](./LICENSE).
