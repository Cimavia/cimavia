# Cahier des charges — Cimavia (suivi coach ↔ athlète)

> **Nom du projet :** Cimavia (diminutif `cmv`)
> **Version du document :** v1 (brouillon de travail détaillé)
> **Statut :** à valider
> **Développement :** réalisé en solo, assisté par Claude / Claude Code
> **Langue produit :** FR au lancement, EN rapidement (architecture i18n dès le départ)

---

## 1. Contexte et vision

### 1.1 Contexte
Le suivi coach ↔ athlète repose aujourd'hui sur des outils dispersés : WhatsApp (planification PDF, débriefs texte/audio/photo/vidéo, ajustements), le site de la banque (virement), et un fichier privé côté coach (suivi, points forts/faibles, objectifs, résultats). Cette dispersion nuit à la lisibilité du suivi et à la productivité du coach.

### 1.2 Vision
Centraliser dans une seule application l'ensemble du parcours : planification, exécution, débrief, communication, facturation et suivi de progression.

- **Sans sport cible :** l'application outille la relation coach ↔ athlète, quel que soit le sport. Le MVP a été pensé pour l'escalade ; le modèle livré est générique — tags libres à la place d'une catégorie fixe (#162), métriques et échelles maison — et #543 en retire les dernières traces (#544).
- **Athlète autonome (v1.0) :** un athlète peut aussi utiliser l'application **sans coach**, en mode auto-coaching — il crée et débriefe ses propres séances/planifications. Le MVP reste centré sur la relation coach↔athlète ; le modèle de données est conçu pour ne pas bloquer cet usage (voir §3 et §8).

---

## 2. Objectifs du MVP

- Le coach **crée et diffuse** des planifications (séances + exercices + documents).
- L'athlète **consulte** sa planification et **débriefe** chaque séance (texte libre + médias).
- **Messagerie** intégrée coach ↔ athlète (texte, audio, médias).
- **Facturation** : émission + suivi de statut (paiement réel externe en MVP).
- Le coach dispose d'une **fiche athlète** (champ libre).

### Indicateurs de succès (à affiner)
- Le coach gère tout le cycle sans repasser par WhatsApp.
- L'athlète débriefe ≥ 80 % de ses séances.
- Temps de création d'une planification réduit vs méthode actuelle.

---

## 3. Acteurs et rôles

