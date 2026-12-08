# Gigi time

Appli web installable sur iPhone pour suivre ses films et séries, épisode par épisode. Elle remplace TV Time, fermée le 15 juillet 2026.

Suivi du projet : Jira, projet **Gigi time** (GT).

## Lancer en local

```bash
npm install
npm run dev
```

L'appli s'ouvre sur http://localhost:5173. Vite affiche aussi une adresse réseau (`http://192.168.x.x:5173`) : ouvre-la dans Safari sur l'iPhone, connecté au même Wi-Fi, pour tester sur le téléphone.

Sans jeton TMDB, l'appli tourne en **mode démo** : quelques films et séries sans affiches.

## Jeton TMDB

1. Crée un compte sur [themoviedb.org](https://www.themoviedb.org/settings/api) et demande une clé API (usage personnel).
2. Copie le **jeton d'accès en lecture** (*API Read Access Token*).
3. Au choix :
   - en local, copie `.env.example` en `.env` et colle-le dans `VITE_TMDB_TOKEN` ;
   - dans l'appli, colle-le dans **Réglages > TMDB** (il reste sur le téléphone).

## Tests

```bash
npm test
```

Ils vérifient les règles de calcul : progression, épisode suivant, nombre de visionnages complets, durées.

## Mise en ligne (GitHub Pages)

1. Crée un dépôt GitHub et pousse le code sur `main`.
2. Dans le dépôt : **Settings > Pages > Source = GitHub Actions**.
3. Dans **Settings > Secrets and variables > Actions**, ajoute le secret `TMDB_TOKEN` avec le jeton.
4. Chaque push sur `main` lance les tests, le build et le déploiement (`.github/workflows/deploy.yml`).

L'adresse sera `https://<ton-pseudo>.github.io/<nom-du-depot>/`. Sur l'iPhone : Safari > Partager > **Sur l'écran d'accueil**.

## Organisation du code

| Dossier | Contenu |
| --- | --- |
| `src/lib/db.js` | Base locale (IndexedDB / Dexie) : titres, visionnages, listes, réglages, cache |
| `src/lib/tmdb.js` | Client API TMDB avec cache et repli hors ligne |
| `src/lib/demo.js` | Données du mode démo |
| `src/lib/progress.js` | Règles de calcul (progression, statuts, durées) |
| `src/lib/actions.js` | Ajouts, compteurs, saison / série vue, listes |
| `src/lib/backup.js` | Export / import de la sauvegarde |
| `src/pages/` | Un fichier par écran |
| `src/components/` | Éléments réutilisables (affiche, ligne d'épisode, panneaux) |

Un visionnage = une ligne dans la table `views`. Le compteur d'un film ou d'un épisode est le nombre de lignes, ce qui garde la date de chaque visionnage pour les stats.

## Avancement

- **Fait** : socle (GT-6 à GT-9), V1 (GT-11 à GT-20), début de l'accueil (séries en cours, prochains épisodes) et des stats (totaux).
- **À faire** : V2 (plateformes, sagas, calendrier, Découvrir), V3 (stats détaillées, bilan, succès, message de Noël), mise en ligne.
