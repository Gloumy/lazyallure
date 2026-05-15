# lazyallure — Plan d'implémentation

> App personnelle de suivi sportif construite sur l'API Strava.  
> Organisation GitHub : `lazycorps/lazyallure`

---

## Stack technique

| Couche | Technologie |
|---|---|
| Frontend + Backend | Nuxt 4 (Vue 3, TypeScript) |
| UI | Vuetify0 `@vuetify/v0` (headless) + SCSS natif |
| ORM | Drizzle ORM |
| Base de données | PostgreSQL (serveur existant) |
| Carte / GPS | Leaflet |
| Graphiques | Chart.js |
| Source de données | Strava API v3 (OAuth 2.0) |

> ⚠️ Vuetify0 est en alpha. Stable pour un projet perso, à surveiller pour une mise en prod élargie.  
> Étant headless, il ne fournit pas de styles — Tailwind CSS gère l'apparence.  
> Avantage majeur : un serveur MCP dédié permet à Claude Code de connaître l'API nativement.

---

## Structure du projet

> Nuxt 4 introduit un répertoire `app/` pour séparer le code applicatif de la configuration.

```
lazyallure/
├── app/                              # Code frontend (Nuxt 4)
│   ├── pages/
│   │   ├── index.vue                 # Dashboard
│   │   ├── login.vue                 # Connexion Strava
│   │   ├── records/
│   │   │   ├── index.vue             # Tous les PRs
│   │   │   └── [distance].vue        # Historique d'une distance
│   │   ├── segments/
│   │   │   ├── index.vue             # Liste des segments
│   │   │   └── [id].vue              # Détail d'un segment
│   │   ├── load.vue                  # Charge d'entraînement
│   │   ├── activities/
│   │   │   ├── index.vue             # Feed d'activités
│   │   │   └── [id].vue              # Détail d'une activité
│   │   └── settings.vue              # Paramètres & sync
│   ├── components/                   # Composants Vue réutilisables
│   ├── composables/                  # Composables (useActivities, useRecords...)
│   ├── layouts/
│   │   ├── default.vue               # Layout principal avec sidebar Vuetify
│   │   └── auth.vue                  # Layout minimal pour /login
│   ├── middleware/
│   │   └── auth.ts                   # Protection des routes
│   ├── plugins/
│   │   └── vuetify.ts                # Config Vuetify (thème, couleurs)
│   └── app.vue
├── server/                           # Code backend (Nitro)
│   ├── api/
│   │   ├── auth/
│   │   │   └── callback.get.ts       # Retour OAuth Strava
│   │   ├── webhook.post.ts           # Réception webhook Strava
│   │   ├── activities/
│   │   │   ├── index.get.ts          # Liste activités
│   │   │   └── [id].get.ts           # Détail activité
│   │   ├── records/
│   │   │   ├── index.get.ts          # Tous les PRs
│   │   │   └── [distance].get.ts     # PRs par distance
│   │   ├── segments/
│   │   │   ├── index.get.ts          # Liste segments
│   │   │   └── [id].get.ts           # Détail segment
│   │   ├── load.get.ts               # CTL/ATL/TSB
│   │   └── stats.get.ts              # Stats globales
│   ├── utils/
│   │   ├── strava.ts                 # Client Strava API
│   │   ├── auth.ts                   # OAuth helpers
│   │   ├── score.ts                  # Calcul du score (suffer_score / MET)
│   │   └── training-load.ts          # Calcul CTL/ATL/TSB
│   └── db/
│       ├── index.ts                  # Connexion Drizzle
│       └── schema.ts                 # Schéma complet
├── shared/                           # Code partagé server/client
│   └── types/
│       └── strava.ts                 # Types TypeScript communs
├── scripts/
│   └── backfill.ts                   # Script de backfill initial
├── public/
└── nuxt.config.ts
```

---

## Schéma de base de données

### `users`
```sql
id                    UUID PRIMARY KEY DEFAULT gen_random_uuid()
strava_athlete_id     BIGINT UNIQUE NOT NULL
username              VARCHAR(255)
firstname             VARCHAR(255)
lastname              VARCHAR(255)
profile_picture       TEXT
access_token          TEXT NOT NULL
refresh_token         TEXT NOT NULL
token_expires_at      TIMESTAMP NOT NULL
created_at            TIMESTAMP DEFAULT NOW()
updated_at            TIMESTAMP DEFAULT NOW()
```

### `activities`
```sql
id                    BIGINT PRIMARY KEY          -- ID Strava
user_id               UUID REFERENCES users(id)
name                  VARCHAR(255)
sport_type            VARCHAR(100)                -- Run, Ride, Swim, Hike...
start_date            TIMESTAMP
distance              FLOAT                       -- mètres
moving_time           INTEGER                     -- secondes
elapsed_time          INTEGER                     -- secondes
total_elevation_gain  FLOAT                       -- mètres
average_speed         FLOAT
max_speed             FLOAT
average_heartrate     FLOAT
max_heartrate         FLOAT
average_cadence       FLOAT
suffer_score          INTEGER                     -- peut être NULL
score                 FLOAT                       -- suffer_score OU moving_time_min × MET
map_polyline          TEXT                        -- summary_polyline encodée
start_latlng          FLOAT[]                     -- [lat, lng]
private               BOOLEAN DEFAULT FALSE
trainer               BOOLEAN DEFAULT FALSE
commute               BOOLEAN DEFAULT FALSE
created_at            TIMESTAMP DEFAULT NOW()
```

