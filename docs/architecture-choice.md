# Architecture choices — règles & conventions

Document vivant des choix architecturaux de **cimavia** (monorepo `api` + `mobile` + `web`). Chaque règle a été décidée explicitement et s'applique à toute nouvelle feature/contribution.

Glossaire métier : `CONTEXT.cimavia.md`. Préfixe composants : `Cmv`. Scope packages : `@cmv/*`.

---

## 1. Monorepo

```
apps/
  api/                # NestJS — modules par feature (cf. §2)
  mobile/             # Expo Router + NativeWind (cf. §3)
  web/                # React + Vite + TanStack (cf. §4)
packages/
  e2e/                # @cmv/e2e — outillage des e2e (port et base par worktree)
  shared/             # @cmv/shared — types métier (DTO), schémas Zod, logique pure
  tokens/             # @cmv/tokens — design tokens (couleurs/spacing/typo)
  tsconfig/           # @cmv/tsconfig — configs TS de base
```

Règle de promotion : un type/une fonction utilisé par **2+ apps** monte dans un package (`@cmv/*`). Spécifique à une app → reste dans l'app.

### Plomberie HTTP partagée — `create<X>Api(api)`

Un appel HTTP que **les deux clients** font n'a rien de spécifique à l'un d'eux : mêmes routes, mêmes DTO, mêmes clés de cache TanStack Query. Seule l'UI diffère. Il vit donc dans `@cmv/shared/api/<feature>.api.ts`, sous la forme d'une **fabrique qui reçoit le client** : `createNotificationApi(api)`, `createReminderApi(api)`. Chaque app n'y injecte que le sien (cookie de navigateur côté web, cookie SecureStore côté mobile) et réexporte les clés de cache — deux à trois lignes dans son `feature/<x>/api.ts`.

