# CV & Career Assistant (`CareerPilot AI`)

Plateforme SaaS complète de préparation, correction, traduction et gestion des CV, lettres de motivation et dossiers de candidature pour les formations et emplois à l'étranger.

---

## 1. Architecture Technique

| Composant | Technologie | Rôle |
|---|---|---|
| **Frontend** | Next.js 15 (App Router, TypeScript) + Tailwind CSS | Interface SaaS responsive, multilingue (**FR / DE / EN / AR** avec RTL), mode clair/sombre |
| **Backend** | NestJS 10 (TypeScript) + Swagger + Helmet + Throttler | API REST modulaire, JWT + RBAC, validation stricte, PDF export/import |
| **Base de données** | PostgreSQL 16 + Prisma ORM | 14 entités relationnelles, index, contraintes d'intégrité, migrations |
| **Stockage objets** | MinIO (S3 compatible) | Stockage privé des CV importés et justificatifs des checklists |
| **Admin DB (dev)** | pgAdmin 4 | Activé uniquement en développement via le profil Docker `dev` |
| **IA** | OpenAI API | Correction, amélioration, traduction, audit de dossiers (avec confirmation obligatoire) |

---

## 2. Prérequis

- **Docker** & **Docker Compose v2** (`docker compose up --build`)
- Pour exécution/tests hors conteneur : **Node.js 22+** et **npm 10+**

---

## 3. Installation & Configuration

1. Cloner ou ouvrir le dépôt, puis créer le fichier `.env` à partir du modèle :
   ```bash
   cp .env.example .env
   ```
2. Éditer `.env` pour définir des secrets robustes et votre clé OpenAI :
   - `POSTGRES_PASSWORD`
   - `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD`
   - `JWT_SECRET` / `JWT_REFRESH_SECRET` (32+ caractères)
   - `OPENAI_API_KEY`
   - `COMPOSE_PROFILES=dev` (laisse `pgadmin` actif en dev ; vider en production)

> Aucun secret ou clé API n'est stocké dans le code source.

---

## 4. Lancement en Développement

```bash
docker compose up --build
```

Services accessibles localement :
- **Frontend SaaS** : http://localhost:3000
- **Backend API** : http://localhost:4000/api/health
- **Documentation Swagger (dev)** : http://localhost:4000/api/docs
- **MinIO Console** : http://localhost:9002
- **pgAdmin (profil `dev`)** : http://localhost:5050

---

## 5. Base de données, Migrations & Seed Prisma

Les migrations s'appliquent automatiquement au démarrage du conteneur `backend` via [backend/docker-entrypoint.sh](backend/docker-entrypoint.sh).

Commandes manuelles utiles :
```bash
# Initialiser / appliquer les migrations + seed des pays, formations, langues
./scripts/db-init.sh

# Créer et appliquer une nouvelle migration en développement
./scripts/db-migrate.sh nom_de_la_migration
```

Les 14 modèles Prisma sont définis dans [backend/prisma/schema.prisma](backend/prisma/schema.prisma) :
`User`, `Profile`, `CV`, `CVVersion`, `CoverLetter`, `ApplicationFolder`, `Document`, `Checklist`, `ChecklistItem`, `Country`, `TrainingType`, `Language`, `AIAnalysis`, `Subscription`.

---

## 6. Modules Fonctionnels

1. **Authentification & RBAC** (`/api/auth/*`, `/api/users/*`) : inscription, connexion, déconnexion, refresh token, réinitialisation mot de passe, profil, rôles `USER` et `ADMIN`.
2. **Gestion des CV** (`/api/cvs/*`) : éditeur structuré, versions (`CVVersion`), import PDF/DOCX, scoring qualité & ATS, export PDF A4.
3. **Lettres de motivation** (`/api/cover-letters/*`) : génération personnalisée multilingue, édition, export PDF.
4. **Dossiers de candidature & Checklists dynamiques** (`/api/applications/*`) : création par pays / formation / domaine / langue / établissement / entreprise, checklist automatique (ex: `Allemagne → Ausbildung` avec les 11 pièces requises), statuts, commentaires et pièces jointes privées MinIO.
5. **Assistant IA** (`/api/ai/*`) : propositions générées par OpenAI (correction, expérience, traduction, audit de dossier) enregistrées en statut `PENDING_CONFIRMATION` nécessitant confirmation explicite avant toute écriture définitive.

---

## 7. Configuration de Production

1. Dans `.env` de production :
   - Définir `NODE_ENV=production` et laisser `COMPOSE_PROFILES=` vide (`pgadmin` désactivé).
   - Configurer des secrets forts et un `CORS_ORIGIN` restreint au domaine HTTPS final.
2. Lancer la stack de production :
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
   ```

---

## 8. Tests & Vérifications

```bash
# Backend : build TypeScript + tests unitaires et fonctionnels Jest
cd backend && npm run build && npm test

# Frontend : vérification TypeScript + lint + build Next.js
cd frontend && npm run typecheck && npm run lint && npm run build
```