### `best_efforts`
```sql
id                    BIGINT PRIMARY KEY          -- ID Strava
activity_id           BIGINT REFERENCES activities(id)
name                  VARCHAR(100)                -- '5k', '10k', '1/2 Marathon'...
distance              FLOAT                       -- mètres
elapsed_time          INTEGER                     -- secondes
moving_time           INTEGER
start_date            TIMESTAMP
pr_rank               INTEGER                     -- 1, 2, 3 ou NULL
```

### `segment_efforts`
```sql
id                    BIGINT PRIMARY KEY          -- ID Strava
activity_id           BIGINT REFERENCES activities(id)
segment_id            BIGINT REFERENCES segments(id)
name                  VARCHAR(255)
elapsed_time          INTEGER                     -- secondes
moving_time           INTEGER
start_date            TIMESTAMP
distance              FLOAT
average_heartrate     FLOAT
max_heartrate         FLOAT
average_watts         FLOAT
pr_rank               INTEGER                     -- 1, 2, 3 ou NULL
kom_rank              INTEGER                     -- NULL si pas dans le top
```

### `segments`
```sql
id                    BIGINT PRIMARY KEY          -- ID Strava
name                  VARCHAR(255)
activity_type         VARCHAR(100)
distance              FLOAT
average_grade         FLOAT
maximum_grade         FLOAT
elevation_high        FLOAT
elevation_low         FLOAT
total_elevation_gain  FLOAT
start_latlng          FLOAT[]
end_latlng            FLOAT[]
```

### `splits`
```sql
id                    SERIAL PRIMARY KEY
activity_id           BIGINT REFERENCES activities(id)
split                 INTEGER                     -- numéro du km
distance              FLOAT
elapsed_time          INTEGER
moving_time           INTEGER
elevation_difference  FLOAT
average_speed         FLOAT
average_heartrate     FLOAT
average_grade_adjusted_speed FLOAT
pace_zone             INTEGER
```

---

## MET par sport (pour le calcul du score)

```typescript
// server/utils/score.ts
const MET_BY_SPORT: Record<string, number> = {
  Run:             8.0,
  TrailRun:        9.0,
  Ride:            5.5,
  MountainBikeRide: 6.5,
  GravelRide:      6.0,
  VirtualRide:     5.0,
  Swim:            6.0,
  Hike:            5.3,
  Walk:            3.5,
  NordicSki:       7.0,
  AlpineSki:       5.0,
  Rowing:          7.0,
  Workout:         4.5,
  // fallback
  default:         5.0,
}

export function calculateScore(activity: Activity): number {
  if (activity.suffer_score) return activity.suffer_score
  const met = MET_BY_SPORT[activity.sport_type] ?? MET_BY_SPORT.default
  const durationMinutes = activity.moving_time / 60
  return Math.round(durationMinutes * met)
}
```

---

## Calcul CTL / ATL / TSB

```typescript
// server/utils/training-load.ts
// CTL = fitness chronique (42 jours)
// ATL = fatigue aiguë (7 jours)
// TSB = fraîcheur = CTL - ATL

export function calculateTrainingLoad(activities: Activity[]) {
  // Trier par date ASC
  // Pour chaque jour : score du jour
  // CTL(j) = CTL(j-1) + (score - CTL(j-1)) / 42
  // ATL(j) = ATL(j-1) + (score - ATL(j-1)) / 7
  // TSB(j) = CTL(j-1) - ATL(j-1)
}
```

---

## Flow OAuth Strava

```
1. /login
   → Bouton "Se connecter avec Strava"
   → Redirect vers https://www.strava.com/oauth/authorize
     ?client_id=...
     &redirect_uri=https://lazyallure.app/auth/callback
     &response_type=code
     &scope=activity:read_all

2. /auth/callback?code=xxx
   → POST https://www.strava.com/oauth/token
   → Récupération access_token + refresh_token + athlete info
   → Upsert user en base
   → Redirect vers /

3. Middleware auth.ts
   → Vérifie token_expires_at
   → Si expiré : POST /oauth/token avec refresh_token
   → Mise à jour des tokens en base
   → Si pas de token : redirect /login
```

---

## Webhook Strava

```typescript
// server/api/webhook.post.ts

// Strava envoie :
// {
//   object_type: "activity",
//   object_id: 123456789,      ← activity_id
//   owner_id: 987654321,       ← strava_athlete_id → user en base
//   aspect_type: "create" | "update" | "delete"
// }

// À la réception :
// 1. Trouver le user via owner_id
// 2. Si aspect_type === "create" : GET /activities/{id} + upsert en base
// 3. Si aspect_type === "update" : mettre à jour les champs modifiés
// 4. Si aspect_type === "delete" : supprimer l'activité en base
```

