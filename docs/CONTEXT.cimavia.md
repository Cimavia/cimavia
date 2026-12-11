# CONTEXT — cimavia (global)

Glossaire métier partagé sur tout le monorepo (api + mobile + web). **Utiliser ces termes tels quels** (noms d'entités en anglais, tels qu'ils apparaissent dans le code) ; ne pas inventer de synonymes.

Pour l'état par phase et les décisions historiques, voir les éventuels `CONTEXT_phase_*.md`.

---

## Intention du projet

cimavia outille la relation **coach ↔ athlète**, quel que soit le sport. Boucle principale :

1. Le **coach** compose des **exercices** et des **séances** réutilisables.
2. Il les assemble en une **planification** (cycle de plusieurs semaines) qu'il **diffuse** à un **athlète**.
3. L'athlète **consulte** ses séances (y compris hors-ligne en salle) et les **débriefe** (texte libre + photos/vidéos).
4. Coach et athlète **échangent** en messagerie asynchrone ; le coach **facture** ses prestations.

Tout le reste (auth, capacités, notifications) sert cette boucle. Des Coachs peuvent s'associer dans une **entreprise**, suivre ensemble un même athlète et s'ouvrir leurs exercices, séances et planifications (épic #593).

> Un *(cible — #N)* marque ce que le code ne tient pas encore : la PR de #N le rend vrai et retire le marqueur (« Tranché en #593 » ; dette MC-1, close en #611 avec le dernier marqueur de l'épic).

---

## Acteurs & relation

### User
Identité authentifiée (gérée par Better Auth). Porte deux **capacités cumulables** — `isCoach` et `isAthlete` — dont **au moins une** est requise. Les deux utilisent **web et mobile** (on coache surtout depuis le web pour la création, on s'entraîne surtout depuis le mobile au quotidien).

`role` (`COACH` | `ATHLETE` | `ADMIN`) survit sur le modèle, mais **ne fonde plus aucun droit** : c'est le **persona d'affichage**, l'univers dans lequel un compte à double capacité atterrit. Toute autorisation se décide sur les capacités.

### Coach
Un `User` qui porte `isCoach`. Suit N athlètes, possède sa bibliothèque d'exercices/séances, ses planifications, ses factures, et participe à ses conversations. Appartient à **0..N entreprises** (#601), dont il peut lire ou modifier ce que les autres Coachs lui ouvrent (#605).

### Athlete
Un `User` qui porte `isAthlete`, suivi par **0..N Coachs**, en direct ou via une entreprise (#602). Consulte ses planifications, débriefe ses séances, échange avec ses Coachs.

### Organization (entreprise)
Une structure qui réunit des Coachs. Interface : « Entreprise » ; code : `Organization`. Elle s'ouvre par un **compte Entreprise**, dédié et **exclusif** : un `User` qui porte la capacité `company`, jamais cumulée avec `isCoach` ou `isAthlete` — il ne coache ni ne s'entraîne. Il ajoute ses Coachs (#601) et invite des athlètes (#602), et ne voit **aucun contenu** en v1. Un Coach rejoint une entreprise en acceptant son **invitation** — la même table que celle d'un athlète, au rôle `COACH` et avec l'entreprise pour émetteur ; l'appartenance est une ligne `OrganizationCoach` par couple (#601). La table est distincte du compte qui l'ouvre, pour accueillir plus tard des administrateurs nommés. Son espace vit sur le **web** seulement ; le mobile y renvoie.

### Auto-coaching
Un `User` qui porte **les deux** capacités peut s'écrire ses propres cycles : `coachId = athleteId`, **sans** ligne `CoachAthlete` — l'auto-relation est d'ailleurs interdite en base (`coach_athlete_not_self`). Il apparaît dans sa propre liste d'athlètes sous une entrée **synthétique** (`isSelf`), ce qui lui permet de se désigner comme destinataire.

Ce qui ne s'applique pas à un cycle solo : la **facturation** (on ne se facture pas soi-même — 409 à la saisie, gating levé à la diffusion) et les **notifications** (on ne s'annonce pas ce qu'on vient de faire). La messagerie reste fermée : un fil suppose deux personnes. La state machine `DRAFT → PUBLISHED`, elle, ne change pas — un cycle solo se vit comme les autres.

### Espace (coach / athlète)
Ce que la navigation montre à un instant donné. Un compte à double capacité en voit **un seul à la fois**, et bascule ; l'espace inactif porte une **pastille** quand quelque chose l'y attend. Sur le web, l'espace se déduit de l'URL (le chemin, ou `?as=` sur les deux routes servies aux deux capacités) ; sur mobile, d'un sélecteur en tête des écrans partagés.

### CoachAthlete (relation)
Le lien coach→athlète, **un par couple**, établi par **invitation** — toujours adressée à une adresse e-mail, et acceptée depuis le compte qui la porte (#390 : plus de code à transmettre). Statut `PENDING` → `ACTIVE` → `ENDED`. C'est la frontière de tenant : presque toute donnée est scopée par cette relation.

**Suivi terminé** (#909) : le lien **rompu**, par le Coach (« mettre fin au suivi ») ou par l'athlète (« quitter son Coach »). Il passe à `ENDED` avec sa date de fin (`endedAt`), sans rien effacer : tout ce que le couple a produit — cycles, séances, débriefs, fiche, fil direct — **se relit et ne s'écrit plus**, par personne, un autre Coach à qui le cycle était ouvert en Écriture compris. Une écriture refusée répond 409 `FOLLOW_ENDED`, pas 403 : ce n'est pas un droit qui manque, c'est le suivi qui est fini. Une **invitation nominative** du même Coach, émise après la rupture, rouvre le lien et tout ce qu'il fermait ; celle d'une entreprise, non. Les cycles portent une copie de la date de fin (`Plan.followEndedAt`), que lit le scope.

**Via une entreprise** (#602) : un athlète qui accepte l'invitation de l'entreprise F devient son athlète (ligne `OrganizationAthlete`) et reçoit un lien **par Coach de F**, marqué « via F » (`CoachAthlete.organizationId`) ; un Coach qui rejoint F reçoit un lien avec chaque athlète de F. Un lien **direct** déjà là est gardé tel quel, sans provenance ; le lien d'un compte vers lui-même est sauté ; une boucle refuse toute l'arrivée. Il n'y a pas de table « relations » : elles se déduisent du lien et de l'appartenance à une entreprise.

### AthleteSheet (fiche athlète)
Champ **texte libre** décrivant l'athlète, **éditable par le coach uniquement**. Pas de structure imposée en MVP.

---

## Entraînement

### Exercise
Brique de la bibliothèque du coach : `title`, `description` (nullable), `instructions` (consigne structurée, nullable), `suggestedMetrics` (les métriques qu'il **suggère**, sans valeur — elles préremplissent les colonnes quand on le pose dans un bloc) et des **tags** libres. L'exercice ne porte **aucun dosage** depuis #723 : la grille du bloc qui l'emploie le fait — l'enum `ExerciseCategory` a été retirée en #163, trois cases fermées ne décrivant pas un catalogue réel. Peut porter des **documents** joints. Appartient à un coach (`coachId`), qui peut l'ouvrir par un **droit d'accès** (#605). Réutilisable dans plusieurs `Session` — y compris celles d'un autre Coach à qui il est ouvert, qui le **référencent en direct** et en gardent une **copie figée** si leur lecture disparaît ou si l'exercice est supprimé (#609) : un exercice à leur nom, complet, qui dit d'après qui (`frozenFromCoachId`, `frozenAt`).

### Document
Pièce jointe d'un `Exercise`. Deux types (`DocumentType`) :
- **`FILE`** — fichier en **object storage** (bucket privé) : PDF / PNG / JPEG / WEBP, **20 Mo max**. Jamais le binaire en BDD ; upload direct client → storage par **URL PUT signée**, lecture par **URL GET signée** courte.
- **`LINK`** — URL externe (ex. vidéo). Aucun fichier stocké.

### Session (séance) — modèle vs instance
- **Modèle** (`Session`) : séance réutilisable = liste **ordonnée** de **blocs** (`SessionBlock`), chacun portant ses exercices (`SessionExercise` : clé, `note` nullable et **grille** de valeurs — cf. « Bloc » ci-dessous) + `notes` (consignes globales, nullable). Vit dans la bibliothèque du coach. La composition se met à jour en **replace-all** (`PUT`) : l'ordre du tableau **définit** les positions.
- **Instance** (`ScheduledSession`) : **copie éditable** d'un modèle, posée dans une planification (P3). La modifier ne touche **pas** la bibliothèque. C'est le seam qui permet d'ajuster une séance pour un athlète sans casser les modèles.

> ⚠️ **Nommage** : Better Auth possède déjà une table de sessions d'authentification. Son modèle Prisma a été renommé **`AuthSession`** (table `session` conservée via `@@map`, remap par `session.modelName`) pour laisser le nom **`Session`** à l'entité métier séance (table `sessions`). Ne pas confondre les deux dans le code.

### Plan (planification)
Cycle d'entraînement créé par le coach pour un athlète. **Nombre de semaines libre**. `startDate` est **toujours un lundi** (contrainte du schéma partagé) et c'est une **date civile** (`YYYY-MM-DD`, sans heure ni fuseau). Statut `DRAFT` → `PUBLISHED` : la diffusion est **irréversible** en MVP (le cycle s'ajuste en place, cf. CDC §5.7) et refusée si le cycle n'a aucune semaine. Elle **notifie l'athlète** par push (`NotificationService` → `expo-server-sdk`, P4). Ajuster un cycle déjà diffusé le notifie aussi : il a peut-être la version d'avant en cache hors-ligne.

### PlanWeek (semaine)
Une semaine d'un `Plan`. Porte un **type** (`TRAINING` | `DELOAD`), un `weekNumber` 1-based et une note libre. Contient un **nombre libre** de séances planifiées.

⚠️ **Aucune date n'est stockée sur la semaine** : ses bornes se calculent (`planWeekRange` = `plan.startDate + 7×(weekNumber−1)` → dimanche). Une seule source, donc aucune dérive possible. Corollaire : déplacer le `startDate` d'un plan, ou supprimer une semaine du milieu, **décale les séances** des semaines concernées (l'API s'en charge) — sinon une séance sortirait de la plage de sa semaine.

### Copier une semaine (#4)
Le coach reproduit ce qu'il a **composé** dans une autre semaine — du même cycle ou d'un autre, donc éventuellement pour **un autre athlète**. Emporté : type et note de semaine, séances, consignes, exercices, documents copiés. **Laissé** : tout ce qui appartient à l'athlète ou à l'exécution — `ScheduledSessionStatus` (la copie naît `PLANNED`), `SessionFeedback` et ses médias, les messages rattachés.

Trois règles à connaître :
- **Les dates ne sont pas recopiées, elles sont RECALCULÉES** depuis le lundi de la semaine cible (`planWeekCopyShiftDays`, `@cmv/shared`). Le décalage se prend entre les deux **lundis** et non entre les `weekNumber` — `(M−N)×7` ne vaut qu'intra-cycle, alors que la copie traverse aussi deux cycles aux `startDate` différents. Toujours un multiple de 7 : une séance du mardi reste le mardi, et l'unicité `(planWeekId, scheduledDate, position)` tient après translation.
- **La cible est REMPLACÉE, jamais fusionnée** : deux semaines portant chacune une séance le mardi en position 0 collisionnent sur cette même unicité, et renuméroter réordonnerait la journée du coach sans règle pour arbitrer. La copie ne **crée** par ailleurs jamais la semaine cible (les `weekNumber` sont contigus).
- **La cible doit être un brouillon** : coller dans un cycle `PUBLISHED` est refusé (409), parce que chaque séance écrite notifierait l'athlète séparément : depuis #98 le push d'une rafale est groupé, mais le centre garde une ligne par séance. Copier **depuis** un cycle diffusé, en revanche, est autorisé — lire ne mute rien.

### ScheduledSession
Instance de séance dans une `PlanWeek` (voir « Session — instance »). Porte une `scheduledDate` (dans la plage de sa semaine — invariant vérifié à l'écriture) et une `position` = rang **dans la journée** (plusieurs séances le même jour). Statut `PLANNED` | `DONE` | `SKIPPED` — en P3 tout est créé `PLANNED` ; `DONE` arrive avec le débrief (P4). Naît **d'une séance-type** (#723), dont elle copie titre, notes et blocs ; son `PUT` ne touche plus que titre, notes et date, la composition et les valeurs passant par leurs gestes (#720, #721). **Pas d'historique des modifications** en MVP.

### Structure
La **forme** d'un bloc, rangée dans la bibliothèque du Coach (`Structure`) ou prête à l'emploi (`StructurePreset` : Séries, EMOM, AMRAP, Tabata, circuit…) : ses réglages (`StructureSettings` — tours, repos, bip, effort/repos, limite), un nom, des tags, une consigne pour l'athlète et une note **privée**. Elle ne cite aucun exercice. Un bloc la **copie** à l'ajout (`copiedSettings`) : la modifier ensuite ne touche pas les séances qui l'emploient, et un bloc dont les réglages s'écartent de la copie se lit « Personnalisé ».

### Bloc
L'unité d'une séance (#714) : une structure copiée, un libellé facultatif, une consigne, et ses **exercices** — chacun avec une **clé** stable (`a1`, `a2`…, lue `1.1`, `1.2`) et une **grille** (`BlockGrid` : des colonnes de métriques, une ligne par série). Rien de ce qui se déduit n'est stocké : numéro du bloc, codes des exercices, disposition de la grille, chrono. La séance-type (`SessionBlock`) et la séance planifiée (`ScheduledSessionBlock`) en ont chacune les leurs ; le bloc planifié porte en plus sa **référence** (`baseline`, reçue à la diffusion) et le **suivi** de l'athlète (`tracking`, `null` = NON SUIVI).

### Dosage à deux niveaux (#714)

    SÉANCE-TYPE               la grille de chaque bloc, valable pour tous
    SÉANCE PLANIFIÉE          ajustée pour UN athlète, une semaine

L'exercice de bibliothèque ne porte plus de valeur : il **suggère** des métriques, la grille du bloc
dit combien (#723 a retiré l'ancien troisième niveau, son `blocks`, ses marqueurs `adjustments` et
le geste « Recharger depuis la bibliothèque »).

La séance planifiée **copie** les blocs de sa séance-type à la diffusion et garde cette copie comme
**référence** (`baseline`). Ce qui s'y écarte se **compte** contre elle (`plannedChanges`), jamais
d'après un marqueur posé à l'écriture. **Verrouillé** au niveau planifié (`PlannedLock`) : nombre
de blocs, nom, réponses des réglages, ordre relatif et colonnes des exercices reçus. **Libre** :
les valeurs (tours, repos, cellules) et la composition (ajouter, retirer, remplacer un exercice —
`origin`, `replacesKey`). Le verrou est vérifié **côté serveur**, contre la référence **stockée** ;
les valeurs se règlent dans **Dosage**, semaine par semaine (#721).

**Ni détection de changement, ni empreinte de version** : une séance composée est indépendante de
sa bibliothèque.

### ScheduledSessionExercise — la copie, pas la référence
**Décision structurante (P3).** L'instance est un **instantané autonome** : `title`, `description`, `instructions`, `note`, les **tags** et les métriques maison que cite sa grille (`customMetrics`) sont **copiés** — le dosage vient de la **grille du bloc**, pas de la bibliothèque, et ses documents sont **dupliqués en lignes** (`ScheduledSessionExerciseDocument`) partageant la **même clé objet S3** (aucun binaire dupliqué).

Les liens `sourceExerciseId` / `sourceSessionId` sont **nullables (`onDelete: SetNull`)** et ne servent qu'à la traçabilité : **l'affichage n'en dépend jamais**. Conséquences voulues :
- le coach peut supprimer un exercice de sa bibliothèque **sans jamais bloquer** (pas de `Restrict`, pas de 409 à vie) ni dégrader une planif déjà diffusée ;
- l'athlète voit les documents alors qu'il n'a **aucun scope** sur la bibliothèque du coach — c'est la copie qui le lui permet ;
- la contrepartie : un objet S3 n'est purgé que s'il n'est plus référencé par une copie (`ObjectPurgeService`, qui relit les citations avant chaque retrait).

La bibliothèque, elle, garde son `Restrict`/409 : un modèle de séance doit rester cohérent.

### AccessGrant (droit d'accès)
Ce qu'un propriétaire ouvre de **son** élément — exercice, séance ou planification — à une **entreprise** ou à un **Coach** de ses entreprises. Exercices et séances s'ouvrent aux entreprises (#605), planifications aussi — aux seuls Coachs de leur athlète (#607). Tous trois s'ouvrent aussi à un Coach seul, dont la ligne l'emporte sur celles de ses entreprises (#608). Niveau `READ` (Lecture) ou `WRITE` (Écriture), et `NONE` pour une ligne de Coach qui ferme ce que son entreprise ouvre, ou pour l'entreprise qu'un propriétaire a fermée exprès sur un cycle (#607).

- **Un droit accordé à F vaut pour ses Coachs**, pas pour le compte Entreprise. La ligne d'un Coach l'emporte sur celle de son entreprise, `NONE` compris ; un Coach de plusieurs entreprises hérite du droit le plus large.
- **Écrire n'est pas posséder** : `WRITE` modifie le contenu, enfants et publication compris. **Supprimer** l'élément, **gérer ses accès** et **réaffecter** une planification à un autre athlète restent au propriétaire.
- **Les enfants suivent leur racine** : semaines, séances planifiées, débriefs et facture suivent la planification ; documents et tags suivent l'exercice. Une facture sans planification reste privée.
- **Une planification ne s'ouvre qu'aux Coachs de son athlète** ; sans athlète, elle s'ouvre comme un exercice. Celle d'un athlète d'entreprise naît ouverte **en écriture à l'entreprise**.
- **Plus d'écrasement silencieux** : une écriture sur une version périmée d'un exercice, d'une séance ou d'un cycle est refusée en 409 (#604). Sa facturation n'y passe pas : elle se ressaisit d'un geste. Ouvrir un élément ne notifie personne.

---

## Suivi & échanges

### SessionFeedback (débrief)
Retour de l'athlète sur une `ScheduledSession` : **un champ texte libre** (« retour sur la séance ») + médias. **Un seul débrief par séance** (`scheduledSessionId` unique). **Pas d'indicateur ni de score** en MVP ; le débrief par exercice est différé (post-MVP).

Écrit par l'**athlète**, lu par le **coach** : les deux tables portent donc `coachId` ET `athleteId` en direct. ⚠️ Comme pour la planification, le scope tenant ne dit rien du **statut** : une séance n'est débriefable que si son cycle est `PUBLISHED` — garde portée par `AthletePlanService.getPublishedSessionOrThrow`, seul point d'entrée (P3).

Trois règles à connaître :
- **Le texte est nullable** : un débrief peut n'être que des photos, et l'athlète le complète **en plusieurs fois** (texte puis médias, ou l'inverse). D'où un `PUT` idempotent, et aucune contrainte « texte OU média » — elle interdirait le débrief média-seul, qui commence forcément par un débrief vide. Un débrief vide est un état légitime : « séance faite, rien à signaler ».
- **Débriefer passe la séance en `DONE`**, sous quelque forme que ce soit (texte, ou premier média rattaché). Transition **sans retour** : un débrief complété ne redevient pas `PLANNED`.
- **« Lu » est propre à chaque Coach** (`SessionFeedbackRead`, une ligne par Coach lecteur) : il alimente sa tuile « Débriefs à relire ». Le débrief d'une planification partagée est notifié à **chaque Coach qui le lit** — le propriétaire et les Coachs de l'athlète que leur droit y laisse entrer —, chacun dans son fil direct avec l'athlète, et la lecture de l'un ne vaut pas pour l'autre (#610). Quand l'athlète complète son débrief, il redevient « à relire » chez tous — sinon un ajout tardif resterait invisible pour un coach qui l'a déjà ouvert. Le dépôt notifie (centre, push, e-mail) ; un complément ne fait qu'un push, et la suite d'un lot de médias se tait (#537).

### Media
Photo / vidéo / **note vocale** rattachée à un `SessionFeedback`. L'**audio** (débrief vocal, CDC §4) a rejoint `MediaType` en P5, avec l'enregistreur/lecteur construits pour la messagerie (promus en `shared/component/` côté mobile) — même flux d'upload que photo/vidéo. Stocké en object storage (URL GET signée), compressé côté client. Limites : vidéo **180 s / 720p / 1 Go**, **10 vidéos + 20 photos (100 Mo) + 20 notes vocales** (m4a, ≤ 5 min / 100 Mo) par débrief. Ces valeurs ont été relevées depuis les plafonds MVP d'origine (60 s, 50 Mo / 10 Mo / 3 notes) : les tailles en P4, la durée avec l'envoi découpé, les comptes en #156 ; elles vivent dans `@cmv/shared` et sont **interpolées** dans les messages de refus.

Contrairement à un `Document` de la bibliothèque, un média de débrief n'est **jamais copié ni partagé** : sa clé objet n'appartient qu'à lui, donc sa suppression purge l'objet **directement**, sans garde de comptage.

Ce qui est réellement appliqué, et où :
- **mime, taille, durée** → dans le schéma Zod partagé (`@cmv/shared`) : rejet en 400 par le pipe, et le client réutilise les mêmes bornes avant capture ;
- **la taille** est en plus **signée dans l'URL PUT** (`ContentLength`) : le storage rejette tout envoi d'un autre poids — sans quoi le plafond ne serait qu'une politesse ;
- **le quota 3/5** dépend de l'état en base : il ne peut pas vivre dans le schéma. `maxFeedbackMediaCount()` en reste la source unique, partagée par le service (409) et le client (bouton éteint) ;
- **le 720p** est appliqué par le **mobile**, qui réencode la vidéo avant l'envoi (`videoCompression`, #80) ; ni le web ni le serveur ne l'appliquent ou ne le vérifient (dette P4-1), et la **durée est déclarative** (le serveur ne décode pas le fichier — dette P4-2).

### Conversation / Message
Échange entre **participants**, à deux (`DIRECT`) ou à plusieurs (`GROUP`, jusqu'à 20 autres participants — #611). Une conversation est **unique par ensemble de participants**, à deux comme à plusieurs (`participantKey`) — et par capacité : un compte à double capacité peut avoir deux fils avec la même personne, un par espace. `Message` = texte / audio / image / vidéo, rattachable à une séance ou un débrief **si tous les participants y ont accès** — et un débrief, seulement si son athlète participe. Asynchrone (polling TanStack Query + push) ; WebSocket temps réel **différé**.

- **Qui écrit à qui** : un athlète à ses Coachs ; un Coach à ses athlètes et aux Coachs de ses entreprises. Le compte Entreprise n'est dans aucune conversation.
- **Participants fixés à la création**, sans nom de groupe : le titre liste les autres participants. D'où l'unicité par ensemble : deux conversations aux mêmes participants porteraient le même titre.

### ConversationParticipant (participant)
Un `User` dans une conversation, **au titre d'une capacité**, avec sa propre marque de lecture (`lastReadAt`) — elle remplace le `Message.readAt` unique (#611). Tout message créé jusqu'à elle est lu, quel que soit son auteur. C'est la troisième forme de scope : on lit une conversation et ses messages si l'on en est participant.

### Invoice (facture)
Émise par le coach pour un athlète (période, montant, échéance, note). Statut `PENDING` / `PAID` (**marquage manuel** en MVP). Paiement réel **externe** (virement) ; PSP intégré (Stripe) en v1.0.

⚠️ **« En retard » n'est PAS un statut** : c'est `InvoiceState.OVERDUE`, *dérivé* par `resolveInvoiceState` d'une facture `PENDING` dont la `dueDate` est dépassée — même dispositif que « rappel dû ». Conséquence pour tout compteur ou filtre : **« en attente » ≠ `status === PENDING`**, puisque ce statut couvre aussi les factures en retard. Le vocabulaire produit distingue les deux (`countPendingInvoices` / `countOverdueInvoices`, qui partitionnent l'impayé) ; le statut brut, non.

`Invoice.dueDate` est une **date civile** (`YYYY-MM-DD`), contrairement à `Reminder.dueAt` qui est un instant : elle se compare avec `todayIsoDate()` — le jour **dans le fuseau de l'appareil**, pas en UTC — et s'affiche via `formatIsoDate` (jamais `formatIsoDateTime`). Côté serveur, « aujourd'hui » et « en retard » se comptent **à Paris** (`productToday`, « Tranché en #321 »). Un instant affiché comme un jour (`paidAt`, `joinedAt`) passe par `formatInstantDate`, jamais par ses dix premiers caractères.

### Reminder (rappel)
Aide-mémoire que le coach se pose à lui-même : « proposer le renouvellement avant la dernière semaine », « relancer cette facture ». **Outil privé du coach** — c'est la seule entité métier qu'un athlète ne voit jamais, sous aucune forme (scopée `coachId` **seul**, sans `athleteId`).

Porte une cible **polymorphe** (`entityType` ∈ `PLAN` | `INVOICE`, + `entityId`), un `dueAt`, une `note` et un statut `PENDING` → `DONE` | `DISMISSED`.

Cinq règles à connaître :
- **`dueAt` est un INSTANT**, pas une date civile (contrairement à `Plan.startDate` et `Invoice.dueDate`) : un rappel se déclenche à une heure, et s'affiche dans le fuseau de son lecteur (`formatIsoDateTime`).
- **La `note` est obligatoire** : c'est le contenu entier du rappel et le libellé de sa ligne. C'est du **texte du coach** (comme `Plan.title`), pas un libellé système — le stocker ne contredit pas la règle « le libellé d'une notification n'est jamais stocké ».
- **« Dû » est calculé à la LECTURE** (`dueAt <= now` sur un rappel `PENDING`, cf. `isReminderDue`), comme le « en retard » d'une facture. Il n'y a **pas de scheduler**, donc un rappel qui devient dû n'émet **aucun push** — il apparaît dans le centre de notifications au prochain chargement.
- **`readAt` (« vu dans le centre ») est distinct du statut (« traité »)** : jeter un œil à un rappel dû ne le traite pas. Sans cette distinction, le badge ne se viderait jamais, ou un coup d'œil vaudrait « fait ».
- **`DISMISSED` est la suppression douce** : il n'y a pas de `DELETE` sur un rappel, et les trois transitions sont **réversibles** (simple toggle, comme le statut de facture).

`ReminderEntityType` est **volontairement plus étroit** que `NotificationEntityType` : ici on décrit ce que le produit permet de *rappeler*, là ce vers quoi une notification peut *pointer*. Le pont est la table `REMINDER_TARGET_ENTITY_TYPE` (`@cmv/shared`).

Comme pour `Notification`, `entityId` **n'a pas de clé étrangère**. Différence qui compte : un cycle `DRAFT` se supprime vraiment, donc les rappels qui le visaient (et ceux de sa facture) sont **purgés dans la transaction de suppression**. Ses notifications, elles, n'ont rien à purger : un brouillon n'en a jamais émis, la première part à la diffusion (dette N-4).

### Notification
Trace **persistée** d'un événement adressé à un `User` : cycle diffusé, séance **modifiée / ajoutée / retirée**, débrief reçu, message reçu, facture émise. Écrite par `NotificationService` **aux mêmes déclencheurs que le push, en plus de lui et jamais à sa place** — le push est éphémère (téléphone éteint, permission refusée, ou compte qui n'a jamais ouvert le mobile : c'est le cas du coach sur web), la `Notification` est ce qui reste à consulter.

Les trois façons d'ajuster un cycle **déjà diffusé** (CDC §5.7) ont chacune leur type, plutôt qu'un « cycle modifié » unique : annoncer « séance modifiée » sur une **suppression** enverrait l'athlète chercher une séance qui n'existe plus. Sur un cycle `DRAFT`, aucun de ces trois événements ne notifie — le cycle n'existe pas encore pour l'athlète.

Porte `type` (`NotificationType`), la cible (`entityType` + `entityId`), `readAt` nullable (`null` = non lue → alimente le badge) et `createdAt`.

⚠️ **Le centre a une SECONDE source, non persistée** : les **rappels dus** du coach (`REMINDER_DUE`). Ce type est le seul de `NotificationType` **absent de l'enum Prisma** — l'entrée est calculée à chaque lecture depuis la table `reminder`, faute de scheduler pour la persister au bon moment. Trois conséquences : son `id` porte le préfixe `reminder:` (ce qui garde **une** route de marquage pour les deux sources), son `createdAt` vaut le `dueAt` du rappel (il « arrive » quand il commence à compter), et la lecture est **branchée sur la capacité coach** — `Reminder` n'ayant aucun scope athlète, l'interroger pour un athlète lèverait au lieu de rendre une liste vide.

Trois règles à connaître :
- **Le libellé n'est PAS stocké.** Une ligne écrite aujourd'hui serait figée en français le jour où `en.json` arrive : on persiste les **paramètres** d'interpolation (`actorName`, `subjectLabel`, nullables) et le rendu se fait à l'affichage, via `NOTIFICATION_LABEL_KEY` (`@cmv/shared`) + i18next. Ces paramètres sont des **instantanés** : renommer un cycle ne réécrit pas les notifications déjà émises.
- **`entityId` n'a pas de clé étrangère** : la cible est polymorphe (`entityType` décide du modèle visé). Contrepartie assumée — une cible supprimée laisse une entrée qui ne mène nulle part.
- **Le centre ne suit PAS le rythme du push** (#537) : le push part à chaque message et à chaque envoi de l'athlète sur un débrief ; une entrée (et l'e-mail qui la double) ne part qu'à l'**ouverture d'une série** — une rafale de messages ne produit qu'**une** entrée (passage « tout lu » → « non lu », cf. N-3), et seule la **création** d'un débrief en laisse une. Les avis de débrief ne comptent pas dans la série.

---

## Multi-tenant (frontière de données)

- **Invariant** : 1 `Athlete` = **0..N `Coach`**, un lien par couple, en direct ou via une entreprise. 1 `Coach` = N `Athlete`, et 0..N entreprises. Le compte Entreprise n'a accès à **aucun** contenu d'entraînement.
- **Trois formes de scope**, toujours au sein de la capacité exercée — jamais un `OR` entre les deux : **colonne directe**, **élément partageable** — propriétaire, ou droit d'accès qui vise l'acteur ou l'une de ses entreprises (#605) —, **participation** à une conversation (#611).
- Presque toute entité par couple (`Plan`, `SessionFeedback`, `Invoice`, `AthleteSheet`…) est **scopée à la relation `CoachAthlete`**.
- La **bibliothèque** (`Exercise`, `ExerciseDocument`, `Session`, `SessionExercise`) appartient à **un coach** (`coachId`), qui peut l'ouvrir aux Coachs de ses entreprises (#605) : l'athlète n'y a aucun accès direct — il ne voit que ce que la planification lui expose (P3), via des copies.
- La **planification** (`Plan`, `PlanWeek`, `ScheduledSession`…) est le premier objet lu par les **deux capacités** : chaque table porte donc `coachId` ET `athleteId` en direct. L'extension n'ouvre pourtant la clé `athlete` que sur les tables que l'athlète lit **à plat** — `Plan`, `ScheduledSession`, `ScheduledSessionExercise` (#626) ; ses semaines et les rattachements de ses exercices lui arrivent **imbriqués**, et une lecture à plat de ces tables sous sa capacité échoue (fail closed, comme `Reminder`). La **fiche** (`AthleteSheet`) n'est qu'au coach.
- ⚠️ **Le scope tenant ne dit RIEN du statut.** Un athlète scopé par `athleteId` verrait les `DRAFT` de son coach : le filtre `PUBLISHED` est imposé par un service dédié (`AthletePlanService`), seul point d'entrée de la lecture athlète. Couvert par e2e.
- ⚠️ **`CoachAthleteStatus.PENDING` n'est jamais écrit** : la colonne est `@default(ACTIVE)`, `InvitationService` pose `ACTIVE` à l'acceptation, et les services filtrent sur `ACTIVE`. Le palier existe dans le modèle (« réservé si besoin »), pas dans les faits — ne pas construire d'UI qui suppose deux états tant qu'un flux n'en produit pas deux.
- ⚠️ **`Invitation` a deux émetteurs** (#601) : scopée `coachId` sous la capacité coach, `organizationId` sous la capacité company — une ligne n'en porte qu'un (CHECK `invitation_single_issuer`). Son **destinataire** la lit par le client de base, filtré par l'adresse de la session ET le rôle proposé : un athlète ne voit jamais une invitation de Coach, ni l'inverse.
- ⚠️ **`Reminder` est scopé `coachId` SEUL** — la seule entité métier que l'athlète n'atteint d'aucune façon, ni à plat ni imbriquée (outil privé du coach, sans colonne athlète). L'absence de clé `athlete` dans `TENANT_SCOPES` n'est pas un oubli, mais elle se manifeste par une **erreur** (fail closed), pas un 403 : deux gardes doivent donc la précéder — le `@RequireCapability("coach")` du contrôleur, et le branchement du centre de notifications sur la capacité POSSÉDÉE (`runAsCapability` y qualifie la seule lecture concernée).
- ⚠️ **`PushToken` est scopé `userId` pour les deux capacités**, et **`Notification` par `recipientId`** : l'un adresse une *installation* de l'app, l'autre une personne — ni l'un ni l'autre n'appartient à la relation coach↔athlète. L'**écriture et la lecture d'envoi** visent le DESTINATAIRE, donc un autre tenant : elles passent par le client Prisma de base (`NotificationService`), comme `UserDirectoryService`. La **consultation**, elle, est scopée normalement (`NotificationFeedService`) — chacun ne lit que ce qui lui est adressé.
- L'isolation est **garantie à la couche données** (tenancy guard + Prisma Client Extension), pas seulement par la logique applicative. Un acteur n'accède jamais aux données d'un autre tenant. Voir `architecture-choice.md` §Multi-tenant (dont les **pièges du scope automatique** : `include` imbriqués non scopés, FK non contraintes par le tenant).

---

## Capacités & accès (résumé)

Une ligne par donnée, une colonne par **capacité** — et non par personne : un compte qui porte les
deux lit chaque colonne, mais toujours **une à la fois**, selon l'espace où il se trouve.

| Donnée | isCoach | isAthlete | Entreprise |
|---|---|---|---|
| Bibliothèque exercices/séances | CRUD (les siens) ; lecture ou écriture de ce qu'on lui ouvre (#605) | — | — |
| Planification | CRUD (ses athlètes) ; lecture ou écriture de ce qu'on lui ouvre (#607) | lecture (les siennes, de chaque Coach) | — |
| Débrief de séance | lecture + marquage « lu » (le sien, par Coach — #610) | écriture (le sien) | — |
| Fiche athlète | CRUD (une par couple) | — | — |
| Messagerie | avec ses athlètes et les Coachs de ses entreprises (#611) | avec ses Coachs | — *(dans aucune conversation)* |
| Facture | émission + statut ; suit le droit de sa planification (#607) | lecture | — |
| Rappel | CRUD (les siens) | — *(aucun accès : 403)* | — |
| Entreprise : Coachs, athlètes, invitations | — | — | gestion (la sienne), athlètes compris (#602) |
| Notifications | lecture + marquage lu (les siennes) | lecture + marquage lu (les siennes) | lecture + marquage lu (les siennes) |

Le compte Entreprise porte la capacité `company`, **exclusive** : sa colonne ne se cumule avec aucune autre.
Supprimer un élément ouvert, gérer ses accès ou réaffecter une planification restent au **propriétaire**.

Le centre de notifications, lui, n'a **pas** de capacité exercée : il montre ce qui est adressé au
compte, tous espaces confondus. Son compteur est en revanche **ventilé** (`{ count, coach, athlete }`),
ce qui permet à l'espace inactif de signaler ce qui l'attend.

---

## Langue

Termes **produit** en français (UI). Termes **code** (entités, champs, capacités) en anglais, tels que listés ici. Anglais produit prévu — toute string UI passe par i18next dès le départ.