> **Pourquoi c'est une règle** : dupliqué, un chemin d'API change d'un côté sans l'autre, et le seuil de duplication SonarCloud (`new_duplicated_lines_density` ≤ 3 %) fait échouer la PR. La bonne réponse est la promotion, **jamais** une exclusion Sonar — seule exception, les catalogues de traduction de l'API (`problem/locale/`), où deux langues portent les mêmes clés par construction (#936). À faire dès le **premier** client si le second est prévu : l'écran mobile des rappels (#46) est reporté, sa plomberie est déjà partagée.

---

## 2. Backend (`apps/api`, NestJS)

### Modules par feature
Un module par domaine métier : `auth/`, `account/` (users, rôles, relation coach↔athlète, fiche athlète), `exercise/`, `session/`, `plan/`, `feedback/`, `message/`, `invoice/`. Infra technique transverse à part : `infra/` (`prisma/`, `storage/`, `redis/` à venir).

### Accès données
- **Une seule instance `PrismaClient`**, partagée (et étendue, cf. §5). Adapter `@prisma/adapter-pg`.
- Pas de SQL brut hors migrations. `prisma migrate dev` doit fonctionner (BDD MVP = Neon free, Prisma-natif — ne pas réintroduire une BDD qui casse le shadow database).

### Configuration de l'app — **`app.setup.ts` (point unique)**
Tout ce qui configure l'app HTTP (pipe de validation global, CORS…) vit dans **`configureApp(app)`**, appelé par `main.ts` **ET** par les tests e2e.

> **Pourquoi c'est une règle et pas un détail** : `Test.createTestingModule()` **n'exécute pas `main.ts`**. Tout comportement câblé uniquement là (validation, CORS) est **absent des tests** — l'API testée n'est alors pas celle qui tourne en prod. Deux bugs réels en P2 : la validation Zod inactive en e2e, et un CORS refusant `PUT`/`PATCH`/`DELETE` en preflight (invisible en supertest, qui n'émet pas de preflight). Toute nouvelle config HTTP passe par `configureApp`, et est couverte par un e2e.

### Validation
- Toute entrée HTTP validée par **Zod** (`@cmv/shared`). DTO = schéma Zod + type inféré, **partagés** front/back. Pas de DTO redéfini côté app.
- **Les contraintes vivent dans le schéma**, pas dans le service : types MIME acceptés, tailles max, longueurs… Ainsi la règle est appliquée par le pipe (400 automatique) **et** réutilisable par le client (cf. `requestUploadUrlSchema`, `isAllowedDocumentMime`). Un contrôle réécrit dans un service est une duplication.
- Schéma non portable par une classe DTO (**union discriminée**) → `@Body(new ZodSchemaPipe(schema))` par route (une classe ne peut pas étendre un type union).
- **La requête se valide entière** : `@Query() query: XxxQueryDto` (ou `@Query(new ZodSchemaPipe(schema))`), jamais `@Query("clé") valeur: string`. Une clé répétée arrive en **tableau**, et une clé lue brute le portait jusqu'au service — un 500 (#352). `route-declarations.e2e-spec.ts` refuse tout argument `@Query` monté sans schéma.
- `ConfigModule` + Zod valident l'environnement **au boot** : l'API refuse de démarrer si une variable manque/est mal typée.

### Observabilité
- `nestjs-pino` → Axiom (logs JSON structurés). `instrument.ts` = **1er import** de `main.ts`. `ProblemExceptionFilter` custom : capture Sentry et rendu RFC 9457 (`application/problem+json`, #698), dans la langue de la requête (#936, §10). Pas de `console.*` : Sentry/Pino sont les canaux.

---

## 3. Mobile (`apps/mobile`, Expo Router + NativeWind)

### Structure cible
```
app/                  # routing only — pas de logique
  (auth)/ login.tsx, register.tsx          # shells
  (app)/(tabs)/ ...                         # shells
feature/              # features métier
  <feat>/  api.ts  constant.ts  component/  hook/  screen/  index.ts
shared/
  component/          # design system Cmv*
  hook/  lib/ (api, auth, query, error)  theme/  type/  util/
```

### Règle « pure shells »
Tout `.tsx` sous `app/` est soit du routing (`_layout.tsx`, et le `index.tsx` **racine**, qui aiguille la session), soit un shell d'1 ligne :
```ts
export { ScreenName as default } from "@/feature/<feat>";
```
Aucune logique, aucun JSX dans `app/<screen>.tsx`. Un `_layout.tsx` porte la navigation (pile, onglets, garde, redirection) **dans son composant**, et rien d'autre au niveau du fichier : ni fonction, ni constante, ni type — une décision qu'on voudrait y poser vit dans `shared/lib/`, où elle se teste (la pastille d'onglet, `tabBadgeOption`, en est sortie en #623). Vérifié par les plugins `useRouteShell` et `noLogicInLayout` ; le `index.tsx` racine le déclare par un `biome-ignore-all`.

### Promotion feature → shared
Composant/hook **générique** (sans métier : un lecteur vidéo, un visualiseur d'image, un enregistreur) utilisé par **2+** features → `shared/`, préfixé `Cmv`. Un composant **métier** reste chez la feature qui le possède, quel que soit le nombre de features qui l'importent : `AthleteSheetPanel` vit dans `feature/athlete` et sert aussi le tableau de bord et les débriefs ; `Composer` et `MessageBubble` vivent dans `feature/message` et servent aussi le débrief. `shared/component/` est le **design system**, pas un fourre-tout de ce qui est partagé. Type métier front+back → `@cmv/shared`.

**`shared/` ne dépend d'aucune feature**, web comme mobile : un code partagé qui a besoin d'une feature appartient à une feature — le cadre d'écran web est `feature/shell` (`AppShell`), la garde de capacité `feature/auth` (`RoleGate`). Une feature qui en importe une autre est la norme. Vérifié par le plugin `noFeatureImportInShared` (tranché en #372).

### NativeWind content paths — **critique**
À chaque création/renommage de dossier, mettre à jour `tailwind.config.js#content[]` (`./app`, `./feature`, `./shared`). Sinon NativeWind n'extrait pas les classes → CSS incomplet → bugs visuels silencieux non rattrapés par le typecheck.

---

## 4. Web (`apps/web`, React + Vite)

- **Pas de Next.js.** React 19 + Vite + **TanStack Router** (routing) + **TanStack Query** (data) + Tailwind v3.
- Même découpage d'esprit que mobile : `feature/<feat>/` (api, component, hook, screen) + `shared/` (lib api/auth/query, theme, util). `shared/` n'importe aucune feature (§3). Routing TanStack ≈ rôle des shells : pas de logique métier dans la définition de routes.
- Mêmes règles design system (§5) : composants `Cmv`, tokens partagés, zéro hex hors tokens.
- Surface principale du **coach** (création de contenu) ; reste responsive pour dépannage athlète.

---

## 5. Design system (web + mobile)

### Tokens — source unique
- **`@cmv/tokens`** porte couleurs/spacing/typo. Exposé à **Tailwind (web)** ET **NativeWind (mobile)** → classes `bg-cmv-*`, `text-cmv-*`, `border-cmv-*`.
- **Règle stricte** : **zéro `#xxxxxx` dans le code hors `@cmv/tokens` / `theme/`**. Nouvelle couleur → l'ajouter au token puis aux configs Tailwind.

### Composants
- Préfixe **`Cmv`** pour les composants du design system (`CmvButton`, `CmvCard`, `CmvScreen`…). **Ne pas** préfixer d'éventuelles primitives générées par un outil tiers (les garder non-préfixées dans un dossier `ui/` à part).
- Atomic Design : atoms → molecules → organisms → templates → pages. Composants **non partagés** web↔mobile (implémentations distinctes) ; seuls les **tokens** sont partagés.
- Wrappers de primitives RN : étendre via `Pick<XProps, ...>`, prop list explicite (pas de `Omit + ...rest` global), spread typé.
- **Variants** (`{ containerClassName, textClassName }`) vs **Modifiers** (chaînes Tailwind composables via `cn`). Un même `cn(...)` répété 3× → créer un variant.
- Composants conditionnels : `if (!visible) return null;` plutôt qu'un Fragment `{visible && ...}`.

---

## 6. Multi-tenant — **règle structurante**

L'isolation des données est garantie **à la couche données**, pas par la seule logique applicative.

> Un *(cible — #N)* marque ce que le code ne tient pas encore : la PR de #N le rend vrai et retire le marqueur (« Tranché en #593 » ; dette MC-1, close en #611 avec le dernier marqueur de l'épic).

- **Relations** : un `Athlete` a **0..N `Coach`**, en direct ou **via une entreprise** (#602), avec **un lien `CoachAthlete` par couple** : planifications, débriefs, factures, fiches et conversations restent par couple. 1 `Coach` = N `Athlete`. Un `Coach` appartient à 0..N `Organization` (table `organization_coach`, #601). La relation reste **nullable et réversible** — rompre un lien le passe à `ENDED` sans rien effacer : archive en lecture des deux côtés, gardée dans le scope : un Plan porte la date de fin du lien de son couple (`followEndedAt`, copiée à la rupture — Prisma ne compare pas les colonnes de deux tables), et le scope ferme à l'écriture, pour tous, ce qui pend d'un Plan dont le suivi est terminé, ainsi que la fiche et le fil `DIRECT` du couple (#909). 0 coach = athlète **autonome**, ou **auto-coaching** (`coachId = athleteId`, sans ligne `CoachAthlete` — l'auto-relation est interdite par le CHECK `coach_athlete_not_self`). Aucune table « relations » : elles se déduisent du lien et de l'appartenance.
- **Capacités, pas rôle** (#9/#10) : l'autorisation se décide sur `isCoach`/`isAthlete`, deux drapeaux **cumulables**. Le compte **Entreprise** porte une troisième capacité, `company`, **exclusive** des deux autres (CHECK `user_company_exclusive`, refus 400 à l'inscription) : il ne coache ni ne s'entraîne, et n'a de scope que sur les modèles d'entreprise. `TENANT_SCOPES` le dit par sa forme : un modèle d'entraînement n'a pas de clé `company`, un modèle d'entreprise n'a que celle-là. `role` survit comme persona d'affichage et ne fonde plus aucun droit — il est d'ailleurs absent de `TenantContext`, ce qui rend la règle exécutable plutôt que déclarée.
- **La route déclare la capacité qu'elle exerce** : `@RequireCapability("coach")` sert DEUX mécanismes — `CapabilitiesGuard` en fait une exigence (403), `TenancyInterceptor` en fait le **scope**. Une déclaration, deux lecteurs, via un helper partagé : exigence et scope ne peuvent pas diverger. Les routes servies aux deux capacités portent `"either"` et se font préciser le titre par `?as=` — **400** si un compte cumulant ne le donne pas, plutôt qu'un choix arbitraire. Une route authentifiée qui n'exerce **aucune** capacité le déclare aussi, par `@ExercisesNoCapability()` : **chaque route montée se déclare** — `@RequireCapability`, `@ExercisesNoCapability`, ou joignable sans session (`@AllowAnonymous`, `@OptionalAuth`), qui n'exige alors jamais de capacité. `test/route-declarations.e2e-spec.ts` refuse l'oubli en nommant la route (#622) et fige la surface sans session : rendre une route anonyme s'y ajoute à la main.
- **Prisma Client Extension** : applique automatiquement le scope tenant à toute requête. Aucune query métier ne s'exécute sans scope. Une route sans capacité exercée (`@ExercisesNoCapability()`) ne peut toucher qu'un modèle dont les deux scopes coïncident (`Notification`, `PushToken`) ; pour qualifier une lecture ponctuelle sans donner de titre à la route entière, `runAsCapability`.
- **Trois formes de scope**, au sein de la capacité exercée :
  1. **Colonne directe** — une colonne comparée à l'acteur (`coachId`, `athleteId`, `recipientId`…). C'est la forme de tout modèle non partageable.
  2. **Élément partageable** — exercice, séance, planification et leurs enfants : l'acteur en est **propriétaire**, ou un **droit d'accès** (`AccessGrant`) le vise, lui ou l'une de ses entreprises — exercices et séances, ouverts aux entreprises (#605) ; planifications, ouvertes aux seuls Coachs de leur athlète (#607) ; lignes Coach, prioritaires sur celles de leurs entreprises, « Aucun » compris (#608). Le filtre dépend de l'**opération** : lecture (≥ `READ`), écriture (`WRITE`), administration (propriétaire seul — supprimer l'élément, gérer ses accès, réaffecter une planification). Le registre (`tenancy/tenant-scope.ts`) déclare donc, par capacité, un **constructeur** de filtre `(acteur, classe) → where` ; la classe d'une opération Prisma se décide par modèle (`operationKindOf`) — supprimer une racine est de l'administration, supprimer un enfant une écriture. Un enfant se filtre **à travers sa racine** (`throughRoot`) : c'est un filtre `where`, pas un `include`, il reste donc dans la requête scopée (`sharedChild`).
  3. **Participation** — une conversation et ses messages se lisent si l'on en est **participant**, au titre de la capacité exercée (#611) : `ConversationParticipant`, interrogé par `participation(capacité)` dans le registre. Les participants sont **figés** — l'extension refuse toute écriture imbriquée qui les toucherait, sauf la création, où l'acteur doit figurer à son titre.
- **Ce qui demeure** : deux capacités, deux scopes, **jamais un `OR` entre elles** — cumuler les deux n'ouvre aucune porte. Le filtre composé (propriétaire OU droit) vit **au sein** d'une capacité ; il ne la franchit pas. Un coach ne lit/écrit que ce qu'il possède ou ce qu'on lui a ouvert, et ne touche que SES athlètes ; un athlète, que SES données.
- **Tests** : e2e d'isolation obligatoires — un coach A n'accède jamais aux données d'un athlète du coach B ni à un élément qu'on ne lui a pas ouvert, un compte à double capacité ne franchit la frontière dans **aucun** de ses deux titres, et un compte Entreprise n'atteint aucun contenu d'entraînement.

### Pièges du scope automatique (appris en P2, complétés en #593 — à respecter pour toute entité)

1. **Le champ tenant doit être DIRECT sur le modèle.** L'extension scope par un champ du modèle lui-même (`TENANT_SCOPES`). Les tables enfant (`ExerciseDocument`, `SessionExercise`) portent donc un **`coachId` dénormalisé** — on ne s'appuie pas sur le parent pour le **lire**. Un modèle absent du registre est **refusé** (fail-closed). Un enfant d'élément partageable se filtre en plus à travers sa racine (#605) ; sa colonne dénormalisée reste celle du **propriétaire** (piège n°7).
2. **Les `include` imbriqués ne sont PAS scopés.** L'extension n'intercepte que les opérations de **premier niveau** : un `include: { exercise: true }` lit la table jointe **sans filtre tenant**. Conséquence : ne jamais résoudre une donnée d'un autre modèle par un `include` — la charger par une **requête scopée séparée** (cf. `ExerciseService.loadAccessibleOrThrow`). **Exception assumée** (#605) : une lecture **ancrée** sur un élément déjà prouvé lisible — les exercices d'une séance lisible (`SESSION_DETAIL_INCLUDE`), les droits et le propriétaire d'un élément lisible (`ACCESS_INCLUDE`). Le droit vient alors de la racine ; c'est ainsi qu'un exercice privé se lit **dans** la séance ouverte qui le cite, et nulle part ailleurs — à condition qu'il appartienne au propriétaire de la séance : l'exercice d'un tiers ne s'ouvre pas en étant cité.
3. **Les FK n'imposent pas le tenant.** Rien n'empêche en base de référencer l'`exerciseId` d'un autre coach. Toute référence entrante venant du client doit être **prouvée accessible** avant écriture — possédée, ou ouverte par un droit d'accès, ou lue à travers la séance accessible qui la cite déjà : `ExerciseService.loadAccessibleOrThrow` → 400 (#605, remplace les trois gardes « possédée » de #353).
4. **Les suppressions `Restrict` doivent être gardées côté applicatif.** Sinon la violation de FK remonte en 500 : préférer un **409 explicite** et actionnable (cf. suppression d'un exercice utilisé dans une séance).
5. **Un chemin partagé qui touche une entité mono-capacité doit dire laquelle.** `Reminder` n'a pas de scope athlète : le centre de notifications, servi aux deux, lèverait une **erreur** (pas un 403, pas une liste vide) en le lisant sans titre. La lecture concernée est donc qualifiée au plus près (`runAsCapability`), sans donner de titre à la route — un centre de notifications montre ce qui est adressé au compte, tous espaces confondus.
6. **Le scope protège la base, pas le storage.** Une clé objet (`storagePath`) reçue du client désigne un objet du bucket que rien en base ne rattache à l'acteur : elle doit être prouvée **accessible** avant écriture, comme une FK (piège n°3) ; la clé d'un document ajouté par un rédacteur se range sous le préfixe du **propriétaire** de l'exercice, jamais de l'acteur (#605). Toute clé se construit par `buildObjectKey` et se vérifie par `assertKeyUnder` (`infra/storage/object-key.ts`), sous un préfixe **recalculé côté serveur** — jamais lu dans la requête (cf. #293 : sans cela, rattacher la clé d'un autre tenant permettait de lire puis de supprimer son objet).
7. **Le propriétaire d'une écriture se dérive du parent, jamais de l'acteur.** Quand M écrit dans l'exercice de C, le `coachId` dénormalisé de l'enfant (document, tag, exercice de séance, semaine…) reste celui de C — sinon la ligne sort du scope de son propriétaire. Chaque enfant déclare son **parent direct** (`childOf`) ; à sa création, l'extension lit ce parent avec son filtre d'**écriture**, **dans la transaction en cours**, et recopie son `coachId` — un parent illisible ou en lecture seule fait refuser toute la création. La ligne désigne son parent par sa clé en clair (`exerciseId`), jamais par un `connect`. Injecter l'id de l'acteur (`scopeData`) reste la règle des modèles sans parent, de la facture hors planification et de tout ce que crée l'athlète.
8. **Une référence se compte hors scope avant toute purge** (#605). Compter par le client tenant, c'est compter chez l'acteur seul : l'objet S3 qu'une séance d'un autre Coach cite encore serait purgé, l'exercice qu'elle utilise supprimé. La garde de purge (`ObjectPurgeService`, depuis #75) et la suppression d'un exercice comptent **tous les Coachs**, par le client de base ou par un `include` ancré sur l'exercice lu — sur des ids déjà prouvés lisibles, et seuls un décompte et des ids de Coach en sortent. Depuis #609, la séance d'un autre Coach ne bloque plus la suppression : elle en garde une copie figée, et c'est ce décompte qui la trouve. Le balayage des objets orphelins (#72) compte de même, sur **toutes** les colonnes de clé (`referencedObjectKeys`, liste vérifiée contre le schéma) — c'est le seul appelant qui n'agit pour aucun acteur.
9. **Les métriques personnalisées se lisent chez le propriétaire de l'exercice** (#605), pas chez l'acteur : `CustomMetric` est le catalogue d'UN Coach. Lire celui de l'acteur sur l'exercice d'un autre rendrait des grilles qui citent des métriques introuvables. Le catalogue d'un autre se lit par le client de base (`CustomMetricService.catalogOf`), avec l'id d'un propriétaire tiré d'une lecture scopée : qui lit l'exercice de C lit le catalogue de C. La **grille** d'un exercice dans un bloc se résout chez le propriétaire de l'exercice **et** chez celui de la séance (`gridCatalogOf`) : la grille est écrite par qui compose la séance, l'exercice suggère les métriques de son propriétaire. Une séance planifiée, elle, ne lit aucun catalogue : elle lit les définitions copiées à la diffusion (`customMetrics`). Un exercice qui **change de propriétaire** — copie figée, variante (#609) — change donc de catalogue : `ExerciseCopyService` adopte les métriques citées chez le nouveau propriétaire (`adoptMetrics`) et réécrit les citations de ses métriques suggérées, et une ligne de séance repointée vers la copie réécrit aussi sa `grid` (`remapCustomMetrics`). Depuis #723, l'exercice ne porte plus de `blocks` ni la ligne de `baseline`, et plus aucune ligne planifiée ne se compose sans exercice source.
10. **Un rattachement de message exige que TOUS les participants aient accès à la cible** (#611). Une séance ou un débrief rattaché à une conversation devient lisible de chacun de ses participants : un athlète participant doit être celui de la cible, un Coach la lire sous son filtre (`coachesWhoRead`, piège n°11). Un débrief exige en plus **son athlète parmi les participants** : citer un débrief, c'est lui répondre, et un échange entre Coachs compterait sinon « Répondu » (piège n°12).
11. **Ce qu'un AUTRE Coach lit se juge sous son filtre, tiré du registre** (#607, #610). Quand l'athlète écrit, la lecture scopée qui trouve la séance ou le débrief est la SIENNE : il lit tous ses cycles, pas seulement ceux qu'un Coach donné lit. `coachesWhoRead` (`tenancy/coach-reads.ts`) relit alors la cible par le client de base, sous `TENANT_SCOPES[model].coach.where(coachId, "read")` — le filtre que l'extension appliquerait à ce Coach, jamais réécrit à la main. Deux appelants : le rattachement d'un message, jugé sous le filtre de chaque Coach participant (`MessageService.coachReads`), et les destinataires d'un débrief, chacun des Coachs qui le lisent (`FeedbackAudienceService`). Sur un id déjà prouvé lisible de l'athlète, et seuls des ids de Coach en sortent.
12. **« Répondu » se lit dans les fils des autres Coachs** (#610). La réponse de M à un débrief est dans le fil de M, que le scope ferme à C. `CoachFeedbackService` lit donc les messages rattachés par le client de base — sur les seuls débriefs de la liste scopée de C, et sans rien en tirer que la date et l'auteur : le contenu reste dans son fil.
13. **Une tâche sans acteur se donne un acteur, ou ne dépend d'aucun tenant** (#47, #107). Le tick récurrent (`POST /internal/reminders/tick`) n'a ni session ni acteur, là où l'extension refuse tout modèle sans scope. Pour ce qui est **à quelqu'un** — générer, pousser, purger les rappels d'un coach —, il ouvre un contexte par coach (`runAsCoach`) et tout passe par le client tenant : une erreur de requête ne franchit pas la frontière d'un coach. Seules exceptions, les **purges par date** : notifications lues (#76), invitations sans suite et sessions expirées (#944) — un `deleteMany` par le client de base, chez tous les comptes, sur un prédicat de date qui ne dépend d'aucun tenant (`readAt`, `expiresAt` antérieur au seuil). En ouvrir un contexte par compte n'ajouterait rien ; ce qu'elles ne peuvent pas faire, c'est lire ou écrire autre chose qu'une suppression par date. Les **comptes jamais confirmés** (#944) passent, eux, par le chemin d'effacement de compte (`AccountErasureService`), qui a déjà sa transaction hors tenant.
14. **La ligne `user` de l'acteur s'écrit par le client de base, sur l'id de la session seul** (#7, #118). `User` n'est pas une entité scopée : le registre n'a pas de filtre qui dise « ce compte », et l'extension la refuserait. Capacités (`CapabilityService`) et pastille (`AvatarService`) visent donc `currentActor().userId`, jamais un id reçu du client — c'est cette règle, et elle seule, qui empêche d'écrire la ligne d'un autre. Une évolution qui écrirait le compte d'un AUTRE (le logo d'une entreprise posé par son admin) n'entre pas dans cette exception : elle prouve d'abord le droit sur la cible, comme une FK (piège n°3).

> Pas de RLS Postgres en MVP : tous les accès passent par Prisma, donc l'extension suffit et reste portable.

---

## 7. Data layer & logique métier

- **Types métier** : source unique `@cmv/shared`. Tout ce qui transite par l'API HTTP y est défini.
- **Logique pure** : formules/conversions métier = fonctions pures dans `@cmv/shared` (testables, partagées front/back). Aucun magic number dans le JSX — nommer les constantes.
- **Nullable, pas de fallback silencieux** : une fonction sur données potentiellement manquantes retourne `null`, jamais `0`/défaut. Le rendu gère le `null` (`{value == null ? "—" : ...}`). Préférer `null` à `undefined` pour les états métier optionnels (cohérence JSON API).
- **Pas de duplication** : si une feature recompose une formule déjà dans `@cmv/shared`, c'est un bug.
- **Concurrence optimiste** (#440, étendue par #604) : une écriture qui REMPLACE un élément cite la version lue (`expectedUpdatedAt`, requis ; `null` = « aucun élément vu » pour la seule fiche athlète, un upsert). L'API écrit sous condition dans la même requête (`writeAtVersion` / `deleteAtVersion` : `updateMany` ou `deleteMany` filtré par `updatedAt`), jamais lecture puis écriture. Rien d'écrit → l'API relit par le client tenant (#604) : élément absent ou d'un autre Coach → 404, encore là → 409 de `type` `urn:cimavia:problem:stale-write` (`ProblemType.STALE_WRITE`). Le client cite la version sur laquelle la saisie a **commencé**, pas celle du cache, et la fait avancer à chaque écriture réussie du même brouillon. Sur `isStaleWriteError`, un formulaire garde la saisie et propose « Recharger » (`CmvStaleBanner` sur le web) ; un geste sans saisie (glisser, coller, diffuser) relit l'écran et le dit par un toast.
  - **Ce que chaque geste verrouille** : le contenu d'une séance verrouille la séance ; un geste sur la grille verrouille la SEMAINE affichée, que `touchWeeks` fait avancer, avant toute séance, quand l'une de ses séances change ; l'en-tête, la diffusion et la suppression verrouillent le cycle. Les créations ne citent rien. Le débrief de l'athlète ne fait pas avancer la version (« Tranché en #604 », `dette/comptes-et-tenancy.md`).
  - **Un formulaire relit sa réponse dans la transaction** de l'écriture : elle porte notre version, jamais celle d'un autre Coach écrite juste après. Un geste sur la grille rend le cycle entier, et sa version va avec ce qu'il montre.

### Médias
- Photos/vidéos/audio → **object storage** (S3-compatible) via `@aws-sdk/client-s3` + **URLs signées**. Jamais le binaire en BDD. Compression côté client. Limites : vidéo **180 s / 720p / 1 Go**, **10 vidéos + 20 photos (100 Mo) + 20 notes vocales (5 min / 100 Mo)** par débrief (comptes relevés en [#156](https://github.com/Cimavia/cimavia/issues/156) : c'est le nombre, non la taille, qui gênait un athlète débriefant dix voies). Les valeurs vivent dans `@cmv/shared` (`MAX_FEEDBACK_*`) et sont **interpolées** dans les messages de refus — jamais réécrites en dur, sous peine de mentir au premier ajustement.
- Backend abstrait par `infra/storage/StorageService` : endpoint/credentials par variables `S3_*` → **SILO** (fork maintenu de MinIO) en dev local et sur le NAS (docker-compose), **Scaleway** en prod, **Cellar** (Clever Cloud) en v1.0, sans changer le code. Path-style (`S3_FORCE_PATH_STYLE`) pour SILO, virtual-hosted pour Scaleway.
- **Flux d'upload** : le client demande une **URL PUT signée** à l'API (jamais le binaire via l'API), l'envoie directement au bucket **privé**, puis confirme le rattachement. Lecture via **URL GET signée** courte régénérée à chaque requête.

---

## 8. Conventions de nommage & imports

- Sous-dossiers techniques **au singulier** : `component/`, `hook/`, `screen/`, `type/`, `util/`.
- Composants React : `PascalCase.tsx`. Design system : préfixe `Cmv`.
- Helpers : `kebab-case.util.ts`. Configs/constantes : `kebab-case.<role>.ts`. Types du package : `<name>.type.ts`.
- Fichiers plats d'une feature (`api.ts`, `constant.ts`, `index.ts`) : pas de suffixe (le dossier porte le contexte).
- Imports : alias absolu `@/...` hors dossier courant ; relatif uniquement intra-module. Ordre alphabétique imposé par **Biome** (vendor → `@cmv/*` → `@/...` → relatif).

---

## 9. Routing & navigation (mobile)

- Redirection conditionnelle : **toujours** `<Redirect href="..." />` déclaratif, jamais `router.replace` dans un `useEffect` (double-fire en strict mode, flash). `router.replace` reste valide dans des **handlers** (post-mutation).
- Animations Stack : garder les défauts Expo Router ; configurer par écran si besoin (modal, fade). Ne pas mettre `animation: "none"` globalement.
- `import "../global.css";` **une seule fois**, dans `app/_layout.tsx`.

---

## 10. i18n

- **Aucune string en dur** dans l'UI dès P0 : tout passe par **i18next** (+ `expo-localization` mobile). Français = langue par défaut ; `en.json` ajouté en P7. Formats date/montant localisés. Vérifié dans le JSX par le plugin `noHardcodedText` depuis #623 — qui en a trouvé une, un `aria-label` de `CmvPanel` : le texte enfant, une expression entre accolades qui en **rend** (chaîne, gabarit, branche de ternaire, droite d'un `&&`, opérande de `+` — pas les arguments de `t()`, ni la condition d'un ternaire) et les attributs lus ou entendus (`placeholder`, `title`, `alt`, `label`, `aria-label`, `accessibilityLabel/Hint`…). **Est du texte ce qui contient une lettre**, hors entité HTML : glyphes, ponctuation et nombres restent libres. Hors JSX (`Alert.alert`, un nom de canal Android), rien ne le vérifie.
- **Le produit TUTOIE son lecteur** — les deux plateformes, les deux rôles, e-mails et libellés de push compris ([#124](https://github.com/Cimavia/cimavia/issues/124)). Ni par plateforme (la parité [#20](https://github.com/Cimavia/cimavia/issues/20) la casserait au premier écran partagé), ni par rôle (des clés dédoublées pour un gain nul). L'**impératif de politesse** vouvoie autant que le pronom : « Saisissez votre e-mail » est aussi fautif que « votre ». Le contrôle **[F]** de `check:i18n` le refuse — aux deux catalogues `fr.json` **et** aux chaînes littérales d'`apps/api/src`, que `apiErrorMessage` affiche telles quelles.
- **Un refus de l'API (4xx) se nomme** (`refusal("clé")`, `apps/api/src/problem/`) et se rend dans la langue de la requête, `Accept-Language` ; le client envoie toujours celle qu'il affiche. Un message de schéma partagé passe par `schemaMessage("clé")`. Vérifié par `useNamedRefusal` et `useSchemaMessage` ([#936](https://github.com/Cimavia/cimavia/issues/936)).
- **Les demandes de permission iOS aussi**, bien qu'i18next ne les affiche jamais : gravées dans l'`Info.plist` au build, elles vivent au catalogue mobile sous `permission.ios` et entrent dans `expo.locales` par `app.config.ts` (`buildIosPermissionLocales`). Leur langue de repli est `CFBundleDevelopmentRegion`, alignée sur le `fallbackLng` d'i18next ([#254](https://github.com/Cimavia/cimavia/issues/254)). Changer l'une sans l'autre, ou l'une sans nouveau binaire, fait parler l'app et ses permissions deux langues différentes.

---

## 11. Qualité & CI

- **Biome** (lint + format) ; pas d'ESLint/Prettier. **Vitest** pour les tests. Hooks **Husky + lint-staged + commitlint** : Conventional Commits, **sujet en minuscule**.
- CI GitHub Actions (`ci.yml`, quatre jobs **requis** pour merger) : `Lint + Typecheck + Test` (l'agrégateur de quatre jobs parallèles depuis #683 : `Lint + Typecheck` — `biome ci`, `check:lint-rules`, `check:dette`, `check:migrations`, `turbo typecheck`, `check:i18n`, `check:tokens` —, puis `Tests web`, `Tests mobile` et `Tests hors web et mobile`, chaque suite Vitest sur son runner) · `E2E (isolation multi-tenant)` (les e2e d'isolation contre un Postgres et un SILO jetables) · `Builds de production` (les trois apps, filtrées par ce que la PR touche — #414) · `SonarCloud Analysis` (les 3 couches, `sonar-project.properties`). Ces libellés sont les noms de **jobs** : les rulesets les exigent sous ce nom exact, en renommer un décroche la porte. Un cinquième, `E2E web (parcours Coach)`, n'est **pas requis** : Playwright joue les parcours du Coach dans Chromium, contre une API et un web qu'il démarre lui-même, sur sa propre base (« Tranché en #627 »). Un sixième, `E2E mobile (parcours Athlete)`, ne l'est pas non plus : Maestro joue ceux de l'Athlete sur un émulateur, dans la build release d'une variante `e2e`, contre une API de test portée par Playwright (« Tranché en #638 »). **Sentry** sur les 3 couches.
- **Mutation testing** (Stryker, `mutation.yml`, **aucun check requis**) : la couverture dit qu'une ligne a tourné, pas qu'un test l'a vérifiée. Deux cibles, toutes deux chaque lundi et à la demande : `@cmv/shared`, aussi à chaque merge qui le touche et sur chaque PR qui le touche, en mode incrémental sur le cache du `main` courant, sous un seuil en **cliquet** ; la tenancy de l'API (`src/tenancy/`, `require-capability.decorator.ts`), jugée par les **e2e** et non par un mock, à **100 %** — sur une PR, seulement quand sa configuration change. Sous son seuil, un job échoue, sans bloquer le merge. Un mutant qu'aucun test ne peut tuer se déclare à sa ligne, `// Stryker disable next-line <mutateur>: <raison>`. Un refus Zod se vérifie à son champ et à son propre message (`expectRefusal`), sans en recopier le texte. Détail : « Tranché en #626 », « Tranché en #635 » et « Tranché en #647 ».
- **Couverture** : mesurée sur les **quatre** paquets — `@cmv/shared` (unitaires), `apps/api` (les e2e, instrumentés en v8 : ils lancent Nest dans le process du worker), `apps/web` et `apps/mobile` (Vitest + jsdom + Testing Library). Le mobile reste sur **Vitest** et non `jest-expo` : ce que le préréglage Expo apporte est le rendu d'un arbre natif, que les tests de logique ne traversent pas. Le périmètre est **tout le code** de chaque paquet, écrans compris — y soustraire les composants les mettrait hors de vue durablement, ce qui est la façon dont la dette Q-1 est née. Corollaire à ne pas mal lire : une décision produit (un ordre, une dérivation, un choix de cycle) se met dans une **fonction pure** non parce que le JSX échapperait à la mesure — il ne lui échappe pas —, mais parce qu'un test de rendu ne peut l'attaquer qu'à travers ce qui s'affiche. La ligne est couverte des deux côtés ; seule la fonction pure permet d'affirmer ce qu'elle DÉCIDE. Toute exclusion de couverture est **symétrique** : la même ligne dans le `coverage.exclude` de Vitest et dans `sonar.coverage.exclusions`, un fichier absent de tout lcov valant 0 % et non « non mesuré ».
- **Règles maison** (`scripts/lint-rules/*.grit`, déclarées dans `biome.json#plugins`) : `noRawSql` (règle dure 1), `noHardcodedColor` + `style/noHexColors` pour le CSS (3), `noStateColorAsText` (3 : une famille d'état n'écrit du texte que dans sa nuance `-on`, icônes natives comprises, #218), `useRouteShell` et `noLogicInLayout` (4), `noHardcodedText` (6), `usePressableRole` (un `Pressable` du mobile déclare son rôle d'accessibilité, sauf retiré de l'arbre par `accessible={false}`, #896), `useNamedRefusal` et `useSchemaMessage` (un refus de l'API et un message de schéma se nomment, #936) — et deux règles d'architecture, `noFeatureImportInShared` (`shared/` n'importe aucune feature, §3) et `noReactNavigationImport` (le mobile n'importe rien de `@react-navigation/*` : expo-router en embarque sa propre copie, dont les contextes sont les seuls que lisent ses navigateurs, #945). Le **périmètre** de chacune est dans ses `includes` (tokens et `theme/`, tests, layouts, `shared/`) ; une **exception** se déclare dans le code, `// biome-ignore lint/plugin/<règle>: <raison>` — Biome refuse la suppression sans raison et signale celle qui ne supprime plus rien, `grep -rn "lint/plugin/<règle>"` en donne la liste. Une règle GritQL qui ne trouve plus rien ne fait rien échouer : `pnpm check:lint-rules` (étape du job *Lint + Typecheck + Test*) la passe sur `scripts/lint-rules/fixtures/`, où chaque ligne à signaler porte `✗ <règle>` — nommée, pour qu'une règle muette ne se cache pas derrière une autre qui signale la même ligne.
- Écrans/données mockés : commentaire `// MOCKED — <desc>. À connecter en P<X>.` (`grep -r MOCKED` doit tous les lister).