> ⚠️ Strava exige un endpoint public pour enregistrer le webhook.  
> En dev : utiliser un tunnel ngrok temporaire.  
> En prod : l'endpoint est directement accessible sur le serveur.

---

## Script de backfill

```typescript
// scripts/backfill.ts
// À lancer une seule fois par utilisateur après le premier login

// 1. GET /athlete/activities?per_page=100&page=1 (paginer jusqu'à la fin)
// 2. Pour chaque activité :
//    - GET /activities/{id} → best_efforts + segment_efforts + splits
//    - Calculer le score (suffer_score ou MET × durée)
//    - Insérer en base
//    - Attendre 1s entre chaque requête pour respecter les rate limits
// 3. Fin → marquer le user comme "backfill_done" en base
```

**Quota estimé pour 465 activités :**
- ~5 appels pour la liste paginée
- 465 appels pour les détails
- Total : ~470 / 2000 quota journalier ✅

---

## Pages & fonctionnalités Phase 1

### `/login`
- Bouton de connexion Strava
- Redirect OAuth

### `/` — Dashboard
- Stats globales (distance totale, dénivelé, temps)
- Forme du jour (CTL / ATL / TSB)
- Score de la semaine
- PRs récents
- Dernière activité

### `/records`
- PRs par distance benchmark (400m, 1km, 1mi, 5km, 10km, semi, marathon)
- Badge PR / top 3 all-time
- Filtrable par type de sport

### `/records/[distance]`
- Historique complet sur cette distance
- Graphique de progression dans le temps
- Top 10 all-time

### `/segments`
- Liste de tous les segments courus
- PR, nombre de passages, évolution récente
- Tri par PR / passages / progression

### `/segments/[id]`
- Historique des efforts sur ce segment
- Graphique d'évolution
- Carte du segment (Leaflet)

### `/load`
- Courbe CTL / ATL / TSB
- Histogramme km par semaine (16 semaines)
- Répartition par type de sport

### `/activities`
- Feed filtrable (type, période, présence PR)
- Pagination
- Badge PR automatique

### `/activities/[id]`
- Carte GPS (Leaflet + polyline décodée)
- Splits km par km (allure + FC)
- Métriques complètes
- Segments courus dans cette activité

### `/settings`
- Statut connexion Strava
- Date du dernier sync
- Bouton re-sync manuel
- Statut du webhook

---

## Backlog

### Phase 2
- **Comparaison de courses similaires**
  - Matching par similarité de segments (score de Jaccard)
  - Validation visuelle sur carte
  - Comparaison splits + FC superposés année par année

### Phase 3
- **Challenges personnalisés** (objectifs de volume / régularité)
- **Comparaison inter-utilisateurs** avec gestion de la confidentialité (flag `private`)
- **Leaderboard** basé sur le score hebdomadaire / mensuel
- **Données Zepp** (HRV, sommeil, SpO2 croisés avec les activités)

### Bonus
- **Heatmap** des activités (depuis les `summary_polyline` déjà en base, rendu Deck.gl)

---

## Variables d'environnement

```env
DATABASE_URL=postgresql://user:password@host:5432/lazyallure

STRAVA_CLIENT_ID=
STRAVA_CLIENT_SECRET=
STRAVA_WEBHOOK_VERIFY_TOKEN=   # token aléatoire pour valider le webhook

NUXT_SESSION_SECRET=           # secret pour les sessions Nuxt
BASE_URL=https://lazyallure.app
```

## Configuration Vuetify0 + SCSS

```bash
# Installation
pnpm add @vuetify/v0
pnpm add -D sass

# Connecter le MCP Vuetify0 à Claude Code
claude mcp add --transport http vuetify-mcp https://mcp.vuetifyjs.com/mcp
```

```
app/assets/styles/
├── main.scss          # point d'entrée, importé dans nuxt.config.ts
├── _variables.scss    # couleurs, espacements, breakpoints
├── _typography.scss   # polices, tailles
└── _components.scss   # styles globaux des composants
```

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  css: ['~/assets/styles/main.scss'],
  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: '@use "~/assets/styles/variables" as *;'
        }
      }
    }
  }
})
```

---

## Ordre d'implémentation recommandé

> L'initialisation du projet Nuxt 4 est faite manuellement en CLI (`pnpm dlx nuxi@latest init lazyallure`).  
> Claude Code démarre depuis le projet initialisé.

**Phase 0 — Fondations**
1. Connexion PostgreSQL + schéma Drizzle + migrations
2. Setup SCSS (installation sass, structure assets/styles/)

**Phase 1 — Strava : login & données**
3. Flow OAuth Strava (login → callback → middleware)
4. Script de backfill (465 activités → base)
5. Webhook (nouvelles activités en temps réel)

**Phase 2 — Pages de stats**
6. Endpoints API (activités → records → segments → load)
7. Pages frontend dans le même ordre
8. Graphiques (Chart.js) et carte GPS (Leaflet)
9. Polish UI / responsive