| Rôle | Usage principal | Accès |
|------|----------------|-------|
| **Coach** | Création (exercices, séances, planifs) — plus confortable sur web | **Web + mobile** |
| **Athlète** | Usage quotidien (consultation, débrief, messages) — surtout mobile | **Web + mobile** |
| **Entreprise** | Réunit des Coachs, invite des athlètes (#602) ; ne coache ni ne s'entraîne, ne voit aucun contenu en v1 | **Web** (le mobile y renvoie) |
| **Admin** | Gestion comptes, support (rôle minimal en MVP) | Web |

> **Révisé (épique #7, livrée).** Ce ne sont plus des rôles exclusifs mais des **capacités
> cumulables** : un même compte peut porter `isCoach` et `isAthlete`, et l'auto-coaching est
> **livré** — il n'attend plus la v1.0. Le tableau ci-dessus se lit donc par capacité, pas par
> personne. Détail dans `CONTEXT.cimavia.md` § Acteurs & relation.

**Règles de relation** (révisées par l'épic #593 — un *(cible — #N)* marque ce que le code ne tient pas encore) :
- Architecture **multi-tenant** : plusieurs coachs, plusieurs athlètes, plusieurs entreprises.
- Un athlète a **0..N coachs**, en direct ou **via une entreprise** (#602), avec **un lien par couple** : planifications, débriefs, factures, fiches et conversations restent par couple.
  - Un athlète peut être **autonome** (0 coach) ou **s'auto-coacher** s'il porte aussi la capacité coach — livré avec l'épique #7, plus tôt que la v1.0 prévue ici. La liaison est **réversible** : un athlète autonome peut rejoindre un coach plus tard, et redevenir autonome si la relation se termine.
  - Une chaîne est possible (A coache B, B coache C) mais **jamais une boucle** : anti-cycle et anti-self à l'acceptation d'une invitation.
- Un coach a **N athlètes** et appartient à **0..N entreprises** (#601).
- Un compte **Entreprise** est **exclusif** : ni coach ni athlète. Un athlète qu'il invite est suivi par **chacun** de ses coachs (un lien par coach, marqué « via » l'entreprise) (#602).
- Les coachs d'une même entreprise s'ouvrent leurs exercices, séances et planifications par des **droits d'accès** (Lecture ou Écriture) — exercices et séances (#605), planifications (#607) ; supprimer, gérer les accès et réaffecter restent au propriétaire.
- **Les deux capacités accèdent aux deux clients** (web et mobile) — l'usage diffère, pas les droits d'accès aux plateformes.

---

## 4. Roadmap des fonctionnalités (priorisation par version)

Légende : **MVP** = première version livrable · **v1.0** = première version "produit" · **v1.x / v2** = consolidation · **Vision LT** = très long terme.

| Fonctionnalité | Version | Notes |
|----------------|---------|-------|
| Comptes, rôles, connexion | MVP | email + mot de passe, reset par e-mail |
| Liaison coach ↔ athlète (invitation) | MVP | un lien par couple ; plusieurs coachs par athlète (#599) |
| **Compte Entreprise** | v1.0 | exclusif (ni coach ni athlète) ; ajoute ses coachs, invite des athlètes ; espace web seul — #593 |
| **Plusieurs coachs par athlète** | v1.0 | 0..N, en direct ou via une entreprise — #593 |
| **Droits d'accès entre coachs d'une même entreprise** | v1.0 | Lecture / Écriture par exercice, séance ou planification ; supprimer et gérer les accès restent au propriétaire — #593 |
| **Conversations à plusieurs** | v1.0 | participants fixés à la création, lecture par participant — #593 |
| **Athlète autonome** (auto-coaching, sans coach) | v1.0 | 0 coach ; liaison réversible ; l'athlète crée/débriefe ses propres séances |
| Création d'exercices + documents joints | MVP | PDF/image/lien |
| Composition de séances | MVP | liste ordonnée d'exercices |
| Planification (nombre de semaines **libre**) | MVP | semaines type entraînement / décharge |
| Nombre de séances par semaine **libre** | MVP | dépend de l'athlète |
| Consultation planif/séances (athlète) | MVP | lecture hors-ligne |
| Modification d'exercice/séance en cours de planif | MVP | sans historique en MVP |
| Débrief de séance : **texte libre + photo/vidéo** | MVP | pas d'indicateur chiffré |
| Messagerie intégrée (texte, audio, médias) | MVP | asynchrone |
| Notifications push | MVP | nouvelle planif, modif, message, facture |
| Fiche athlète (**champ libre**) | MVP | côté coach |
| Facturation : émission + statut (payé/en attente) | MVP | paiement externe (virement) |
| Internationalisation (EN) | v1.0 | i18n techniquement prêt dès le MVP |
| **Paiement intégré** (PSP type Stripe) | v1.0 | + statut auto |
| Débrief **par exercice** | post-MVP | à évaluer ; MVP = débrief séance suffisant |
| **Débrief vocal** (audio joint au débrief) | P5 | Le modèle ne le bloque pas (`MediaType` extensible, flux d'upload identique). Différé à la messagerie, qui impose de toute façon de construire l'enregistreur/lecteur audio (§5.8) : l'ajouter au débrief coûtera alors quelques heures, contre une journée aujourd'hui. |
| Résultats de compétition | v1.0 | saisie + historique |
| Suivi/analyse de progression (tableaux de bord) | v1.x | agrégation des débriefs |
| Versionnement des planifications (historique) | v1.x | non MVP |
| Messagerie temps réel (présence, frappe) | v2 | MVP = asynchrone |
| Templates publics (bibliothèque ouverte au-delà de ses entreprises) | v2 | le partage entre coachs d'une entreprise est en v1.0 |
| Retirer un coach ou un athlète d'une entreprise, quitter une entreprise | v1.x | dépend de #213 — hors de l'épic #593 |
| Affecter un athlète d'entreprise à certains coachs seulement | v1.x | l'affectation retirera des liens — hors de l'épic #593 |
| Ce que voit le compte Entreprise (factures, activité), administrateurs nommés | v1.x | hors de l'épic #593 |
| Partager avec un coach hors de ses entreprises | v1.x | hors de l'épic #593 |
| Fiche athlète commune aux coachs d'un athlète | v1.x | une fiche par couple en v1.0 — hors de l'épic #593 |
| Ajouter ou retirer des participants d'une conversation, nommer un groupe | v1.x | hors de l'épic #593 |
| **Sans sport cible** | acquis | tags libres (#162), métriques et échelles maison ; dernières traces d'escalade : #543 |
| Marketplace / mise en relation coach-athlète | Vision LT | |

> Ce tableau est la **source de vérité du périmètre**. Toute nouvelle idée s'y ajoute avec une version cible avant d'être développée.

---

## 5. Description fonctionnelle (MVP)

### 5.1 Comptes et rôles
- Inscription / connexion email + mot de passe.
- Réinitialisation du mot de passe (« mot de passe oublié » → lien de reset par e-mail).
- OAuth (Google) en option v1.0.
- **Capacités** choisies à l'inscription, en cases à cocher (coach et/ou athlète, au moins une), modifiables ensuite depuis son compte — avec refus si la capacité est en cours d'usage (athlètes actifs, ou coach rattaché).
- **Compte Entreprise** : choisi **en premier** à l'inscription, exclusif des deux capacités ; « Nom de l'entreprise » remplace « Nom complet ». Il ajoute ses coachs et invite des athlètes (#602).
- Liaison : le coach invite par **adresse e-mail** (toute invitation est nominative depuis #390), l'athlète accepte depuis le compte qui la porte → **un lien par couple**. Un athlète peut rejoindre un coach même s'il en a déjà un (#599).
- **Auto-coaching (livré, épique #7) :** un compte portant les deux capacités crée ses propres exercices, séances et cycles, se les diffuse et les débriefe. Ni facturation ni notification vers soi-même ; la messagerie reste fermée (un fil suppose deux personnes). La liaison à un coach reste possible et **réversible** (voir §3).

### 5.2 Bibliothèque d'exercices (coach)
- Exercice : titre, consigne, tags libres (ex. *force*, *endurance*, *technique*) — ils remplacent la catégorie fixe depuis #162.
- Documents joints (PDF, image, lien vidéo).
- Réutilisable dans plusieurs séances.

### 5.3 Séances (coach)
- Séance = liste **ordonnée** d'exercices + consignes globales.
- Peut mélanger plusieurs types d'exercices.
- Réutilisable comme modèle.

### 5.4 Planifications (coach)
- Planif = cycle pour un athlète, **nombre de semaines libre**.
- Chaque semaine est de type **entraînement** ou **décharge**.
- **Nombre de séances par semaine libre** (selon l'athlète).
- Description globale du cycle + affectation des séances à des dates.
- Diffusion → notification athlète.
- À l'ajout dans une planif, les exercices d'une séance sont **copiés en instance** : le coach peut les modifier pour cet athlète sans toucher le modèle d'origine.

### 5.5 Consultation athlète (mobile/web)
- Vue calendrier/semaine.
- Détail séance : exercices, consignes, documents consultables.
- **Lecture hors-ligne** des séances de la semaine (utile en salle).

### 5.6 Débrief de séance (athlète)
- **Un champ texte libre** « retour sur la séance ».
- Pièces jointes **photos / vidéos**.
- Pas d'indicateur chiffré ni de statut par exercice en MVP (débrief par exercice → v1.0).
- Visible immédiatement par le coach.

### 5.7 Modification en cours de planif (coach)
- Modifier un/des exercices ou séances d'une planif diffusée.
- Notification à l'athlète.
- **Pas d'historique** des modifications en MVP.

### 5.8 Messagerie intégrée
- Conversation **à participants** (#611) : à deux ou à plusieurs (jusqu'à 20 autres participants), chacun avec sa marque de lecture. Une conversation est unique par ensemble de participants, à deux comme à plusieurs : en recréer une rouvre l'existante.
- Un athlète écrit à ses coachs ; un coach à ses athlètes et aux coachs de ses entreprises. Participants fixés à la création, sans nom de groupe ; le compte Entreprise n'est dans aucune conversation.
- Messages **texte, audio, photo, vidéo**.
- **Asynchrone** : pas de temps réel strict ; les nouveaux messages remontent via **notification push + polling** (TanStack Query). WebSocket temps réel (NestJS Gateway + Redis) **différé post-MVP**.

### 5.9 Fiche athlète (coach)
- **Un champ libre** rattaché à l'athlète (objectifs, points forts/faibles, notes).
- Modifiable par le coach uniquement.

### 5.10 Facturation
- Le coach émet une facture : période, montant, échéance.
- Statut **en attente / payé** (marquage manuel en MVP).
- L'athlète consulte ses factures.
- Paiement réel **externe** (virement). PSP intégré → v1.0.

---

## 6. Exigences non fonctionnelles

| Domaine | Exigence |
|--------|----------|
| **Sécurité** | Auth robuste (Better Auth), HTTPS, médias en buckets privés (URLs signées), **isolation des données scopée à l'acteur courant** (tenancy guard + Prisma Client Extension) — par propriété, droit d'accès (#605) ou participation (#611). Refus d'une version périmée (409) sur un exercice, une séance ou un cycle partagé (#604). |
| **RGPD / hébergement** | Données perso + médias : consentement, droit à l'effacement (suppression du compte depuis l'app, #256). **Hébergement en France** (résidence MVP, souveraineté visée — voir §7.5). **Pas de HDS** : Cimavia ne demande aucune donnée de santé et exclut l'usage dans un cadre de soins (#259, voir §7.5). |
| **i18n** | Toutes les chaînes externalisées dès le MVP (FR), EN activable en v1.0. |
| **Médias** | Compression côté client avant upload. Plafonds : vidéo **180 s** / 720p / **1 Go**, **10 vidéos** + **20 photos** (100 Mo, ≤1600 px) + **20 notes vocales** par débrief. Vidéo = principal poste de coût. |
| **Offline** | Lecture des séances de la semaine sans réseau (cache local). |
| **Notifications** | Push mobile + web. |
| **Performance** | Consultation fluide en réseau faible. |
| **Évolutivité** | Plusieurs coachs par athlète (#599) et partage entre coachs d'une entreprise (#605) ; générique, sans sport cible. |

---

## 7. Architecture technique

### 7.1 Vue d'ensemble
- **Monorepo** (Turborepo + pnpm) : une **API NestJS** + deux clients (**mobile** Expo, **web** React/Vite) + packages partagés (`@cmv/shared`, `@cmv/tokens`, `@cmv/tsconfig`).
- Le coach travaille surtout sur le **web** (création de contenu), l'athlète surtout sur **mobile** (consultation/débrief en salle) — mais les deux rôles accèdent aux deux clients.
- Toute la logique métier et l'accès aux données passent par l'**API NestJS** : isolation multi-tenant garantie à la couche données (tenancy guard + Prisma Client Extension), pas par la seule logique applicative.

```
┌────────────────────────┐   ┌────────────────────────┐
│  Mobile — Expo SDK 56   │   │  Web — React + Vite     │
│  Expo Router / NativeWind│  │  TanStack Router / Query│
└───────────┬─────────────┘   └────────────┬───────────┘
            │      HTTP (DTO @cmv/shared, validés Zod)  │
            └──────────────┬────────────────────────────┘
                ┌──────────▼─────────────────────────────┐
                │  API — NestJS (modules par feature)     │
                │  Better Auth │ Tenancy guard            │
                │  Prisma 7 + extension (scope tenant)    │
                └──────────┬───────────────┬──────────────┘
                ┌──────────▼──────┐  ┌──────▼──────────────┐
                │  PostgreSQL 18  │  │  Object Storage S3   │
                │ (NAS → à choisir)│ │   (SILO → à choisir) │
                └─────────────────┘  └──────────────────────┘
```

### 7.2 Stack proposée (et justification)

| Couche | Choix | Pourquoi |
|--------|-------|----------|
| Mobile | **Expo SDK 56 / React Native** (Expo Router, NativeWind — *vérifier la dernière version stable au démarrage, sortie 3×/an*) | Client athlète au quotidien ; New Architecture, Dev Build. |
| Web | **React 19 + Vite** (TanStack Router + Query, Tailwind v3) | Surface principale du coach (création de contenu). Pas de Next.js. |
| Langage | **TypeScript strict** partout | Types métier (DTO) + schémas Zod **partagés** front ↔ back via `@cmv/shared`. |
| Données serveur | **TanStack Query** | Cache, synchro, persistance du cache (lecture offline). |
| API | **NestJS 12** (modules par feature) | Logique métier, validation Zod, observabilité, point d'application du multi-tenant. |
| ORM / DB | **Prisma 7** (adapter-pg) + **PostgreSQL 18** | `prisma migrate` natif. Une instance `PrismaClient` unique, étendue (scope tenant). |
| Auth | **Better Auth** (`@thallesp/nestjs-better-auth`, `@better-auth/expo`) | Email/mot de passe + reset en MVP ; OAuth Google en v1.0. Session résolue par le tenancy guard. |
| Multi-tenant | **Tenancy guard + Prisma Client Extension** | Isolation à la couche données (pas de RLS). Voir §9. |
| Médias | **Object storage S3** (`@aws-sdk/client-s3` → Scaleway) | Buckets privés, URLs signées. Jamais le binaire en BDD. |
| Notifications | **expo-server-sdk** (côté NestJS) + **expo-notifications** (clients) | Push natif déclenché par l'API sur événements métier. |
| Observabilité | **Pino → Axiom** + **Sentry** (3 couches) | Logs JSON structurés ; erreurs centralisées. |
| i18n | **i18next** + `expo-localization` | Chaînes externalisées, FR puis EN. |
| Hébergement | **Preview** : NAS auto-hébergé (PostgreSQL + SILO), exposé par Cloudflare Tunnel. **Production** : à trancher (Scaleway ou Clever Cloud), cf. §7.5 et #259. | Données en France ; portabilité par variables d'env (voir §7.5). Redis **différé**. |
| Paiement (v1.0) | **Stripe** (Connect si reversement au coach) | Standard, bien documenté. |

> Choix assumé d'une **API custom NestJS** plutôt qu'un BaaS : plus de travail initial, mais contrôle total du modèle multi-tenant, **portabilité d'hébergement** (rien de propriétaire) et typage partagé bout-en-bout. Redis (cache / WebSocket) est **différé** au-delà du MVP.

### 7.3 Structure de projet (monorepo Turborepo + pnpm)

```
apps/
  api/        # NestJS — modules par feature : auth, account, exercise,
              #   session, plan, feedback, message, invoice + infra/ (prisma, storage, redis)
  mobile/     # Expo Router + NativeWind — app/ (routing) + feature/ + shared/
  web/        # React + Vite + TanStack Router/Query — feature/ + shared/
packages/
  shared/     # @cmv/shared — types métier (DTO) + schémas Zod, logique pure (front+back)
  tokens/     # @cmv/tokens — couleurs/spacing/typo → Tailwind (web) + NativeWind (mobile)
  tsconfig/   # @cmv/tsconfig — configs TS de base
```

L'affichage est conditionné par les **capacités** (`isCoach` / `isAthlete`, épique #7), pas par la plateforme : les deux capacités accèdent aux deux clients ; `User.role` ne décide plus que l'espace où l'on atterrit. Conventions détaillées par couche dans `architecture-choice.md`.

### 7.4 Environnements
- **local** (Docker `postgres:18-alpine`), **preview** (NAS auto-hébergé, `deploy/preview/`), **production** (GitLab Flow : `feature/*` → `main` → `preview` → `production`).
- Schéma versionné via **migrations Prisma** (`prisma migrate`) ; jamais de modif manuelle non versionnée en prod.
- Preview ne reçoit que des versions **promues** à la main (#266) et n'accepte que les inscriptions invitées (#263) : c'est un environnement de bêta, pas un bac à sable.

### 7.5 Hébergement français : résidence vs souveraineté
Deux niveaux à ne pas confondre :

- **Preview (aujourd'hui) :** tout tourne sur un **NAS auto-hébergé** en France — PostgreSQL, SILO pour les médias, exposé par Cloudflare Tunnel. Coût nul, données chez soi. *Limite :* une seule machine, sans sauvegarde hors-site automatique (dette P7-7), et le trafic est déchiffré chez Cloudflare.
- **Production (à trancher) :** deux cibles étudiées — **Scaleway** (Serverless Containers + Object Storage FR, résidence FR) et **Clever Cloud** (app + PostgreSQL + Redis + Cellar). Une zone standard suffit : le cadrage HDS ([#259](https://github.com/Cimavia/cimavia/issues/259)) a écarté la certification, et le choix se fait sur le coût et la résidence en France.

**Décision :** **concevoir portable** — aucune dépendance à une fonctionnalité propriétaire, la bascule se fait par **variables d'environnement** (`DATABASE_URL`, endpoint S3…). C'est ce qui permet de trancher l'hébergement de production plus tard sans réécriture, et c'est déjà éprouvé : le stockage a changé deux fois (MinIO → SILO, root → clé dédiée) sans toucher au code.

**HDS — tranché en #259 :** pas d'hébergeur certifié. L'obligation (art. L.1111-8 du code de la santé publique) vise les données recueillies lors d'activités de prévention, de diagnostic ou de soins : un Coach sportif n'en mène pas, et les conditions d'utilisation excluent le professionnel de santé qui suivrait ses patients. Décision sans qualification juridique, avec les déclencheurs qui la font tomber : `docs/dette/comptes-et-tenancy.md`, « Tranché en #259 ». Si elle tombe, Clever Cloud, OVHcloud et Scaleway proposent des offres certifiées.

---

## 8. Modèle de données (détaillé)

> Convention : `id` (PK), `created_at`/`updated_at`. Schéma posé en **Prisma** (P1) ; l'isolation tenant est appliquée par l'extension Prisma (§9), **pas par RLS**. Better Auth gère ses propres tables (sessions, comptes) à côté de `users`.

### 8.1 Tables

**users** (compte Better Auth + profil)
- `id`, `email`, `is_coach`, `is_athlete`, `is_company` (exclusif des deux autres), `role` enum(`coach`,`athlete`,`company`,`admin`) — persona d'affichage, déduit des capacités, `full_name`, `avatar_url`, `locale` (`fr`/`en`)

**coach_athlete** (relation, un lien par couple)
- `coach_id` → profiles, `athlete_id` → profiles, **UNIQUE (`coach_id`, `athlete_id`)**, `status` enum(`pending`,`active`), `invited_at`, `joined_at` ; `organization_id` nullable : l'entreprise dont il est né, `null` pour un lien direct (#602)

**organizations** (entreprise)
- `id` = celui du compte Entreprise ; le nom est celui du compte. Appartenance des coachs : `organization_coach`, une ligne par couple entreprise ↔ Coach (#601) ; des athlètes : `organization_athlete`, de même (#602)

**access_grants** (droit d'accès, #605)
- cible : exercice, séance ou planification (exactement une) ; bénéficiaire : entreprise ou coach (exactement un) ; niveau `none` / `read` / `write` ; `owner_id` dénormalisé ; unicité (cible, bénéficiaire)

**athlete_sheets** (fiche athlète, champ libre)
- `athlete_id` → profiles, `coach_id` → profiles, `content` text

**exercises** (bibliothèque coach)
- `coach_id`, `title`, `instructions` json (consigne structurée, nullable) ; tags libres à part

**exercise_documents**
- `exercise_id`, `storage_path`, `file_name`, `mime_type`

**sessions** (modèle de séance)
- `coach_id`, `title`, `notes` text (consignes globales)

**session_exercises** (composition du modèle)
- `session_id`, `exercise_id`, `position` int, `prescription` text

**plans** (planification d'un athlète)
- `coach_id`, `athlete_id`, `title`, `description` text, `start_date`, `status` enum(`draft`,`published`)

**plan_weeks**
- `plan_id`, `week_number` int, `type` enum(`training`,`deload`), `note`

**scheduled_sessions** (instance de séance dans une semaine)
- `plan_id`, `plan_week_id`, `source_session_id` (réf. modèle, nullable), `title`, `scheduled_date` date, `position` int, `status` enum(`planned`,`done`,`skipped`)

**scheduled_session_exercises** (exercices **copiés** en instance, modifiables par le coach)
- `scheduled_session_id`, `exercise_id` (réf. biblio pour les docs), `position`, `prescription` text

**session_feedback** (débrief)
- `scheduled_session_id`, `athlete_id`, `content` text

**feedback_media**
- `session_feedback_id`, `storage_path`, `media_type` enum(`image`,`video`)

**conversations**
- `kind` (`direct` / `group`), `participant_key` unique sur toutes les conversations, `last_message_at` — plus de `coach_id` / `athlete_id` (#611)

**conversation_participants** (#611)
- `conversation_id`, `user_id`, capacité de participation, `last_read_at`

**messages**
- `conversation_id`, `sender_id`, `type` enum(`text`,`audio`,`image`,`video`), `content` text (nullable), `storage_path` (nullable) — plus de `read_at`, remplacé par le `last_read_at` du participant (#611)

**invoices**
- `coach_id`, `athlete_id`, `period` (ex. `2026-07`), `amount_cents` int, `currency`, `status` enum(`pending`,`paid`), `issued_at`, `due_date`, `paid_at`, `note`

### 8.2 Relations clés
- `coach_athlete` unique par couple → **0..N coachs par athlète**. Aucune ligne = athlète **autonome**.
- `scheduled_session_exercises` est une **copie** des `session_exercises` : modifier une planif n'altère pas la bibliothèque (répond à « modifier un exercice en cours de planif »).
- `session_feedback` rattaché à `scheduled_sessions` → le coach relie débrief et séance prescrite.

> **Athlète autonome (v1.0) — impact modèle.** Les tables de contenu (`exercises`, `sessions`, `plans`…) sont rattachées à un **propriétaire** (en MVP : `coach_id`). Pour l'auto-coaching, l'athlète autonome devient propriétaire de son propre contenu. ~~Concevoir dès le MVP cette propriété comme un **`owner_id` générique**…~~ **Tranché par l'auto-coaching (épique #7)** : `coach_id` est resté, et un compte qui se coache écrit `coach_id = athlete_id` — aucune migration n'a été nécessaire.

---

## 9. Sécurité et multi-tenant

L'isolation des données est garantie **à la couche données**, dans l'API NestJS — **pas** par RLS Postgres (tous les accès passent par Prisma, donc l'extension suffit et reste portable).

- **Tenancy guard** (NestJS) : à partir de la session Better Auth, résout l'acteur courant (`User`) et la capacité exercée par la route, puis les injecte dans le contexte de requête.
- **Prisma Client Extension** : applique automatiquement le scope tenant à **toute** requête métier, sous trois formes — colonne directe, élément partageable (propriétaire ou droit d'accès, selon l'opération : lire, écrire, administrer — le droit d'accès (#605)), participation à une conversation (#611). Aucune query ne s'exécute hors scope.
- **Invariant** : un coach ne lit/écrit que ce qu'il possède ou ce qu'un droit d'accès lui ouvre (#605), et ne touche que SES athlètes ; un athlète (lié ou autonome) que SES données ; un compte Entreprise, aucun contenu d'entraînement. Deux capacités, deux scopes, jamais un `OR` entre elles. Toute nouvelle entité métier doit être rattachée au tenant.
- **Médias** : buckets **privés** en object storage ; accès uniquement via **URLs signées** générées par l'API après contrôle du scope (jamais d'accès direct au bucket).
- **Messagerie** : un utilisateur ne lit que les messages des conversations dont il est participant, au titre de la capacité exercée (#611).
- **Tests e2e d'isolation obligatoires** : vérifier qu'un coach A ne peut jamais lire/écrire les données d'un athlète du coach B, ni un élément qu'on ne lui a pas ouvert.

> Décidé dès le départ plutôt que de gérer l'autorisation au cas par cas dans chaque service. Détail dans `architecture-choice.md` §6.

---

## 10. Gestion des médias
- Capture via `expo-camera` / `expo-image-picker`.
- **Compression côté client** avant upload (réduction du coût stockage/bande passante).
- **Plafonds :** vidéo **180 s max**, **720p max**, **1 Go max**, **10 vidéos** par débrief ; photos **20 max** (100 Mo), réduites à ~1600 px ; **20 notes vocales** (5 min / 100 Mo). Relevés depuis les valeurs MVP d'origine (60 s, 50 Mo / 10 Mo / 3 notes) : les tailles en P4, la **durée** avec l'envoi découpé des médias, puis les **comptes en #156**, la sélection multiple ayant montré que c'était le nombre qui gênait.
- Upload vers l'**object storage S3** (Scaleway en MVP) : bucket **privé**, accès via **URLs signées** délivrées par l'API.
- Vidéos = principal poste de coût : ces plafonds gardent les coûts prévisibles ; bascule vers stockage objet externe + CDN si le volume grandit.

---

## 11. Internationalisation
- Toutes les chaînes UI **externalisées** (`fr.json`) dès le MVP — aucune chaîne en dur.
- `locale` stocké par utilisateur ; détection via `expo-localization`.
- EN activé en v1.0 par simple ajout de `en.json`.
- Prévoir l'impact i18n sur les formats de date et la facturation.

---

## 12. Notifications et offline
- **Notifications push** : `expo-notifications` (clients) + `expo-server-sdk` côté **NestJS**, déclenchées par l'API sur événements métier (nouvelle planif, modif, message, facture).
- **Offline (lecture)** : cache des séances de la semaine via persistance TanStack Query (+ stockage local type MMKV/SQLite). L'écriture (débrief) peut être différée et synchronisée à la reconnexion (amélioration possible post-MVP).

---

## 13. Business model — pistes (hors MVP)
Gratuit au lancement. À structurer ensuite :
- **Abonnement coach** (par nombre d'athlètes).
- **Commission** sur la facturation in-app (nécessite le paiement intégré v1.0).
- **Freemium** (limites de stockage médias, fonctions de suivi avancées).

---

## 14. Risques et points d'attention
- **Coût stockage/bande passante vidéo** (poste n°1).
- **Messagerie** = module le plus complexe du MVP.
- **RGPD / données sensibles** (médias d'entraînement).
- **Adoption** : l'app doit être *au moins aussi simple* que WhatsApp.
- **Dérive de périmètre** : s'en tenir à la roadmap (§4).
- **Montée de version Expo** (3 SDK/an) : prévoir des mises à jour régulières.

---

## 15. Questions ouvertes restantes
- ~~Région d'hébergement~~ → **tranché : France** (preview auto-hébergé sur NAS ; cible de production à choisir entre Scaleway et Clever Cloud, sans exigence HDS depuis #259, voir §7.5).
- ~~Limites vidéo MVP~~ → **tranché** : 60 s / 720p. Tout a été relevé depuis sauf le 720p : la durée (180 s, envoi découpé), les tailles (1 Go vidéo, 100 Mo photo/audio) et les comptes (#156 : 10 vidéos + 20 photos).
- ~~Débrief par exercice~~ → **tranché** : débrief séance suffit en MVP, par exercice à évaluer plus tard.
- ~~Les données d'entraînement sont-elles qualifiables de **données de santé** (→ obligation HDS) ?~~ → **tranché en #259** : non, tant que Cimavia n'en demande aucune et exclut l'usage dans un cadre de soins — sans qualification juridique (voir §7.5).
- Modèle économique : abonnement vs commission — à trancher avant v1.0.
- ~~Athlète autonome : `owner_id` générique ou refactor à l'arrivée de l'auto-coaching ?~~ → **tranché** (épique #7) : ni l'un ni l'autre, `coach_id = athlete_id` pour un compte qui se coache (voir §8).

---

*Document de travail à itérer. Les versions des outils (Expo SDK, NestJS, Prisma, Postgres) évoluant régulièrement, vérifier les dernières versions stables au démarrage du projet.*
