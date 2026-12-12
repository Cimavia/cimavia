# Dette technique — Séances et exercices

Un domaine du [journal de dette](../dette-technique.md) : la règle de capture, les statuts et la
liste des domaines vivent dans l'index.

---

## P2 — Exercices & Séances

| # | Dette | Statut | Suivi |
|---|---|---|---|
| P2-2 | **Pas de pagination** sur `GET /exercises` et `GET /sessions` : tout est renvoyé. | 🟢 | [#79](https://github.com/Cimavia/cimavia/issues/79) |
| P2-4 | **`crypto.randomUUID()` pour la clé objet**, alors que les `id` de tables sont des `cuid`. | 🟢 | — *(incohérence assumée, déclencheur : aucun)* |

*Résolues, à l'[archive](archive.md) : P2-1, P2-3, P2-5.*

> **Tranché en [#75](https://github.com/Cimavia/cimavia/issues/75)** (la ligne d'abord, l'objet
> par la file de retrait) : l'issue laissait le choix entre garder l'ordre « objet puis ligne » en
> journalisant l'incohérence, et l'inverser en s'appuyant sur le balayage de #72. Ni l'un ni
> l'autre : le balayage est **manuel** (« Tranché en #267 »), et un journal ne répare rien.
>
> - **La ligne part d'abord, toujours.** L'arbitrage de P2 tient — une ligne sans objet casse
>   l'affichage, un objet sans ligne ne coûte que du stockage —, mais dans l'ordre « objet puis
>   ligne », une base qui refusait la seconde étape produisait justement la ligne sans objet.
> - **L'objet passe par `ObjectPurgeService`, comme le justificatif de #73** : la citation relue
>   dans un instantané (une séance planifiée, une variante ou une copie figée partagent la clé),
>   le retrait, et le stockage en panne, la clé en file `PendingObjectDeletion`, que le tick vide
>   sans opérateur. La base en panne à son tour, l'erreur se journalise et le balayage ramasse.
> - **Un geste fait ne rend jamais de 500.** La suppression d'un exercice retirait déjà sa ligne
>   d'abord, mais un objet en échec y rendait un 500 sur un exercice bel et bien supprimé, et
>   arrêtait le retrait des documents suivants.
> - **Les quatre gestes qui retirent un document passent par là** : retrait d'un document,
>   suppression d'un exercice, consigne réécrite (#330), retrait d'un média de débrief par
>   l'athlète — qui citait P2-5 pour le même ordre. `DocumentCleanupService` disparaît : il ne
>   faisait plus que ce que la file fait mieux.
> - **Par lots de 10** (`deleteManyOrDefer`, `OBJECT_DELETE_CONCURRENCY`) : un décompte par lot,
>   relu juste avant ses retraits comme la file le fait avant chacun des siens (#73), puis les
>   retraits du lot en parallèle — la règle de #330, étendue à la suppression d'un exercice, qui
>   comptait document par document. Sans borne, un exercice de 80 pièces jointes occupait les 50
>   sockets du client S3 face à un stockage muet (BO-4), et les autres utilisateurs attendaient.
> - **Un lot en échec arrête le geste** : le reste rejoint la file sans tentative. Chaque lot
>   suivant attendrait sinon le délai TCP à son tour (BO-4), et la réponse passerait les 100 s de
>   Cloudflare Tunnel pour un exercice bel et bien supprimé.
> - **Un double retrait répond 404, pas 500** : la ligne part par `deleteMany`, et seule la requête
>   qui l'a retirée purge l'objet — l'autre répond comme si elle ne l'avait pas trouvée.
> - **Une ligne de journal par geste**, situé par l'appelant (`exerciseId`, `documentId`,
>   `mediaId`) et jamais par la clé, qui porte le nom du fichier. La lecture des citations en
>   échec a son propre message : aucun retrait n'a été tenté.
> - **Contreparties** : la course « une diffusion copie le document dans les millisecondes qui
>   suivent son retrait » reste ouverte, comme en #330. Un document rattaché pendant la
>   suppression de son exercice part dans la cascade sans que sa clé ait été lue — le rattachement
>   ne fait pas avancer la version de l'exercice : son objet attend le balayage. Et un stockage muet
>   fait attendre la réponse jusqu'au délai TCP avant la mise en file (BO-4) ; la lecture des
>   citations parcourt des colonnes sans index (BO-3). Enfin, des citations illisibles mettent en
>   file TOUTES les clés, celles qu'une copie partage comprises : elles y restent tant que la copie
>   vit, relues à chaque tick (BO-3 encore). Accepté — la base est alors en panne, l'écriture en
>   file échoue presque toujours avec elle ; la file relit avant de retirer, donc sans risque ; et
>   le jour où la dernière copie part, c'est elle qui ramasse l'objet, que rien d'autre ne
>   retirerait sans le balayage.

---

## Post-MVP — Refonte du modèle d'exercice ([#157](https://github.com/Cimavia/cimavia/issues/157))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| EX-2 | **`customMetricId` n'est pas une clé étrangère** : les grilles des blocs et les métriques suggérées d'un exercice vivent en JSON, la référence y est un simple identifiant. Supprimer une métrique maison laisse une colonne orpheline dans les grilles de séance-type qui l'employaient, et une métrique suggérée orpheline dans les exercices ([#718](https://github.com/Cimavia/cimavia/issues/718)). L'une et l'autre se lisent « — ». Une séance planifiée n'est pas touchée : elle lit les définitions qu'elle a copiées (`customMetrics`). Depuis [#723](https://github.com/Cimavia/cimavia/issues/723), l'exercice ne porte plus de grille : la dette ne vit plus que dans les blocs et les suggestions. *Nommée **R-2** avant [#624](https://github.com/Cimavia/cimavia/issues/624).* | 🟢 | — *(le constructeur d'exercice signale une métrique suggérée orpheline au coach ; le nettoyage en masse attend un besoin réel)* |

*Résolues, à l'[archive](archive.md) : EX-1.*

> **Tranché en [#954](https://github.com/Cimavia/cimavia/issues/954)** (retrait de `description`, phase *contract* d'EX-1) :
> - **Le champ et la colonne partent dans la même version.** Plus aucun client ne lit ni n'écrit
>   `description` : le mobile depuis la v1.0.0, le web depuis la v1.16.0 (il la renvoyait encore en
>   enregistrant une séance planifiée). Et preview ne revient jamais à une version plus ancienne
>   (*Tranché en #266*), qui chercherait la colonne.
> - **Pas de garde dans la migration**, au contraire de #723 : une description sans consigne est
>   aussi la trace d'un Coach qui a effacé la sienne, et un `RAISE` aurait empêché l'API de démarrer
>   pour un geste voulu. Compté à la main sur preview le 2026-12-12, avant le retrait : aucune ligne.

> **Tranché — les blocs en JSON, pas en tables.** Quatre tables (bloc / métrique / ligne / valeur)
> donnaient l'intégrité référentielle sur `customMetricId` et des cellules interrogeables en SQL.
> Aucune des deux ne sert : rien ne filtre sur une valeur de cellule, et la valeur est polymorphe
> (nombre · durée · texte · échelle), donc finit en colonne typée ou en JSON de toute façon. Ce qui
> départage, c'est le **snapshot de diffusion** (P3) : en JSON c'est la copie d'un champ, en
> relationnel c'est quatre SELECT/INSERT imbriqués avec remapping des identifiants de colonnes
> dans chaque ligne — soit exactement l'endroit où une planif diffusée se dégrade en silence. Le
> contrat est tenu par `exerciseBlocksSchema` à l'entrée. Coût accepté : **EX-2**.
>
> *Amendé en [#723](https://github.com/Cimavia/cimavia/issues/723).* Le choix tient, mais il a
> changé d'objet. Les blocs sont devenus des **tables** depuis #716 (`SessionBlock`,
> `ScheduledSessionBlock`) : un bloc a une identité, une structure source, un suivi, et la séance
> planifiée les compte un par un. Ce qui reste en JSON, c'est la **grille** de chaque exercice
> dans son bloc (`grid`, tenue par `blockGridSchema` et `gridValueIssues`), les **réglages** de
> structure, la **référence** d'un bloc planifié (`baseline`) et les **métriques suggérées** d'un
> exercice. Les raisons sont les mêmes : aucune cellule n'est interrogée, et la valeur reste
> polymorphe. `Exercise.blocks` et `exerciseBlocksSchema` sont partis avec l'ancien modèle.
>
> **Tranché en #323** (ce qui tient une cellule à l'entrée) : deux routes reçoivent une grille du
> client, la séance-type et Dosage. `blockGridSchema` borne la forme, `gridValueIssues` croise
> chaque cellule avec le type de sa colonne. Une colonne maison orpheline (EX-2) sort du croisement,
> faute de type connu : seule la longueur de son texte se vérifie, à l'entrée et pas à la relecture
> (*Tranché en #297*). Une durée s'arrête à 24 h comme le formulaire, progression comprise. Un
> nombre reste sans plafond ni plancher : `-2,5` est une assistance, voulue.
>
> **Tranché — aucun rattrapage des descriptions.** `description → instructions` touche tous les
> exercices existants. La base en contient 7, dont 4 avec description, d'une longueur moyenne de
> **10 caractères** (« a », « z »), plus 2 prescriptions (« 1kg », « 2kg ») : ce sont des données
> de test. Chaque `description` non nulle devient **un unique bloc paragraphe**, sans parsing ni
> rapport de reprise. À reconsidérer **uniquement** si la refonte est livrée après une
> mise en production réelle.
>
> **Écarts assumés avec la maquette du constructeur** (tranchés en recette, #163) :
>
> - **Les raccourcis « Pyramide » et « Intervalles » sont retirés.** Ils ne préremplissaient qu'un
>   bandeau de Séries, et le seul geste qu'ils promettaient vraiment — les paliers en miroir —
>   vit dans le menu de colonne, accessible depuis n'importe quelle Séries. Deux entrées de moins
>   à l'écran pour zéro perte.
> - **L'image de consigne a trois largeurs** (petite · moyenne · pleine), là où la frame 13 disait
>   « pleine largeur, jamais habillée de texte ». Trois paliers et non une valeur libre : un
>   pourcentage dépendrait de l'écran où l'image a été posée, et React Native devrait l'interpréter
>   au pixel près. **#166 doit rendre les trois**, sinon les deux surfaces divergent.
> - **« Dupliquer en variante » n'existe que depuis le constructeur de SÉANCE.** L'entrée de la
>   frame 14, dans l'éditeur d'exercice, n'est pas implémentée : absente de la liste « À faire » de
>   l'issue, donc laissée de côté plutôt qu'ajoutée d'autorité. Le geste de la séance, lui, est
>   arrivé avec le constructeur de séance, et copie côté serveur depuis
>   [#315](https://github.com/Cimavia/cimavia/issues/315). *Depuis
>   [#609](https://github.com/Cimavia/cimavia/issues/609), l'éditeur d'exercice l'offre pour
>   l'exercice d'un autre Coach (voir le journal, comptes et tenancy).*
> - **`2:75` vaut `3'15` au lieu d'être refusé.** Les secondes au-delà de 59 débordent sur les
>   minutes. Le refus protégeait mieux de la faute de frappe, mais le rendu canonique montre
>   aussitôt ce qui a été compris — ce qui la rattrape sans bloquer la saisie.
> - **Les unités ne s'accordent pas** : « 1 répétitions ». Chaque libellé d'unité devrait passer en
>   clé plurielle dans les deux catalogues ; non fait, non demandé.
>
> **Trois pièges de CSS payés cash** (le même, trois fois) : sur un élément qui porte déjà `border`
> ou `bg-*`, un utilitaire Tailwind de la MÊME propriété a la même spécificité — c'est l'ordre du
> fichier CSS qui tranche, pas l'ordre où on écrit les classes. Un repère de dépôt en `border-t-2`,
> puis en `outline`, s'est fait écraser sans que rien ne le signale. La forme qui tient : le hook
> rend un ÉTAT (`isOver`), et chaque appelant choisit **un seul** fond. Même famille : `uppercase`
> posé sur une ligne d'en-tête remonte dans tout ce qu'elle contient, menu flottant compris.
>
> **Découvert en route** : `pnpm turbo lint` ne voit pas `packages/shared` — seuls `api`, `web` et
> `mobile` ont un script `lint`. Une fonction à complexité cognitive 22 (max 15, niveau `error`)
> est passée sous le radar jusqu'au `biome ci` complet. La porte réelle est
> `pnpm exec biome ci . && pnpm turbo typecheck test && pnpm check:i18n`.

> **Le replace-all d'une séance planifiée efface tout ce que le client n'émet pas.** Découvert en
> recette : le panneau du coach n'envoyait que `sourceExerciseId`, `title`, `description`, `tags`
> et `note` — chaque enregistrement d'une séance diffusée VIDAIT donc consigne, dosage, métriques
> maison et ajustements, sans le moindre signal. Le panneau date d'avant le modèle structuré et
> n'a été mis à jour ni en #162 ni en #164. Deux correctifs, l'un ne suffisant pas : le client
> renvoie l'intégralité du snapshot, et le serveur reporte par `id` ce qui ne transite JAMAIS par
> lui — le **suivi d'exécution**, qui appartient à l'athlète. Verrouillé par deux e2e vérifiés
> rouges avant correctif.
>
> **Incomplet, corrigé en #296/#311** : ce report ne sauvait que le suivi **déjà en base**. Les
> lignes étaient recréées sous un **nouvel** `id`, alors que l'athlète coche en local contre
> l'ancien : ses coches non encore débriefées retombaient sur une ligne disparue, et le débrief
> répondait 200 sans rien écrire. Les documents étaient recréés eux aussi, depuis la bibliothèque,
> et les images de la consigne ne désignaient plus rien. Voir l'encadré suivant.

> **Tranché en #296** (l'édition d'une séance planifiée garde l'identité de ses lignes) : une ligne
> citée par son `id` est **mise à jour en place**, jamais détruite puis recréée
> (`rewriteScheduledSessionExercises`). La reprise de l'`id` sur une ligne recréée a été écartée :
> ce qui est rattaché à la ligne (documents, tags, et demain tout nouvel enfant) serait resté
> détruit en cascade à chaque enregistrement du coach. Quatre conséquences : **(1)** une ligne
> reprise garde ses documents **sans copie**, la bibliothèque ne sert qu'aux exercices
> **ajoutés**, et un `sourceExerciseId` passé à `null` ne coûte plus aucun document ni objet ;
> **(2)** `baseline`, `tracking` et `sourceExerciseId` d'une ligne reprise ne se réécrivent pas
> depuis le panneau du coach ; **(3)** un `id` inconnu de la séance est une ligne **nouvelle**, et
> un `id` cité deux fois vaut **400** ; **(4)** les rangs passent par un garage, comme `writeDay`,
> car `@@unique([scheduledSessionId, position])` mord pendant l'écriture. La copie de semaine (#4)
> recrée ses lignes, et c'est voulu : ce sont des séances neuves, et ses documents viennent de
> l'instance source. Un e2e le verrouille désormais pour les images de consigne.
>
> Le débrief qui cite un exercice absent de la séance répond maintenant **400**, avant toute
> écriture, texte compris (#311). Ce refus a un coût côté clients : une coche restée en local sur
> un exercice que le coach a retiré ferait refuser tout le débrief. Les deux clients filtrent donc
> le suivi avant l'envoi (`trackingOfExercises`, `@cmv/shared`) — le web en #311, le mobile en
> [#490](https://github.com/Cimavia/cimavia/issues/490). Le filtre lit la séance **en cache**,
> qui peut ignorer un retrait tout juste fait : cinq minutes sur mobile, où elle est persistée,
> une minute sur le web. Un 400 au débrief invalide donc la séance sur les deux clients — le
> mobile en #490, le web en [#499](https://github.com/Cimavia/cimavia/issues/499) — et l'envoi
> suivant passe ; le suivi local, lui, n'est vidé qu'au succès. #296/#311 et #490 se
> **promeuvent ensemble** en preview.

> **Tranché — le repos par ligne passe par une COLONNE, pas par un champ de modèle.** Un exercice
> à deux repos — « 1 min entre les tractions, 8 min entre les séries » — demandait un repos par
> ligne, là où `restBetweenSetsSeconds` vit sur la structure, une seule valeur pour tout le bloc.
> Retenu : la colonne de catalogue `REST_BETWEEN_SETS` / `REST_BETWEEN_ROUNDS` posée dans la
> grille, que `blockSegments` lit ligne à ligne et qui l'emporte alors sur le repos d'ensemble.
> Aucune migration, aucun champ nouveau, et le coach la pose comme n'importe quelle métrique.
> L'alternative — un champ `restSeconds` par ligne — était plus explicite mais coûtait une
> migration, un constructeur retouché et un second endroit où lire un repos.

> **Tranché — une séance À VENIR se coche et se débriefe.** #170 demandait « séance à venir :
> aucune case, le suivi s'ouvre le jour venu ». Livré, puis retiré : l'athlète qui avance sa séance
> du lendemain se retrouvait à ne pouvoir ni cocher ni débriefer ce qu'il venait de faire. La date
> planifiée est une INTENTION du coach, pas une porte. La cohérence se fait dans l'autre sens :
> tout est ouvert, tout le temps.

> **Tranché — une séance débriefée reste cochable.** #170 demandait de FIGER les cases une fois la
> séance débriefée (« cases visibles mais figées »). Livré tel quel, puis retiré : la prémisse est
> fausse. Un débrief se complète et se corrige en plusieurs fois — le bouton dit « Voir / **modifier**
> mon débrief », le `PUT` est idempotent, et le crayon du récapitulatif rouvre le décompte. Figer
> les cases de la séance pendant que l'écran de débrief les rouvre ne décrivait aucun état réel :
> l'athlète qui avait débriefé ne pouvait plus corriger son décompte là où il l'avait saisi. Rien
> dans le modèle ne rend une séance définitive aujourd'hui ; le jour où quelque chose la clôturera
> (cycle archivé, facture émise), la règle se réintroduira sur CE fait-là, pas sur `status = DONE`.

> **Tranché en #543** (plus de cotation d'escalade à dupliquer) : #162 livrait la cotation française
> et la cotation V comme échelles pré-remplies, à dupliquer dans une métrique maison. Cimavia ne
> cible pas un sport (#544) : une échelle d'escalade n'a pas à servir de raccourci générique. Une
> échelle maison démarre donc **vide**, et `V_BOULDERING_SCALE` disparaît. La cotation française
> reste **dans le catalogue**, parce que les coachs actuels grimpent, mais elle quitte la famille
> Intensité pour une famille **« Spécifique »**, et son libellé nomme son sport (« Cotation
> escalade (FR) »). La clé `GRADE` ne change pas : elle est stockée dans les blocs et dans les
> snapshots des planifs diffusées, donc aucune migration. Les familles suivent l'ordre où
> `MetricFamily` les déclare, plus celui de leur première métrique dans le catalogue : sans ça,
> « Spécifique » se serait affichée au milieu, à la place qu'occupait `GRADE`.

---

## Post-MVP — Repère de champ obligatoire ([#97](https://github.com/Cimavia/cimavia/issues/97))

> **Tranché en #97** (l'astérisque parle du FORMULAIRE, pas du cycle) : un astérisque veut dire
> « obligatoire pour valider *ce formulaire-ci* », jamais « obligatoire pour diffuser ». C'est ce
> qui autorise la facturation à marquer montant et échéance — un `DRAFT` est toujours complet —
> sans contredire l'encadré *Tranché en #144*, et ce qui interdit de marquer l'athlète d'un cycle,
> qui n'entre pas dans son `canSubmit`. Sans cette phrase, la revue champ par champ n'a pas de
> critère et chaque écran retranche à son goût.

> **Tranché en #97** (on ne marque que les formulaires MIXTES) : le repère distingue l'obligatoire
> du facultatif ; là où tout est obligatoire, il n'informe personne. L'auth (connexion, inscription,
> mot de passe oublié, réinitialisation), le code coach et le **panneau de rappel** restent donc
> nus — ce dernier a même *perdu* l'astérisque qu'il portait sur son échéance. Corollaire : la prop
> n'est **pas** dérivée de `required`, qui n'exprime pas ce choix. Corollaire du corollaire, `unit`
> d'une métrique maison reste nue à côté d'un `label` marqué : c'est le contraste qui informe.

> **Tranché en #97** (ni `CmvSelect` ni `CmvTextArea` ne reçoivent la prop) : l'issue demandait les
> deux. Après inventaire, **aucun appelant** ne la réclame — les deux `CmvSelect` du produit sont
> un choix facultatif et un champ obligatoire à la diffusion seulement ; la seule zone de texte
> requise, la note d'un rappel, vit dans un panneau que la règle ci-dessus laisse nu. Ajouter la
> prop aurait créé du code mort dans le design system. Le jour où un formulaire mixte a besoin de
> l'une des deux, le patron à recopier est celui de `CmvTextField` — `aria-hidden` compris.

> **Tranché en #97** (le repère est MUET, et c'est ce qui le rend correct) : l'astérisque vit dans
> le `<label>`. Sans `aria-hidden="true"`, il entre dans le **nom accessible** du champ, qui
> s'annonce « Montant astérisque » — c'est ce que faisaient les sept champs déjà marqués. L'attribut
> `required` porte déjà l'obligation pour les lecteurs d'écran ; le repère n'est donc que visuel.
>
> **Piège de test qui en découle** : `getByLabelText` lit le `textContent` du `<label>`, astérisque
> compris, et ne trouve plus un champ marqué — même avec l'`aria-hidden`, qui ne change pas le
> texte. `getByRole("textbox", { name })` lit le nom accessible et le trouve. **Marquer un champ
> casse donc les tests qui le visaient par son label** : douze l'ont été ici. Le message
> (`Unable to find a label with the text of: …`) ne dit rien de l'astérisque, et c'est ce qui rend
> le piège coûteux la première fois.

> **Tranché en #97** (l'astérisque est terracotta, pas rouge) : `text-cmv-error` sortait à
> **4.20:1** sur `surface`, sous le seuil AA de 4.5 — l'en-tête de `tailwind-preset.js` interdit
> justement le `DEFAULT` d'une famille d'état en texte. `text-cmv-accent-on` donne **7.32:1** et
> suit les maquettes, qui dessinent ce repère en terracotta et gardent le rouge pour l'**erreur de
> validation** (bordure `error` + message `error-on`). Le mélange des deux effaçait cette frontière.
>
> **Angle mort non traité ici** : `text-cmv-error` est employé comme texte à **quarante autres
> endroits**, messages `titleRequired` des deux constructeurs compris, tous sous AA. Même famille
> que [#178](https://github.com/Cimavia/cimavia/issues/178) — là un token *inexistant*, ici un token
> du *mauvais rôle*, et aucune porte ne voit ni l'un ni l'autre. **Levé en
> [#218](https://github.com/Cimavia/cimavia/issues/218)** : tout texte d'état passe à `-on`, et le
> plugin `noStateColorAsText` refuse désormais le `DEFAULT` en texte (« Tranché en #218 »,
> `interface-et-i18n.md`).

> **Tranché en #97** (le mobile sort du périmètre, faute de quoi le porter) : son `CmvTextField`
> n'a ni `required` ni repère, son `<Text>` de label n'est **pas associé** au `TextInput` — RN n'a
> pas de `htmlFor` — et surtout **React Native n'expose aucun état accessible `required`**
> (`accessibilityState` = disabled/selected/checked/busy/expanded). Un astérisque y serait purement
> décoratif, sans la contrepartie sémantique qui rend le geste correct sur le web. C'est le terrain
> de [#199](https://github.com/Cimavia/cimavia/issues/199), qui traite déjà l'accessibilité des
> composants partagés du mobile.
>
> **Tranché en [#217](https://github.com/Cimavia/cimavia/issues/217)** (le mobile n'a toujours pas
> de repère, et c'est la règle qui le dit) : #199 a relié l'étiquette au champ (`nativeID` +
> `aria-labelledby` sur Android, `accessibilityLabel` sur iOS) — le préalable est levé. Mais la
> règle des formulaires MIXTES ne laisse rien à marquer : sur les treize `CmvTextField` du mobile,
> chacun est soit un champ seul (recherche, débrief, fiche athlète, invitation, mot de passe de
> réauthentification ou de suppression), soit un formulaire où tout est requis (inscription,
> connexion, mot de passe oublié). Ni `requiredMark` ni légende : ils arriveront avec le premier
> formulaire mobile qui mélange obligatoire et facultatif, en recopiant le patron du web, sans
> oublier que RN n'a pas d'état `required` — l'obligation devra alors passer dans le libellé
> accessible.

> **Tranché en #97** (une légende par SURFACE, pas par composant) : `common.requiredLegend` remplace
> les deux clés dupliquées `invoice.billing.requiredLegend` et `plan.header.requiredLegend`. Trois
> écrans montraient jusqu'ici un astérisque que rien n'expliquait. La légende suit son champ quand
> celui-ci est conditionnel : sur la séance planifiée, choisir un modèle retire le titre **et** la
> légende, qui n'expliquerait plus aucun astérisque. Le formulaire de métrique maison a sa propre
> légende sans faire doublon avec celle du constructeur d'exercice : il vit dans un `CmvPanel`, donc
> sur une autre surface.

---

## Post-MVP — Recherche d'exercices sans accent ([#141](https://github.com/Cimavia/cimavia/issues/141))

> **Tranché en #141** (la normalisation vit en TYPESCRIPT, pas dans Postgres) : l'issue proposait
> l'extension `unaccent`. Refusée — elle poserait une **seconde** définition de « sans accent »
> (table de translittération par locale) à côté de celle de `comparableText` (@cmv/shared), et les
> deux divergeraient au premier caractère qu'elles ne traitent pas pareil. Or le défaut que l'issue
> nomme est exactement celui-là : deux champs de recherche voisins qui ne se comportent pas pareil.
> Le corriger en dupliquant la règle un étage plus bas l'aurait reconduit. La colonne `titleSearch`
> est donc remplie par la MÊME fonction que les recherches client alignées en #123.
>
> Le backfill, lui, est du SQL — il ne peut pas être autre chose. Il reproduit la fonction terme à
> terme avec `normalize(…, NFD)`, **natif depuis PG 13**, donc toujours sans extension ; il ne
> s'exécute qu'une fois et le commentaire de la migration le dit, pour que personne ne le prenne
> pour la règle.

> **Tranché en #141** (AUCUN index, et ce n'est pas un oubli) : l'issue demandait un index
> d'expression en `text_pattern_ops`. Il n'aurait jamais servi — le filtre est un `contains`, donc
> un `LIKE '%x%'`, qu'aucun btree ne peut satisfaire ; `text_pattern_ops` ne sert que les préfixes.
> Le seul index utile serait un GIN `pg_trgm`, soit une extension pour des dizaines de lignes par
> coach, déjà réduites par l'index `coachId`. Consigné ici parce qu'un index absent ne se justifie
> pas tout seul, et sera reproposé sinon.

> **Tranché en #141** (colonne normalisée plutôt que `$queryRaw`) : la seconde voie de l'issue
> aurait **contourné l'extension de tenancy** (§6 de `architecture-choice.md`), imposant un
> `coachId` explicite et un e2e d'isolation pour prouver ce que le client scopé fait déjà seul. Le
> piège réel de la voie retenue n'est pas là : c'est `ExerciseService.update`, qui n'écrit `title`
> que sous `!== undefined`. `titleSearch` passe sous la **même** garde — sans quoi un renommage
> laisserait la ligne introuvable par l'ancien mot comme par le nouveau, sans rien d'anormal à
> l'écran. Le test de `exerciseListWhere` tient la symétrie de la LECTURE ; un e2e tient l'autre
> moitié — il renomme, puis vérifie que l'ancien mot ne ramène plus rien et que le nouveau ramène
> la ligne.
>
> Cet e2e n'était pas prévu : la Quality Gate l'a réclamé (couverture du code neuf à **76,9 %**,
> 10 lignes et conditions sur 13). Ce qu'elle désignait n'était pas une dette du changement mais un
> angle mort d'avant lui — **`PATCH /exercises/:id` portant un titre n'était exercé par AUCUN e2e**
> depuis P2. La ligne n'est devenue visible que parce que le correctif l'a déplacée dans un bloc.
> C'est le cas d'école de ce que la gate sur le code neuf est censée attraper : elle ne mesure pas
> la qualité du diff, elle éclaire ce que le diff touche.

> **Tranché en #141** (`titleSearch` est NON-NULL) : la rendre nullable créerait un troisième état,
> « pas encore rempli », que le filtre écarterait sans le dire — une ligne invisible sans erreur.
> C'est la règle dure n°5 lue dans le bon sens : `null` doit vouloir dire quelque chose. Ici il ne
> voudrait rien dire, donc il n'existe pas. Le `DEFAULT ''` de la migration ne sert qu'à poser la
> colonne sur les lignes déjà là et **ne lui survit pas**.

> **Tranché en [#358](https://github.com/Cimavia/cimavia/issues/358)** (les ligatures, et elles
> seules) : NFD ne décompose pas « œ » ni « æ », que le correcteur d'iOS insère tout seul ;
> `comparableText` les replie à la main en « oe » / « ae ». Les autres lettres que NFD laisse
> entières (« ß », « ø », « ł ») restent hors règle : les traiter demanderait une table de
> translittération, soit la seconde définition de « sans accent » refusée plus haut. Le produit est
> en français, ces deux ligatures sont les siennes.
>
> **Changer la règle impose de reprendre `titleSearch`**, et c'est le piège de la colonne
> normalisée : la forme comparable est figée à l'écriture. Sans la migration de données, un
> « Nœud de huit » déjà en base serait resté `nœud de huit`, quand le terme cherché devenait
> `noeud` — introuvable, même tapé à l'identique. La reprise remplace les ligatures DANS
> `titleSearch` plutôt que de le recalculer depuis `title` : seule cette partie de la règle a
> changé, et refaire toute la fonction en SQL l'exposerait à la casse de la locale de la base.
> « Œ » et « Æ » sont repris aussi : la reprise de #141 passait par `lower()`, qui dépend de la
> locale de chaque base, et celle du NAS n'est pas vérifiable d'ici. Toute évolution future de
> `comparableText` appelle la même reprise.

> **Fermé par #79** (le filtrage client n'est pas une option, malgré les voisins) : `LibraryPicker`
> et `ExercisePicker` filtrent en mémoire, et il aurait été tentant d'aligner la liste dessus.
> [#79](https://github.com/Cimavia/cimavia/issues/79) paginera `GET /exercises` — filtrer une page
> deviendrait faux. Écrit ici pour que la voie ne soit pas rouverte.

> **Tranché en [#654](https://github.com/Cimavia/cimavia/issues/654)** (plusieurs tags à la fois) :
> - **OU, pas ET** : « force et gainage » cochés montrent ce qui porte l'UN des deux. Le besoin
>   remonté en recette de #606 était de réunir deux familles d'exercices, pas d'en chercher
>   l'intersection. La règle est écrite une fois, `matchesTagFilter` (`@cmv/shared`), que les
>   séances appliquent côté client ; le serveur la tient pour les exercices en `some … in`. Le
>   texte de l'état vide ne change pas : « Rien ne correspond à ces filtres » vaut pour les deux.
> - **Un `?tag=` invalide est refusé (400)**, plus ignoré : un tag trop long rendait toute la
>   bibliothèque sous un filtre que le client croyait actif. Une valeur VIDE, elle, reste « pas de
>   filtre » (`exerciseTagFilterSchema`). Au-delà de `EXERCISE_TAG_FILTER_MAX` (50) tags, la
>   requête est refusée aussi : chacun finit dans un `IN` SQL, et ce n'est plus un geste de Coach.
> - **Un tag choisi garde sa pastille** même s'il sort des tags connus après une relecture
>   (`tagFilterOptions`, dans `LibraryFilterBar`) : sans elle, il ne se décocherait plus. Seul
>   l'onglet Séances le tenait jusque-là ; la règle vaut désormais pour les trois listes.
> - **Écart à la maquette #597**, à choix unique (« Tous les tags ») : consigné dans
>   `docs/maquettes/README.md`.

> **Ce qui a manqué au journal** : cette dette a vécu depuis P2 sans jamais y être écrite — ni
> ligne, ni mention dans l'en-tête des dettes sans issue. Elle n'a été vue que parce que #123 a
> aligné les recherches client à côté d'elle. La règle de capture n'a pas joué ; c'est le seul
> constat à en tirer, il n'y a rien à rattraper d'autre.

---

## Post-MVP — Saisie décimale dans la grille de dosage ([#298](https://github.com/Cimavia/cimavia/issues/298) · [#299](https://github.com/Cimavia/cimavia/issues/299) · [#332](https://github.com/Cimavia/cimavia/issues/332))

> **Tranché en [#298](https://github.com/Cimavia/cimavia/issues/298)** (un nombre s'écrit dans la
> langue du lecteur, PARTOUT) : l'issue ne visait que la saisie, mais une cellule qui affiche
> « 12,5 » au coach pendant que l'aperçu et le mobile écrivent « 12.5 » à l'athlète ferait douter
> de ce qui a été enregistré. `formatMetricValue` et `metricCellText` prennent donc la `locale` en
> dernier paramètre, comme les autres formateurs du paquet. La saisie (`parseDecimal`) accepte la
> virgule ET le point, donc aucun séparateur de milliers : « 1.500 » vaut 1,5, et l'affichage
> n'en met pas non plus (« 1500 »), pour qu'une valeur relue se ressaisisse telle quelle.
>
> **Tranché en [#89](https://github.com/Cimavia/cimavia/issues/89)** : l'anglais rend « 1,500 »
> ambigu, puisque sa virgule groupe les milliers. Dans une langue où elle le fait (lu sur
> `Intl.NumberFormat`, pas sur une table), `parseDecimal(input, locale)` REFUSE un entier de un à
> trois chiffres suivi d'une virgule et de trois chiffres : la cellule signale l'erreur au lieu
> d'enregistrer 1,5 pour 1 500 m. Deviner l'un ou l'autre se tromperait une fois sur deux ;
> « 1500 » et « 1.5 » restent sans ambiguïté. Le français garde la virgule décimale partout.

> **Tranché en [#299](https://github.com/Cimavia/cimavia/issues/299)** (Entrée transmet la valeur
> validée, pas de mise à jour fonctionnelle) : l'issue proposait aussi de faire dériver l'ajout de
> ligne de l'état courant. Côté exercice, la chaîne `BlockGrid` → `StructureSection` →
> `draft.setBlocks` passe des tableaux COMPLETS à chaque étage : il aurait fallu la réécrire en
> entier. Retenu : `onCommitLine(value)` reçoit la valeur validée, et la grille écrit la cellule ET
> la nouvelle ligne en une seule fois (`withCellValue` puis `withDuplicatedLastRow`). Deux règles
> vont avec :
>
> - **Une saisie refusée ne crée pas de ligne** : l'erreur reste dans la cellule, sous les yeux du
>   coach, au lieu de glisser sous la ligne suivante.
> - **Retaper la valeur déjà enregistrée n'écrit rien** : côté séance, l'écriture aurait posé un
>   marqueur d'ajustement sur une cellule qui n'a pas bougé. La règle « le marqueur vient de la
>   donnée, jamais d'une comparaison avec la référence » (`SessionBlockGrid`) n'est pas touchée :
>   on compare à la valeur EN PLACE, pas à la référence.

> **Tranché en [#332](https://github.com/Cimavia/cimavia/issues/332)** (le pas suit le type de
> colonne) : décimal sur une colonne de nombres (« +2,5 kg »), entier sur une échelle, où un palier
> et demi n'existe pas. Un pas refusé ferme le bouton au lieu d'être arrondi en silence.
> `fillStep` arrondit au nombre de décimales du départ ou du pas, le plus grand des deux : sans
> ça, un pas de 0,1 écrivait `0.30000000000000004` dans la quatrième ligne.

---

## Post-MVP — Lisibilité du constructeur ([#525](https://github.com/Cimavia/cimavia/issues/525))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| L-1 | **L'écriture des durées est figée en français, hors i18next** : `formatTrainingDuration` (`@cmv/shared`) rend « 45 s · 3' · 2'30 », notation qui n'a pas de sens en anglais. Pris en #528, qui en fait la seule voie d'affichage d'une durée d'entraînement. | 🟡 | — *(déclencheur atteint : l'anglais est actif depuis #88, et un anglophone écrit « 2:30 » ou « 3 min » ; issue proposée à la revue de #87-89)* |

> **Tranché en [#520](https://github.com/Cimavia/cimavia/issues/520)** (une ligne par série, et les
> lignes restent un tableau) : la grille d'une Séries montrait les lignes STOCKÉES, et le coach qui
> saisissait « 4 séries » sur une ligne ne voyait pas que les trois autres la reprenaient. Elle
> montre désormais une ligne par série ; celles qui n'ont pas de ligne propre sont des **fantômes**
> estompés, qui disent quelle série ils reprennent. Le modèle ne bouge pas — `setCount` reste
> distinct des lignes, aucune migration — mais sa lecture change sur un point : une série sans
> ligne propre reprend la **DERNIÈRE** ligne (`rowForUnit`), et non plus rien. C'est ce que la
> grille montre, et l'exécution guidée devait jouer la même chose.
>
> - **Saisir dans un fantôme le matérialise**, avec les fantômes qui le précèdent, en copie de la
>   dernière ligne : la ligne n reste la série n (`withMaterializedSeries`). La ligne matérialisée
>   prend l'identifiant RÉSERVÉ de son fantôme, donc la même clé React : sans ça, le coach qui
>   tabule hors de la cellule qu'il vient de remplir perdait le focus. Pour la même raison, les
>   deux natures de ligne partagent UN seul `<tr>` (`BlockGridRow`).
> - **Plus de « Ajouter une ligne » en Séries**, et Entrée n'en crée plus : c'est le champ
>   « Séries » du bandeau qui fixe le nombre de lignes. Une ligne au-delà de `setCount` reste
>   visible, marquée « non jouée », pour que le coach qui baisse le nombre de séries ne perde rien.
> - **La corbeille fait remonter les séries suivantes** : la dernière redevient fantôme. Les lignes
>   sont un tableau, pas des cases numérotées — retirer la série 2 sur 4 ne laisse pas de trou.
> - **L'arbitrage de `resetRow` est conservé** : « Revenir au défaut » ne retire pas une ligne
>   ajoutée en séance. Une série matérialisée au niveau séance est une ligne ajoutée comme une
>   autre, sans marqueur d'ajustement ; c'est la corbeille qui la rend fantôme.
> - **Le remplissage de colonne agit sur les N séries** (`fillableRows`), fantômes compris, et non
>   sur les seules lignes stockées : « progression sur 4 séries » qui n'en remplit qu'une n'a pas
>   de sens.
> - **La lecture regroupe les séries identiques** (`readingRows`) : l'aperçu du web et la séance
>   mobile disent « 1 » puis « 2–4 », plutôt que de répéter trois fois la même ligne ou de taire
>   les séries reprises. Une ligne non jouée n'y apparaît pas.

> **Tranché en [#526](https://github.com/Cimavia/cimavia/issues/526)** (« Ex. » sur les exemples,
> rien sur les consignes) : la frontière se lit dans la phrase. Restent sans préfixe, parce qu'ils
> disent QUOI écrire et non une valeur qu'on croirait saisie : « Palier » (échelle maison), « Ce
> qui vaut pour toute la séance… », « Sensations, difficultés, ce qui a marché… » (débrief),
> « Objectifs, points de vigilance, blessures… » (note de suivi, mobile), « Précisions sur la
> prestation (optionnel) », et `https://…`, qui est un format. Le champ de durée garde sa largeur
> (`w-20`) : « Ex. 2'30 » y tient, de justesse. Aucune garde automatique — `check:i18n` ne sait
> pas distinguer un exemple d'une consigne ; la règle vit dans le commentaire de `index.css` et
> dans les conventions du README.

> **Tranché en [#528](https://github.com/Cimavia/cimavia/issues/528)** (une durée d'entraînement
> ne s'écrit que par `formatTrainingDuration`) : un texte du catalogue ne contient jamais « min »
> en dur pour une durée d'entraînement — il reçoit la durée déjà mise en forme. La saisie reste
> tolérante (« 2 min » est compris) et l'affichage montre ce qui a été compris (« 2' ») ; c'est
> pourquoi le message d'erreur du champ ne propose plus « 2 min » comme format, et dit enfin que
> le nombre nu compte des secondes. Deux phrases suivent : l'EMOM d'une minute dit « Chaque minute
> pendant 10' » plutôt que « Toutes les 1' » (seule la valeur 60 s a sa clé — « Toutes les 1'30 »
> se lit bien), et le repos d'un Circuit prend la tournure de celui des Séries, « 3' de repos
> entre les tours ». Hors de la règle, parce que ce ne sont pas des durées d'entraînement : « il y
> a 2 min » (horodatage relatif) et les compteurs média (`formatMmSs`). L'indice « défaut 150 »
> reste à [#369](https://github.com/Cimavia/cimavia/issues/369).

---

## Post-MVP — Bornes des compositions et du suivi ([#297](https://github.com/Cimavia/cimavia/issues/297))

> **Tranché en #297** (50 exercices, et le serveur seul le dit) : `SESSION_MAX_EXERCISES` borne les
> séances modèles comme planifiées, et par ricochet le suivi d'un débrief. C'est un garde-fou sur
> ce qu'un Coach fait vraiment, pas sur ce que la machine tient — le seuil d'OOM n'a pas été
> mesuré. Comme `PLAN_MAX_WEEKS`, aucun constructeur ne ferme l'ajout au plafond : personne ne
> l'atteint, et le 400 nomme la borne. Le corps de requête est plafonné à 1 Mio **par écrit**
> (`API_BODY_LIMIT_BYTES`), sur l'adaptateur que `main.ts` et les e2e partagent.
>
> **Tranché en #297** (le suivi se borne par l'EMOM, pas par les lignes) : la revue proposait
> `checked ≤ BLOCK_MAX_ROWS`. Un EMOM donne une case par top — 24 h à 5 s, 17 280 cases — et ce
> plafond aurait refusé le suivi d'un EMOM d'une heure. `BLOCK_MAX_TRACKING_UNITS` prend le plus
> grand des plafonds d'unités. Une case cochée deux fois est **refusée** : elle se comptait deux
> fois (« 6 sur 4 »), et aucun client ne l'envoie.
>
> **Tranché en #297** (l'entrée est bornée, la relecture non) : les plafonds du suivi vivent sur
> `exerciseTrackingInputSchema`, pas sur `exerciseTrackingSchema`, qui relit ce qui est stocké. Un
> suivi enregistré avant la borne et qui la dépasse ferait sinon échouer en 500 la lecture de toute
> la séance, pour le coach comme pour l'athlète.
>
> **Tranché en #297** (refuser plutôt que filtrer) : l'issue demandait de « n'écrire que les clés
> qui correspondent à un exercice de la séance ». #311 avait déjà choisi le **refus** en 400 : un
> filtre silencieux laissait le client vider un suivi qui n'avait atterri nulle part. Le filtre vit
> côté client (`trackingOfExercises`), désormais aussi pour les **blocs** retirés : sans lui, une
> clé morte suffisait à dépasser le plafond de blocs, et l'athlète restait bloqué à chaque envoi.

> **Tranché en [#354](https://github.com/Cimavia/cimavia/issues/354)** (les identifiants tirés par
> le client sont bornés, ceux du serveur non) : `clientKeySchema` (64 caractères) borne la `key`
> d'un exercice de bloc, celle d'un ajout ou d'un remplaçant de composition, et l'`id` d'une colonne
> ou d'une ligne de grille. Ces valeurs sont écrites telles quelles. `exerciseId`, l'`id` d'un bloc,
> la clé d'un exercice retiré ou remplacé (`REMOVE`, `replacesKey`) et celle de Dosage n'ont pas
> cette borne : elles désignent un exercice stocké, une valeur inconnue échoue à la recherche. Ce
> point remplace l'`adjustment.path` de l'issue, retiré avec l'ancien modèle (1daf21b6). Une séance
> dont une clé stockée dépasserait 64 se lirait encore mais ne se réenregistrerait plus : aucune
> sur la preview au merge (requête de la PR), et les clients tirent des UUID de 36 caractères.
>
> La relecture ne prend pas cette borne, comme l'a tranché #297 : la grille relue
> (`storedBlockGridSchema`, celle de `parseGrid` et de `blockReferenceSchema`) sort de la même
> fabrique que celle d'entrée, sans borne sur ses identifiants. Ses libellés et ses lignes gardent
> en revanche leurs bornes à la relecture, comme avant #354.
>
> **Tranché en #354** (le lien borné une seule fois) : `LINK_URL_MAX_LENGTH` (2 048 caractères) vit
> dans `linkHrefSchema`, la garde du protocole que le lien joint à un exercice partage avec celui de
> la consigne depuis #324 (plus bas). Les deux liens prennent donc la même borne, sans code de plus.
> La consigne relue (`parseInstructions`) garde ses bornes, celle du lien comprise, comme son texte
> depuis #319 : en faire une fabrique comme la grille pour un cas qu'aucune donnée ne porte n'en
> valait pas le prix. Aucun lien de consigne au-delà de 2 048 sur la preview au merge.

---

## Post-MVP — Créer l'exercice manquant sans perdre la séance ([#303](https://github.com/Cimavia/cimavia/issues/303))

> **Tranché en [#303](https://github.com/Cimavia/cimavia/issues/303)** (enregistrer, partir,
> revenir — pas de nouvel onglet) : « Créer l'exercice « gainage » » naviguait dans le même onglet
> sans rien enregistrer, et la séance en cours partait avec. Deux voies :
>
> - **Un nouvel onglet** a été écarté : il n'invalide que son propre cache. Revenu sur sa séance,
>   le coach y voit encore « aucun résultat » pour « gainage » jusqu'à une minute (le `staleTime`
>   de la bibliothèque), et il lui reste un onglet à fermer.
> - **Enregistrer puis partir**, comme « Dupliquer en variante » le faisait déjà. Le sélecteur ne
>   navigue plus : il remonte le titre à l'écran, qui enregistre et ouvre
>   `/library/exercises/new?title=…&session=<id>`. Une séance neuve devient ainsi une séance
>   enregistrée, visible en bibliothèque même si le coach abandonne en route : c'est le prix du
>   geste, le même que pour la variante.
>
> Ce qui en découle :
>
> - **Le retour passe par un id, pas par un chemin** : la cible se reconstruit dans l'écran, l'URL
>   ne peut donc ramener nulle part ailleurs — pas besoin de `safeRedirect` (#337).
> - **L'exercice enregistré est ajouté à la séance** au retour (`?add=<id>`), parce que le geste
>   voulait dire « je veux gainage dans cette séance ». Il entre dans l'état INITIAL du brouillon,
>   pas par un effet : l'écran attend l'exercice avant de monter le brouillon, puis retire `add`
>   de l'URL. Un F5 ne l'ajoute pas une seconde fois. Il reste à enregistrer, comme tout ajout.
> - **Retour en `replace`** : le détour par la création ne reste pas dans l'historique, où un
>   retour arrière rouvrirait le formulaire d'un exercice déjà créé. Annuler et Supprimer
>   ramènent aussi à la séance, sans rien ajouter.
> - **Une séance sans titre ne s'enregistre pas, et rien ne part** : le champ réclame son titre et
>   un toast dit pourquoi. La variante, qui passe par le même enregistrement, y gagne le même
>   message au lieu d'un échec serveur muet.
>
> Pour [#327](https://github.com/Cimavia/cimavia/issues/327) (garde « modifications non
> enregistrées ») : ces deux sorties partent APRÈS un enregistrement réussi, et la garde les laisse
> passer comme `onSubmit`. Sur une séance neuve, le brouillon restait comparé à une séance vide
> après l'enregistrement : c'est pourquoi #327 compare à ce qui est PARTI.

---

## Post-MVP — Quitter une saisie non enregistrée ([#327](https://github.com/Cimavia/cimavia/issues/327))

*Résolues, à l'[archive](archive.md) : G-1.*

> **Tranché en [#327](https://github.com/Cimavia/cimavia/issues/327)** (la sortie se compare à
> l'ENREGISTRÉ, et seul ce qui change de page la déclenche) : les constructeurs d'exercice, de
> séance et de cycle laissaient partir leur saisie sans un mot — Annuler posé à côté
> d'Enregistrer, un lien de la barre latérale, un retour arrière, un F5. `useLeaveGuard` pose un
> `useBlocker` de TanStack Router et un `beforeunload`, `CmvLeaveDialog` porte la question.
>
> - **« Modifié » = ce qui PARTIRAIT diffère de ce qui est enregistré**, pas de l'état au montage.
>   L'issue proposait l'état initial : il aurait laissé partir sans un mot l'exercice ajouté au
>   retour de #303 (il naît dans l'état initial, et n'est pas enregistré), et retenu la navigation
>   qui suit l'enregistrement d'une séance neuve (comparée à une séance vide). C'est la règle de
>   #326. Brouillon et enregistré passent par la même mise en forme (`toExerciseInput`,
>   `toSessionInput`) et se comparent sans tenir compte de l'ordre des clés (`sameJson`) : un titre
>   suivi d'une espace, une valeur remise à l'identique, ne retiennent rien.
> - **La référence suit ce qui est PARTI, pas la réponse du serveur** : celle-ci porte les ids
>   définitifs des images de la consigne, là où le brouillon garde leurs ids provisoires. Elle n'est
>   remise à jour qu'une fois TOUT envoyé — un envoi interrompu (#302) laisse l'écran modifié.
>   Fichiers et liens en attente comptent à part, ils ne sont dans aucun champ. Le **rechargement**
>   d'une ligne de séance s'écrit côté serveur : la référence le suit, sans quoi il passerait pour
>   une saisie.
> - **Le titre pré-rempli par « Créer l'exercice « gainage » »** fait partie de la référence : repris
>   de la recherche, il n'a pas été saisi ici. Annuler sans rien toucher ne demande rien.
> - **Seul un changement de page est retenu** (`pathname`) : le `?add` que la séance retire de son
>   URL une fois lu (#303) ne fait rien perdre.
> - **Les sorties qui SUIVENT une écriture réussie passent** (`release`) : enregistrer, dupliquer en
>   variante, créer l'exercice manquant, supprimer l'exercice ou le cycle. Elles partent dans la
>   même tâche que l'écriture, avant que l'écran ne se redessine — l'état de la garde se lit donc
>   par ref.
> - **Un `<dialog>` modal, pas `window.confirm`**, pour la même raison que `CmvConfirmButton` : ni
>   stylable ni traduisible. « Rester » vient en premier, focalisé ; Échap vaut « Rester ». F5 et
>   fermeture d'onglet montrent la boîte du NAVIGATEUR, dont aucun site ne choisit le texte.
> - **Se déconnecter et « Changer de compte » demandent AVANT d'agir** (`confirmLeave`) : la garde
>   du routeur ne voit que la navigation, qui vient APRÈS la coupure de session ou la purge — le
>   coach se voyait demander s'il voulait quitter un écran qu'il avait déjà perdu. « Rester » le
>   laisse connecté, sa saisie intacte. Une reconnexion aboutie sur un AUTRE compte part, elle,
>   sans demander (`ignoreBlocker`) : garder l'écran montrerait le travail du premier sous
>   l'identité du second. La question est rendue dans `body` : l'écran d'une session perdue est
>   `inert` (`CmvRoleGate`), et le dialogue n'y répondrait plus.
>
> Le **mobile** n'a pas de constructeur de bibliothèque : rien à garder.

> **Tranché en [#682](https://github.com/Cimavia/cimavia/issues/682)** (la question propose
> d'ENREGISTRER, et amende « Tranché en #327 ») : « Rester / Quitter » obligeait le coach qui
> voulait garder son travail à rester, enregistrer, puis refaire son geste. Le dialogue demande
> désormais « Enregistrer les modifications ? » : **Enregistrer** (premier, focalisé), **Ne pas
> enregistrer**, **Annuler**.
>
> - **Entrée enregistre et part, Échap vaut « Annuler »** : aucune touche ne fait perdre la saisie.
>   Pendant l'envoi, les trois boutons sont fermés, « Enregistrer » dit « Enregistrement… » et Échap
>   est ignoré — rester laisserait partir un enregistrement que plus rien n'attend.
> - **Chaque écran gardé fournit `save(): Promise<boolean>`** à `useLeaveGuard`, et ne part que
>   sur `true`. Un échec referme le dialogue et refuse la navigation : l'écran dit pourquoi, par le
>   même toast ou le même bandeau qu'à un enregistrement au bouton. Les constructeurs de
>   bibliothèque partagent le leur (`useBuilderSave`) avec « Dupliquer en variante » et « Créer
>   l'exercice manquant ».
> - **Les messages sont génériques** (« Le titre est requis pour enregistrer… ») et non liés à la
>   destination : un même enregistrement sert le bouton, le dialogue et les sorties de #303. Sous
>   un titre vide, le toast redit la légende du champ : celui-ci peut être hors de l'écran.
> - **Un enregistrement à la fois** (`useCheckedSave`, que partagent les quatre écrans) : le
>   dialogue peut s'ouvrir pendant que l'envoi du bouton attend sa réponse. Son « Enregistrer »
>   ATTEND cet envoi, puis répond « rester ». Renvoyer créait deux fois, ou se faisait refuser par
>   sa propre version ; reprendre la réponse de l'envoi en vol partait en perdant ce que le coach
>   avait saisi depuis. Seule la suite du premier geste agit.
> - **« Enregistrer » part là où allait le geste.** « Annuler » sur un exercice ouvert par « Créer
>   l'exercice manquant » ramène à la séance SANS l'y ajouter, comme le veut #303 : l'exercice est
>   enregistré en bibliothèque, à ajouter de là. Le routeur ne laisse reprendre la navigation
>   retenue que telle quelle.
> - **Le cycle enregistre tout ce qui attend, l'un APRÈS l'autre** : panneau de séance, facturation,
>   puis en-tête. Décaler le début du cycle fait avancer la version des séances (#604) : envoyé
>   avant, l'en-tête rendrait périmée la version que le panneau cite, et le coach prendrait un
>   conflit contre lui-même. Un envoi refusé n'arrête pas les suivants, mais garde le coach sur la
>   page. Les formulaires remontent leur `save` (`useReportUnsaved`), plus un simple booléen.
> - **Le panneau d'une séance se referme une fois enregistré** par le dialogue, comme par son
>   bouton : resté ouvert, il citerait la version qu'il vient lui-même de dépasser.
> - **Se déconnecter enregistre AVANT de couper la session** ; un échec laisse le coach connecté,
>   sur sa saisie.
> - **« Changer de compte » diffère l'enregistrement** à la reconnexion (cf. *Tranché en #682* de
>   `comptes-et-tenancy.md`).
>
> Deux écarts assumés : **F5 et fermeture d'onglet** montrent toujours la boîte du navigateur, qui
> ne peut rien enregistrer ; et **« Annuler » a deux sens** selon l'écran — le bouton d'un
> constructeur abandonne la saisie, celui du dialogue l'y ramène. Le dialogue le dit par son titre,
> qui pose la question.

---

## Post-MVP — Saisie refusée dans les constructeurs ([#566](https://github.com/Cimavia/cimavia/issues/566))

> **Tranché en [#566](https://github.com/Cimavia/cimavia/issues/566)** (une saisie refusée ferme
> l'enregistrement, une grille incomplète non) : une durée ou un nombre que le champ ne comprend
> pas reste à l'écran, mais pas dans le brouillon. « Enregistrer » envoyait donc l'ancienne valeur,
> et le coach croyait avoir enregistré ce qu'il voyait. Le texte refusé reste LOCAL au champ ; seul
> le FAIT du refus remonte, par un registre en contexte (`useRefusedFields`).
>
> - **Ce n'est pas le cas de `BlockIssues`**, qui laisse enregistrer une grille incomplète, et le
>   reste : refuser cet enregistrement-là ferait perdre ce que le coach a écrit. Ici, fermer le
>   bouton ne fait rien perdre — le coach corrige ou vide le champ. C'est la règle de
>   [#332](https://github.com/Cimavia/cimavia/issues/332) pour le pas de remplissage.
> - **Amende « Tranché en #327 »** : « modifié » ne veut plus seulement dire « ce qui partirait
>   diffère de l'enregistré ». Une saisie refusée ne change rien à ce qui partirait, mais la quitter
>   la perd : elle retient la sortie comme une modification.
> - **Les deux gestes qui enregistrent sans le bouton refusent aussi** : « Dupliquer en variante » et
>   « Créer l'exercice manquant » enregistrent la séance puis la quittent — la saisie serait partie
>   en silence. Ils le disent par un toast, comme pour le titre manquant.
> - **Un champ démonté se retire du registre** (ligne retirée, exercice retiré, structure changée) :
>   sans ça, l'enregistrement resterait fermé sans plus aucun champ où le rouvrir.
> - **Le message de la cellule est court** (« Durée non comprise. Ex. 1'30 ») et vit SOUS elle,
>   relié par `aria-describedby` : la colonne est étroite, et `BlockIssues` lit le brouillon, qui ne
>   contient pas la saisie refusée.

---

## Post-MVP — Images de consigne venues du client ([#315](https://github.com/Cimavia/cimavia/issues/315))

> **Tranché en [#315](https://github.com/Cimavia/cimavia/issues/315)** (une consigne ne cite que
> les images de sa ligne, et la variante est copiée par le serveur) : « Dupliquer en variante »
> recopiait la consigne côté client, avec les identifiants des documents de la SOURCE. Ni l'éditeur
> de la variante ni l'athlète n'affichaient ces images, sans un message. Ce n'était pas une fuite :
> l'affichage ne résout que parmi les documents de la ligne, et une référence étrangère restait
> morte, même vers un autre coach.
>
> - **Le 400 ET la copie serveur, pas l'un ou l'autre.** Le refus seul cassait toute variante
>   illustrée. `POST /exercises/:id/duplicate` rattache à la variante les images que la consigne
>   cite, sous la **même clé objet**, comme une séance planifiée. Pièces jointes et liens restent
>   à la source : la variante sert à changer structure, colonnes ou consigne.
> - **`DocumentCleanupService` compte aussi les autres documents de bibliothèque** qui portent la
>   clé *(remplacé par `ObjectPurgeService` en #75, qui compte toutes les colonnes de clé)*. Supprimer la source, ou une de ses images, ne purge plus celle de la variante — et le
>   ménage des images retirées de la consigne ([#330](https://github.com/Cimavia/cimavia/issues/330))
>   en hérite.
> - **Ce qui se contrôle** (`assertInstructionImagesOwned`, piège n°3 de `architecture-choice.md`
>   §6) : une image doit désigner un fichier d'usage `INSTRUCTION` de la ligne écrite. Exercice
>   créé : aucun, ses documents viennent après. Exercice modifié : les siens. Ligne de séance
>   planifiée reprise : ses copies (#296) ; ligne qui naît : les documents de son exercice source.
> - **Ce qui ne se contrôle pas** : ce que le serveur écrit seul — séance instanciée depuis un
>   modèle, copie de semaine (#4). Les refuser bloquerait le coach sur une donnée qu'il n'a pas
>   envoyée.
> - **Aucune reprise de données** : la base preview ne contenait aucune référence étrangère au
>   2026-10-05, ni en bibliothèque ni en séances planifiées.

---

## Post-MVP — Images retirées de la consigne ([#330](https://github.com/Cimavia/cimavia/issues/330))

> **Tranché en [#330](https://github.com/Cimavia/cimavia/issues/330)** (une image que la consigne
> ne cite plus ne vit plus nulle part) : une image retirée ou remplacée restait rattachée, filtrée
> des pièces jointes donc insupprimable, recopiée dans chaque séance planifiée — et téléchargée par
> le téléphone de l'athlète pour le hors-ligne. Côté web, une image posée puis retirée partait même
> à l'enregistrement.
>
> - **C'est la consigne qui dit ce qui part, pas le magasin.** Le builder ne retire rien de son
>   magasin quand le Coach supprime une image : un Ctrl+Z la remet, elle doit pouvoir partir.
>   `citedPendingImages` filtre au moment d'enregistrer. Et une image déjà envoyée que
>   l'enregistrement ne cite plus redevient « en attente » (`forgetUncitedSent`) : remise par
>   Ctrl+Z, elle repart, au lieu de citer un document supprimé et de prendre un 400.
> - **Le serveur fait le ménage à chaque écriture de `instructions`** (`uncitedInstructionImages`) :
>   les lignes dans la transaction, les objets après, par `DocumentCleanupService` (remplacé par
>   `ObjectPurgeService` en #75) — un objet
>   qu'une séance planifiée ou une variante porte encore reste. `instructions` absent : rien ne
>   bouge ; `null` : toutes les images partent, pièces jointes et liens jamais.
> - **La purge des objets ne fait pas échouer la réponse.** L'écriture est faite : un 500 ferait
>   réessayer le builder sur une version périmée, donc un 409. Un échec se journalise — le nom de
>   l'erreur, jamais l'erreur S3 entière, qui porte la clé — et laisse l'objet orphelin, P2-1
>   ([#72](https://github.com/Cimavia/cimavia/issues/72)). Un seul décompte des clés, les
>   suppressions en parallèle : la réponse les attend. *Amendé en
>   [#75](https://github.com/Cimavia/cimavia/issues/75)* : l'objet en échec ne reste plus orphelin,
>   sa clé rejoint la file `PendingObjectDeletion`, par `ObjectPurgeService.deleteManyOrDefer`.
> - **Aucune copie ne reprend une image que sa consigne ne cite pas** (`withoutUncitedImages`) —
>   séance planifiée, copie de semaine et copie figée (#609). Filet pour les orphelins d'avant
>   #330, et pour l'image d'un enregistrement en cours.
> - **Aucune reprise de données.** Les orphelins de la bibliothèque partent au prochain
>   enregistrement de leur exercice (le builder renvoie toujours la consigne). Les copies déjà
>   faites en séance planifiée restent ; elles se comptent avant de décider d'en faire plus.
> - **Contreparties assumées** :
>   - un rédacteur dont l'image vient d'être rattachée, quand le propriétaire enregistre avant la
>     fin de son envoi, la perd — mais son enregistrement prend de toute façon un 409, et il
>     recharge ;
>   - une image **chargée avec l'exercice**, retirée, enregistrée puis remise par Ctrl+Z, s'affiche
>     « introuvable » et l'enregistrement suivant prend un 400 : son fichier n'est plus sur le
>     poste. Le Coach la retire et la repose ;
>   - le décompte des références se fait après le commit, hors transaction : une diffusion qui
>     valide sa copie dans les millisecondes qui suivent garde une clé déjà purgée. La même course
>     existe déjà sur la suppression d'un document ou d'un exercice.

---

## Post-MVP — Dosage ajusté pour un athlète ([#518](https://github.com/Cimavia/cimavia/issues/518))

> **Tranché en [#518](https://github.com/Cimavia/cimavia/issues/518)** (une mécanique, paramétrée
> par le niveau) : le panneau de séance planifiée édite le dosage de chaque exercice pour UN
> athlète, une semaine. L'issue tranchait `baselineAdjustments` ; ce qui suit l'a été en route.
>
> - **Les gestes vivent dans `@cmv/shared`** (`dosage-edit.util`), paramétrés par un
>   `DosageScope` : le niveau qui édite et la référence des marqueurs (`[]` au niveau séance,
>   `baselineAdjustments` au niveau planifié). Le constructeur de séance et le panneau les
>   appellent tous deux ; `DosageEditor` est la grille qu'ils partagent.
> - **`markAdjusted` remplace un marqueur EN PLACE** au lieu de le retirer puis de l'ajouter en
>   fin de liste : toucher puis revenir rend la liste à l'identique, sans quoi l'écran se croirait
>   modifié (#327).
> - **Changement de règle : ce qui est absent de la référence ne porte aucun marqueur.** Un bloc
>   absent de la référence voyait jusqu'ici tous ses paramètres marqués au niveau séance. Il n'y a
>   rien à quoi revenir : le marqueur promettait un « Revenir au défaut » sans défaut. C'est ce qui
>   laisse nu un exercice ajouté dans le panneau — référence `[]` côté écran, son propre dosage
>   côté serveur, et ajusté pour personne.
> - **Un marqueur d'un niveau PRÉCÉDENT n'offre pas d'y revenir** : le rond vu depuis la séance
>   planifiée dit seulement « séance », la valeur EST la référence de ce niveau. Un carré donne la
>   valeur de la séance comme défaut (« séance +12 kg »), pas celle de la bibliothèque, que le
>   snapshot ne lit jamais.
> - **Le nom complet, pas le prénom** (« 1 ajusté pour Léa Bonnet ») : aucun champ prénom
>   n'existe, et le découper d'un nom libre se tromperait. Même libellé que le titre du cycle
>   (`useAthleteLabel`) ; « l'athlète » tant qu'aucun destinataire n'est choisi.
> - **Le verrou se vérifie contre la référence STOCKÉE** des lignes reprises, et `blocks` omis est
>   refusé — omis, il viderait le dosage. Le message nomme le niveau (« Structure verrouillée au
>   niveau séance planifiée »). `baselineAdjustments` envoyé par le client est refusé (400) : il
>   déplacerait la référence.
> - **Les métriques maison figées d'abord** : une ligne diffusée lit les définitions de son
>   snapshot, seule une ligne ajoutée dans le panneau lit celles de la bibliothèque.
> - **« Voir la séance-type » est un lien simple, dans un autre onglet** : la saisie du panneau
>   n'y risque rien, et il n'apparaît que si `sourceSessionId` subsiste (`SetNull`).
> - **Le mobile ne change pas** : l'athlète lit `blocks`, les marqueurs sont l'affaire du coach.
> - **Reprise de données** : `baselineAdjustments = adjustments` à la migration, aucun écran
>   n'ayant encore écrit de marqueur `SCHEDULED`.
> - **[#370](https://github.com/Cimavia/cimavia/issues/370) est livrée en préalable** :
>   `useComposition`, `CompositionEditor` et `ExercisePicker` n'avaient plus que ce panneau pour
>   client, et sont passés dans `feature/plan`, sans préfixe ni recherche.
> - **Depuis [#720](https://github.com/Cimavia/cimavia/issues/720), ce panneau à plat ne sert plus
>   qu'aux séances planifiées SANS bloc** (BL-1) : une séance par blocs se compose dans
>   `ScheduledComposition`, et se dose dans Dosage depuis #721.

---

## Post-MVP — La séance par blocs ([#714](https://github.com/Cimavia/cimavia/issues/714))

| # | Dette | Statut | Suivi |
|---|---|---|---|
| BL-2 | **L'unicité du nom d'une structure n'a pas d'index** : le service relit les noms du Coach avant d'écrire (`takenStructureName`, sans tenir compte des majuscules) et refuse un doublon d'un 409 `STRUCTURE_NAME_TAKEN`, mais deux enregistrements simultanés du même nom passent tous deux. Prisma ne déclare pas d'index sur `lower(name)`, il faudrait une migration SQL à la main. Pris en #717. | 🟢 | — *(déclencheur : un doublon constaté — il faut deux onglets du même Coach, enregistrés à la même milliseconde)* |

*Résolues, à l'[archive](archive.md) : BL-1.*

> **Tranché en [#715](https://github.com/Cimavia/cimavia/issues/715)** (les règles de
> `docs/maquettes/composants/structure_model.js` passent dans `@cmv/shared`, typées) : structure,
> bloc de séance et leurs règles pures, sans écran ni API. Ce qui suit a été tranché en route.
>
> - **La maquette fait foi contre le texte de l'issue.** L'ordre des exercices se demande avec un
>   bip OU un cycle (pas seulement un bip), et un bip ou un cycle grise aussi « autant que
>   possible », « une seule fois » et les deux repos — le texte de l'issue n'en citait qu'une
>   partie. Le schéma refuse toute valeur posée sur un réglage grisé (`settingsIssues`).
> - **Les durées sont des secondes entières**, rendues par `formatTrainingDuration` (*Tranché en
>   #528*) : L-1 n'est pas aggravée. Les nombres en lettres de `suiviNote` passent en chiffres.
> - **Rien de ce qui se déduit n'est stocké** : la lettre du bloc (A… Z, puis AA… jusqu'à 30
>   blocs), les codes A1, A2…, la disposition de la grille (ligne, tableau, cartes) et le chrono.
>   Depuis #719, la lettre est un numéro (1, 2) et les codes 1.1, 1.2.
> - **La grille perd `collapsed`** : une grille dont toutes les lignes sont identiques se LIT en une
>   ligne (`gridReading`), elle ne se replie pas.
> - **Le suivi d'un « autant que possible » est une seule case, « Bloc fait »** : son nombre de
>   tours n'est pas noté. À reporter dans la reprise des données de #716.
> - **Une case cochée se désigne par sa rangée et la CLÉ de son exercice** (`{ row, key }`, `key`
>   à `null` pour « Bloc fait »), pas par sa position à plat : le suivi reste ouvert pendant que le
>   Coach ajoute, retire ou remplace un exercice, et une coche ne doit pas glisser sur un autre — la
>   garantie que l'ancien suivi tenait par exercice (#311). Une coche que le bloc n'a plus est
>   ignorée à la lecture (`tickedRows`) et refusée à l'envoi (`trackingFitsBlock`).
> - **La composition se lit sur l'ORIGINE portée par la donnée** (`RECEIVED | ADDED |
>   REPLACEMENT{replacesKey}`), pas sur une comparaison de listes : chaque exercice a une `key`
>   stable, unique dans la séance. Composition et valeurs se comptent chacune de son côté
>   (`plannedChanges`). Un ajout n'a aucune place dans la référence, même si sa clé en rappelle
>   une ; une place n'est gardée ou remplacée qu'une fois (`referencePlaceOf`). Les cellules se
>   comparent TOUR PAR TOUR, sur les tours (ou passages) de l'exercice dans le bloc planifié :
>   `rowIndex` est le rang du tour, pas d'une ligne de la grille planifiée. Des deux côtés, la
>   dernière ligne vaut pour les tours suivants, donc une ligne retouchée compte sur chaque tour où
>   elle vaut. Un tour retiré ne compte que dans les tours du bloc, et une grille planifiée sans
>   ligne compte chaque cellule de la référence comme vidée. Regrouper ces cellules par colonne
>   pour le compte « n ajustés » est l'affaire de Dosage (#720). Qu'un exercice
>   nouveau — ajout ou remplaçant — reçoive une clé ABSENTE de la séance-type ne se voit qu'avec
>   elle : l'API des blocs (#716) le vérifie, sans quoi un retrait et un remplacement
>   partageraient la même clé.
> - **Le bloc garde ses réglages copiés** (`copiedSettings`) et son origine, structure du Coach
>   (`sourceStructureId`) OU structure prête (`sourcePreset`), jamais les deux : « Personnalisé »
>   et « Revenir à … » en dépendent, même une fois la structure supprimée. Impacte #716. Le
>   schéma ne confronte pas `copiedSettings` aux exercices du bloc : ce ne sont pas les réglages
>   en vigueur. Le geste « Revenir à … » (#719) vérifie `roundsError` et `gridRowLimit` avant de
>   les restaurer.
> - **Un chrono qui tourne déjà — compte à rebours d'un « autant que possible », chrono d'une
>   limite — ne lance pas les repos**, comme dans la maquette (`timerOf`) : le repos se prend dans
>   le temps qui court, et un second décompte lui ferait concurrence. La phrase du bloc les annonce
>   quand même, c'est une consigne.
> - **Bornes** : 30 blocs par séance, 20 exercices par bloc, 50 par séance (`SESSION_MAX_EXERCISES`,
>   *Tranché en #297*), 99 tours, 12 métriques par grille ; le suivi d'un bloc tient donc en
>   `BLOCK_MAX_CHECKS` = 99 × 20 = 1 980 cases, bornées à l'entrée seulement (*Tranché en #297*).
>   Chaque durée d'un réglage va de 1 s à 3 h, comme dans la maquette, et non 24 h comme les durées
>   d'entraînement. Une grille n'a pas plus de lignes que son exercice n'a de tours ; avec « un
>   seul par… », de passages, les premiers exercices passant une fois de plus quand le compte ne
>   tombe pas juste (`gridRowLimit`).
> - **Une valeur sans colonne est refusée par le schéma de la grille, à sa cellule**
>   (`rows.<i>.values.<colonne>`), là où l'ancienne grille la tolérait pour la signaler à part
>   (`orphanValueIssues`) : le modèle par blocs n'a pas de données stockées à ménager, et l'éditeur
>   (#719) retire les valeurs avec leur colonne.
> - **La valeur d'une cellule n'est pas encore confrontée au type de sa colonne** : il faut les
>   métriques du Coach, que seul le serveur charge. Ce contrôle vient avec l'API des blocs (#716),
>   en reprenant celui de l'ancienne grille (`validateBlockValues`).
> - **Laissés aux issues des écrans** : `doseCols`, `doseLines`, `lineIn`, `weekChoices`, `fill`,
>   `fillPreview`, `addStep` et `stepError` (#720, #721, #724). Les quatre derniers sont devenus
>   `dosage-progression.util` (#724), et `stepError` n'a pas d'équivalent : voir son encadré.
> - **La grille par blocs emprunte à l'ancien modèle** `MetricSource`, `fittingColumnCount`, les
>   formes de métrique (`catalogMetricShape`, `customMetricShape`, `metricUnitRefinement`) et ses
>   bornes de colonnes : ils déménagent avec son retrait (#723). Les aides de libellé
>   (`metricLabel`, `metricCellText`…) prennent une `GridMetric`, où une colonne de l'ancienne
>   grille se range aussi.
> - **Les réponses des réglages vivent dans un module à part** (`structure-answer.schema`) : le
>   schéma de structure lit les règles des réglages, qui lisent ces réponses — réunis, les deux
>   modules s'importaient l'un l'autre.
>
> **Tranché en [#716](https://github.com/Cimavia/cimavia/issues/716)** (tables, routes et reprise
> des données ; aucun écran). Ce qui suit a été tranché en route.
>
> - **Pas de colonne `adjustments` sur les blocs** : une valeur ajustée se lit par comparaison à la
>   référence (`plannedChanges`), comme #715 l'a posé. Les deux tables de blocs portent en plus
>   `sourcePreset` et `copiedSettings`, que l'issue ne citait pas.
> - **Le client ne choisit aucune clé primaire** : un bloc envoyé naît sous un identifiant neuf,
>   le sien ne sert qu'à distinguer les blocs dans l'envoi. Les exercices gardent leur `key`,
>   la seule identité que la séance planifiée recopie.
> - **Ce qu'une séance cite déjà ne se revérifie pas** : un exercice repris sous la même clé, une
>   structure déjà citée, une colonne maison orpheline déjà présente (EX-2). Sans quoi le
>   rédacteur d'une séance ouverte (#605) ne pourrait plus l'enregistrer : il ne lit pas les
>   structures de son propriétaire, ni l'exercice dont le droit a disparu depuis. Le neuf passe le
>   contrôle d'accès et le type de chaque cellule (`gridValueIssues`), contre les métriques du
>   propriétaire de l'exercice et de la séance.
> - **Une origine que l'acteur ne lit pas s'écrit nulle, sans 400** (`withReadableOrigins`).
>   Supprimer une structure retire l'origine des blocs (`SetNull`) sans avancer la version de
>   leurs séances : un builder ouvert avant la renvoie, et un refus ne lui laisserait aucune issue.
>   L'origine n'est qu'une trace — le bloc garde sa copie des réglages —, et l'écrire nulle rend
>   l'état que la base aurait de toute façon, sans rien dire d'une structure qu'on ne lit pas.
> - **Le compteur « Séances » d'une structure** compte les séances-types, scopées au Coach — celles
>   d'un autre Coach où il a employé sa structure comprises —, une séance une fois quels que soient
>   ses blocs. Les séances planifiées n'y comptent pas.
> - **Le suivi par bloc remonte avec le débrief** (`blockTracking`), indexé par identifiant de bloc
>   planifié : un bloc que l'envoi ne cite pas garde son suivi, `null` le remet à NON SUIVI. Une
>   case absente du bloc est refusée (`trackingFitsBlock`).
> - **Le verrou du niveau planifié est livré pur** (`plannedLockIssues`) : aucune route de #716
>   n'écrit un bloc planifié, #720 et #721 le brancheront. Verrouillés : le nombre de blocs, leur
>   nom, les réponses des réglages (`settingsShape`, pas leurs nombres), l'ordre RELATIF des
>   exercices reçus et leurs colonnes. Un ajout ou un remplaçant se glisse où il veut, avec ses
>   colonnes. Le texte de l'issue (« l'ordre des exercices ») se lit comme le réglage `order` plus
>   cet ordre relatif.
> - **Un exercice nouveau prend une clé que la séance-type n'a pas** (`takenKeys`), contre les clés
>   de la référence ET de la séance-type courante : c'est le point que #715 renvoyait à l'API des
>   blocs, branché avec le verrou.
> - **La reprise est une migration à part, d'écritures seules, rejouable** : seules les lignes
>   sans bloc sont reprises, et l'ancien modèle reste intact jusqu'à #723 (BL-1). Un e2e la rejoue
>   deux fois sur des lignes de l'ancien modèle. Ses règles :
>   - Séries et Circuit deviennent « Séries », EMOM un bip, AMRAP « autant que possible », Libre
>     « une seule fois » ;
>   - un Circuit, un Libre ou un AMRAP à plusieurs lignes donne **une entrée par étape** : le bloc
>     porte autant de fois l'exercice, une ligne chacun. La note ne va qu'à la première ; une ligne
>     planifiée ajoutée recopie tags et documents (même clé objet), et sa consigne cite les copies ;
>   - un exercice **sans ancien bloc** devient un bloc « Libre » à grille vide, plutôt que de
>     disparaître de la séance ;
>   - côté planifié, tout exercice repris est **reçu** : l'ancienne donnée ne dit pas ce qui a été
>     ajouté, et le déduire contredirait l'origine portée par la donnée ;
>   - ce qui ne tient plus est ramené dans les bornes : `collapsed` retiré, un repos de 0 s devient
>     `null`, une durée tient entre 1 s et 3 h, des tours entre 1 et 99, une grille de Séries ou
>     d'EMOM n'a pas plus de lignes que de tours, une valeur vide ou sans colonne se perd ;
>   - l'objectif de tours d'un AMRAP, sans champ dans le nouveau modèle, passe dans la consigne
>     du bloc (« Objectif : 5 tours ») ;
>   - le suivi se réindexe sur les cases du nouveau bloc : une série, un bip, un tour par exercice,
>     une étape par entrée, et « Bloc fait » pour un AMRAP qui comptait au moins un tour ;
>   - les métriques suggérées d'un exercice sont l'union ordonnée des colonnes de ses anciens
>     blocs, sans doublon, 12 au plus.
>
>   Une entrée par étape peut faire dépasser 20 exercices à un bloc, ou 50 à une séance
>   (`SESSION_MAX_EXERCISES`) : ils se lisent, mais ne s'enregistrent plus sans être réduits. La
>   requête de contrôle « après » compte les deux sur la preview.

> **Tranché en [#717](https://github.com/Cimavia/cimavia/issues/717)** (Bibliothèque › Structures,
> web seul : l'onglet, et la page d'une structure du Coach). Ce qui suit a été tranché en route.
>
> - **Le nom est unique par Coach, sans tenir compte des majuscules** (`sameStructureName` : bords
>   rognés, casse ignorée sans locale, accents gardés et normalisés NFC). La règle est écrite une
>   fois dans `@cmv/shared` : le formulaire prévient avant d'envoyer, le service refuse d'un 409
>   dédié — sans index (BL-2). Le même nom chez un autre Coach ne gêne pas, et une structure garde
>   toujours le sien, même en doublon d'avant la règle (#716). Le service juge la structure avant
>   son nom : 404 chez un autre Coach, 409 de version dépassée, puis seulement le nom pris.
> - **L'ordre des exercices n'est pas dans le formulaire de la bibliothèque** : il n'a de sens qu'à
>   partir de deux exercices, dans le panneau du bloc (#719). Une structure copiée garde le sien.
> - **Les durées s'écrivent comme partout ailleurs** (*Tranché en #528*) : la maquette annonce
>   « 1 h 20 », que `parseTrainingDuration` ne lit pas — on écrit `80'`. Bornes de 1 s à 3 h et de 1
>   à 99 tours, refusées à la saisie (#566) plutôt qu'à l'enregistrement.
> - **Le menu ⋯ d'une ligne devient deux actions directes**, Dupliquer et Supprimer (avec sa
>   confirmation) : le design system n'a pas de menu, et en créer un pour deux gestes ne se justifie
>   pas. **« Dupliquer pour l'adapter » d'une structure prête reste visible**, quand la maquette ne
>   le montre qu'au survol : une tablette ne survole pas, et c'est le seul geste de la ligne.
> - **Dupliquer ouvre la création pré-remplie** (`/library/structures/new?from=`), pas une copie
>   enregistrée d'office : « Tabata (copie) », numérotée si le nom est pris, et rognée pour tenir
>   en 60 caractères. Quitter sans enregistrer ne perd rien — la source reste.
> - **L'onglet de la bibliothèque tient dans l'URL** (`?tab=`) : chaque constructeur ramène à celui
>   d'où il vient, séances comprises.
> - **La légende du Déroulé est une donnée de `@cmv/shared`** (`structureTimeline`), pas des
>   `Phrase` : chaque clé citée par `@cmv/shared` doit exister aussi au catalogue mobile, qui n'a
>   pas cet écran.
> - **Le mobile reste en l'état** : la bibliothèque y est absente, la création reste web et coach
>   (*Tranché en #20*).

> **Tranché en [#718](https://github.com/Cimavia/cimavia/issues/718)** (l'exercice ne porte plus que
> son contenu et ses métriques suggérées). Ce qui suit a été tranché en route.
>
> - **Un trou accepté sur `main`, entre #718 et #719** : le web n'envoie plus `blocks`, et l'ancien
>   constructeur de séance lit la forme d'un exercice dans ses blocs. Un exercice NEUF ne s'y dose
>   donc plus, tant que le constructeur par blocs (#719) n'est pas livré. La preview ne le voit pas :
>   l'épic se promeut d'un bloc, #715 à #723 ensemble. L'API accepte `blocks` jusqu'à #723, et un
>   exercice existant garde les siens.
> - **Les métriques suggérées sont une liste ordonnée, sans valeur** : 12 au plus (`GRID_MAX_METRICS`,
>   une par colonne qu'elles préremplissent), jamais deux fois la même — même clé du catalogue, ou
>   même métrique du Coach (`suggestedMetricIdentity`). Aucune est un état valide. « Dupliquer en
>   variante » ne les reçoit pas du client : la variante reprend celles de la source.
> - **Une métrique suggérée du catalogue porte son unité**, choisie dans le constructeur parmi celles
>   qu'elle admet (`UnitChoice`, partagé avec la grille) : « par côté », « lest » ne se devinent pas
>   quand le bloc préremplit sa colonne. L'aperçu la lit avec la métrique (« Charge · kg »).
> - **Le catalogue ne contrôle que les citations nouvelles**, comme pour les blocs (#716) : une
>   métrique suggérée maison supprimée depuis reste citée, et l'exercice s'enregistre encore (EX-2).
> - **Une copie adopte les métriques maison suggérées** (`adoptMetrics`), en variante comme en copie
>   figée (#609). Deux métriques de la source peuvent devenir la même chez l'acteur : la copie n'en
>   garde que la première (`remapSuggestedMetrics`), sans quoi elle violerait son propre schéma.
> - **`StructureSection` part dès #718, pas avec #723**, et avec elle `BlockTypePicker`,
>   `BlockIssues`, `CollapsedColumns`, `createBlock` et leurs clés : plus rien ne les appelait.
>   `BlockBandeau` et `BlockGrid` restent, pour l'ancien constructeur de séance.
> - **`MetricPicker` choisit une liste de métriques, plus un bloc** (`minMetrics`, `create`), pour
>   resservir au bloc de séance (#719). Il ne touche plus aux valeurs : un appelant dont les lignes
>   portent des valeurs retire lui-même celles d'une colonne retirée.
> - **L'aperçu montre les métriques en puces**, et plus la grille : un exercice repris par #716
>   n'y montre plus son ancien dosage.
> - **Le mobile reste en l'état** : il ne crée ni ne modifie d'exercice (*Tranché en #20*).

> **Tranché en [#719](https://github.com/Cimavia/cimavia/issues/719)** (le constructeur de
> séance-type par blocs, web seul). Ce qui suit a été tranché en route.
>
> - **Le constructeur n'écrit plus que des blocs** : il ferme le trou laissé par #718. Les gestes
>   de composition sont des fonctions pures de `@cmv/shared` (`session-composition.util`), que le
>   brouillon applique ; #720 et #721 les reprendront pour la séance planifiée.
> - **Partent avec l'ancien constructeur** : « Dupliquer en variante », « Recharger » et « Tout
>   réinitialiser », avec `useSessionDraft`, `CompositionCard` et `SessionPreview`. La route de
>   rechargement de l'API reste jusqu'à #723. `SessionBlockGrid` et `BlockBandeau` restent, pour
>   `DosageEditor` (séance planifiée, #721).
> - **Un exercice ajouté arrive sans ligne** : toutes ses lignes sont des fantômes de la dernière,
>   jusqu'à `gridRowLimit`. Une ligne AU-DELÀ des tours — après un changement de structure ou de
>   tours — reste dans le brouillon, signalée et modifiable, et n'est coupée qu'à l'enregistrement.
>   Le récapitulatif d'un changement de structure est cet avertissement vivant, pas une boîte de
>   confirmation.
> - **Retirer une colonne retire ses valeurs** (la règle que #715 renvoyait à l'éditeur), depuis
>   l'en-tête comme depuis le choix des métriques.
> - **« Remplacer » prend les métriques suggérées du nouvel exercice**, sous une clé neuve : une
>   colonne de même mesure (métrique du catalogue, ou même métrique maison) garde son unité et ses
>   valeurs, les autres partent avec les leurs. Le nombre de lignes et la note restent. **Déplacer le dernier
>   exercice d'un bloc supprime le bloc** ; le RETIRER laisse un bloc vide, que l'enregistrement
>   refuse (`block.issue.empty`) : le Coach choisit s'il le remplit ou le supprime. « Sortir en bloc
>   à part » crée le bloc juste après, mêmes réglages, sans libellé ; « Dupliquer le bloc » recopie
>   son libellé, et ses exercices prennent des clés neuves.
> - **Changer de structure garde la consigne que le Coach a écrite**, et remplace celle que le bloc
>   tient de la structure quittée — la consigne que cette structure porte encore. Le bloc ne garde
>   pas de copie de sa consigne d'origine : une structure retouchée ou illisible depuis laisse la
>   consigne en place. « Revenir à … » est fermé quand les réglages copiés seraient refusés
>   (`roundsError`). « Enregistrer comme structure »
>   s'ouvre dans un panneau, puis le bloc prend la structure créée pour origine.
> - **Le bandeau du bloc ne fait que lire** : tout se règle dans le panneau du bloc. Un bloc d'un
>   seul exercice tient en une carte, aux menus réunis.
> - **Un bloc se désigne par un CHIFFRE encadré, ses exercices par 1.1, 1.2** (`blockNumbers`,
>   `exerciseCodes`), à rebours des lettres de la maquette v2 : la bordure distingue le numéro du
>   nom qui le suit. Un bloc à libellé n'a ni numéro ni codes.
> - **Chaque bloc et chaque exercice se replie** par son chevron ; « Tout replier » replie les
>   blocs, « Tout déplier » rouvre tout. Ce qui arrive est déplié. Replié, un bloc garde son en-tête,
>   la phrase de ses réglages et la liste de ses exercices (`seance_bloc_replie`) ; un exercice, son
>   en-tête. Le repli n'est pas enregistré.
> - **Les quatre ajouts sont le même bouton**, le `secondary` ordinaire, à rebours des tuiles
>   pointillées pleine largeur de la maquette v2. Celui d'un bloc, vide compris, dit le code que
>   l'exercice prendra et reçoit aussi le dépôt d'un exercice glissé. Les chevrons de repli sont à
>   droite de l'en-tête, après le menu.
> - **Glisser un exercice le pose à la place d'un autre, ou en fin de bloc** ; le sortir en bloc à
>   part passe par le menu seulement.
> - **« Remplacer » ne propose pas de créer l'exercice manquant** (#303) : l'exercice créé revient
>   ajouté au bloc, la route ne sait pas dire lequel il remplacerait.
> - **L'aperçu athlète lit les grilles taillées à leurs tours**, comme elles partiront : une ligne
>   au-delà ne s'y montre pas.
> - **Une séance d'un autre Coach n'offre pas son catalogue de métriques maison** (`pickable` nul) :
>   il ne se lit pas d'ici. Créer un exercice manquant (#303) depuis un bloc rapporte son rang
>   (`block`). L'enregistrement qui précède la création laisse de côté le bloc vide d'où elle part
>   (tout autre bloc vide la retient) : l'exercice revient dans un bloc neuf de la même structure
>   (`structure`), au même rang — sans le libellé ni les réglages retouchés du bloc vide, que rien
>   n'a enregistrés. Annuler la création perd ce bloc vide : limite connue.
> - **Une métrique maison suggérée mais supprimée depuis ne devient pas une colonne** : l'ajout et
>   le remplacement ne gardent que celles que l'exercice résout encore (`customMetrics`, EX-2). Une
>   grille que l'API refuse quand même désigne son exercice (`#/blocks/i/exercises/j/grid`) : la
>   carte passe au rouge, et le message dit « 1.2 Titre », pas un identifiant.
> - **Une séance encore composée exercice par exercice (BL-1) ne s'enregistre pas ici** : le
>   constructeur ne sait pas la reprendre, et l'enregistrer effacerait ses exercices.

> **Tranché en [#720](https://github.com/Cimavia/cimavia/issues/720)** (composer une séance
> planifiée pour les semaines choisies, web seul). Ce qui suit a été tranché en route.
>
> - **Aucun lien n'est stocké entre les semaines.** Les copies d'une séance planifiée sont celles
>   du même Plan qui citent la même séance-type (la séance seule quand elle n'en cite aucune). Un
>   ajout ou un remplaçant porte la MÊME clé dans chaque copie : c'est par elle que la fenêtre sait
>   où il est déjà, et qu'on l'étend ou l'annule.
> - **Chaque geste s'écrit tout de suite**, à « Valider », sur toutes les copies cochées, dans une
>   seule transaction et sous la version de chacune (#604) — une notification par geste si le Plan
>   est diffusé. Titre, consignes et jour restent avec « Enregistrer » : `PUT` sans `exercises`
>   laisse la composition intacte. Le panneau adopte la version que le geste renvoie, sans quoi
>   « Enregistrer » se ferait refuser sur sa propre composition — seulement quand le geste est
>   parti de la version que la saisie cite : sinon il absorberait l'écriture d'un autre Coach.
> - **Une semaine où le changement ne s'appliquerait pas est grisée, avec sa raison**
>   (`CompositionRefusal`), et garde son état. Le serveur rejuge chaque copie avec la même fonction
>   pure (`appliedEdit`, `revertedEdit`) : une copie qui refuse fait échouer tout le geste (400,
>   rien d'écrit).
> - **Rendre un exercice de la séance-type le recopie depuis la bibliothèque**, au rang de la
>   référence, avec la grille de la référence. Sa source disparue, la semaine se grise
>   (`NOT_IN_LIBRARY`).
> - **Une semaine débriefée ne se compose plus** (`DEBRIEFED`), quel que soit le changement :
>   récrire sa composition emporterait ce que l'athlète y a coché, comme sa suppression (#313).
> - **L'ouverture de #605 ne vaut que pour ce que la séance-type cite déjà.** Un exercice privé
>   qu'elle cite se REND (revenir à la séance-type, tout réinitialiser) ; le placer comme nouvel
>   ajout ou remplaçant exige de le lire soi-même (`NOT_IN_LIBRARY`).
> - **La bibliothèque du panneau ne compte que les exercices que le Coach lit.** Un exercice privé
>   qu'une séance-type partagée cite (#605) grise donc à tort une semaine ; le serveur, lui,
>   l'accepte. Limite connue.
> - **Le panneau ne crée plus de séance sans séance-type** : elle n'aurait aucun bloc à composer.
>   L'API garde la création sans modèle (des séances et des e2e en dépendent) jusqu'à #723.
> - **Une séance planifiée sans bloc garde l'éditeur à plat** (#518) : le panneau ne sait pas la
>   reprendre par blocs.
> - **La grille et la liste des séances disent « blocs · exercices »** (`compositionSummary`),
>   les exercices seuls pour une séance sans bloc : le résumé planifié porte `blockCount`.

> **Tranché en [#721](https://github.com/Cimavia/cimavia/issues/721)** (doser une séance
> planifiée, semaine par semaine) :
> - **« Enregistrer », pas d'écriture au fil de la saisie** : une requête
>   (`POST /scheduled-sessions/:id/values`) et une notification pour toutes les semaines
>   changées. Chaque copie cite sa version (#604) ; une seule périmée, et rien ne s'écrit (409).
>   La sortie se garde comme dans les constructeurs (#682).
> - **Une semaine débriefée se lit, ne se dose pas** : sa colonne est fermée, et le serveur la
>   refuse (`DEBRIEFED`), comme la composition.
> - **Dosage ne change que des valeurs** : mêmes blocs, mêmes exercices, mêmes colonnes — ids
>   compris —, sinon 400. La forme des réglages reste verrouillée (`assertLocked`, partagé avec
>   la composition), et chaque cellule se valide contre les métriques que sa ligne a figées. Une
>   colonne maison sans définition (EX-2) ne bloque pas la copie et ne reçoit rien de neuf : une
>   ligne gardée garde sa valeur, une série ajoutée ne reprend qu'une valeur que la colonne avait
>   déjà, et une ligne retirée emporte la sienne.
> - **L'écart se calcule, il ne s'écrit pas** : la référence est le `baseline` de chaque copie, et
>   aucun marqueur d'ajustement n'est stocké au niveau du bloc. « Revenir à la séance-type » rend
>   les valeurs seules ; la composition ne bouge pas.
> - **Hors périmètre** : la progression et la réinitialisation d'une ligne (#724).
> - **« Dosage » s'ouvre de l'en-tête du cycle**, en Lecture comprise, et règle une séance-type à
>   la fois : un sélecteur en tête de page (`?type=`, la première du cycle sans lui), aucune
>   colonne mise en avant. Le bouton ne se montre pas sans séance par blocs : une séance sans bloc
>   (BL-1) garde son éditeur à plat. Retour au cycle par « ← Retour au cycle », pas de légende.
> - **Des tours trop courts pour le bloc ne partent pas** : le bandeau dit la semaine et le bloc,
>   et « Enregistrer » reste fermé tant qu'il en reste.
> - **La phrase du bloc suit les semaines** : celle de la séance-type tant que chaque semaine la
>   fait, une par semaine, sur ses propres valeurs, dès que l'une en change. **Un mot par bloc**
>   (arbitrage de Kylian) : « Séries » et « Repos entre séries » seulement si le bloc n'a qu'un
>   exercice dans la séance-type ET dans chaque semaine, sinon « tours » partout — lignes, saisie
>   et phrases, même celle d'une semaine restée seule, qui diffère alors de ce que lit l'athlète.
>   `settingsPhrase` en prend le choix en paramètre.
> - **Un exercice retiré partout n'a pas de ligne** ; un ajout ou un remplaçant se lit en fin de
>   bloc, hachuré hors des semaines qui le portent.
> - **Les copies portent le titre et les métriques figées de chaque ligne** (`exercises`) : le
>   tableau se lit sans relire le détail de chaque semaine.
> - **« Composer cette séance » rouvre le cycle par `?session=`**, retiré une fois lu. Dosage est
>   une route sœur du builder (`plans.$planId_.dosage`), pas un enfant : le builder ne devient pas
>   un layout.
> - **La bulle de la maquette est fusionnée dans la saisie** : la fenêtre d'une cellule cite la
>   valeur de la séance-type et offre d'y revenir.

> **Tranché en [#722](https://github.com/Cimavia/cimavia/issues/722)** (lire et suivre sa séance
> par blocs, mobile et web) :
> - **Une seule PR** pour les deux surfaces et l'API (arbitrage de Kylian).
> - **Le chrono ne coche rien** (arbitrage de Kylian) : il aide, l'Athlete coche lui-même dans
>   « Mon suivi », à l'avance, pendant ou après. Rien de ce qu'il mesure n'est enregistré à
>   l'arrêt. Il garde la vibration et les notifications du chrono d'exercice (`timelineAlerts`,
>   partagé) ; un exercice sans durée attend « J'ai fini ».
> - **Les temps du chrono viennent de la structure ET de la grille**, dans la lignée de « le repos
>   par ligne passe par une COLONNE » : un bloc chronométré par sa structure (bip, effort/repos,
>   autant que possible, limite) garde son chrono ; un bloc fait à son rythme lit la grille ligne
>   par ligne — « Repos entre séries » après son exercice, « Repos entre tours » en fin de tour,
>   avant le repos de la structure, et une durée d'effort fait de l'exercice un compte à rebours
>   (`blockRun`). Sans aucune durée nulle part, pas de chrono.
> - **Pas de chrono sur le web** (arbitrage de Kylian, écart à la frame 8) : le web lit et coche
>   seulement. « Mon suivi » s'y ouvre dans le rail, pour le bloc choisi par son bouton ou par le
>   sommaire.
> - **Le bloc se repère par son chiffre encadré, ses exercices par un code `1.1`** plutôt que par
>   des lettres ; un bloc à libellé se lit par son libellé, sans code (`blockNumbers`,
>   `exerciseCodes`).
> - **Une séance planifiée sans bloc garde l'ancienne lecture** (BL-1) jusqu'à #723 : la
>   séance se lit par blocs dès qu'elle en porte un.
> - **Le débrief compte une ligne une seule fois** : `trackedExercises` ne lit plus que les lignes
>   sans bloc, et le suivi par bloc part dans `trackedBlocks` — la matière des cases et du
>   décompte, que chaque app rend dans sa langue. L'API **refuse** (400) un suivi par exercice qui
>   cite un exercice de bloc : écrit, il ne se relirait jamais — la perte silencieuse de #311.
> - **Le suivi par bloc se garde en local sous sa propre clé** (`cimavia-block-tracking:`), à côté
>   de l'ancien : les deux modèles cohabitent sans se mêler. Il part avec le débrief, filtré des
>   blocs retirés (`blockTrackingOfSession`), et le local ne s'efface que s'il n'a pas bougé
>   pendant l'envoi (#499). Les deux modèles partagent un socle de stockage par surface
>   (`useStoredTracking`). Décocher la dernière case rend le bloc NON SUIVI (`null`), et le local ne
>   se dit modifié que sur ce qui partirait (`sameBlockTracking`) : un bloc ajouté par le Coach ne
>   rouvre pas « Enregistrer ».
> - **Les rangées « Série 1 », « Tour 2 » ont leur phrase pour clé React** (`phraseId`), jamais
>   leur texte traduit, qui peut se répéter.

> **Tranché en [#374](https://github.com/Cimavia/cimavia/issues/374)** (« autorise les
> notifications » affiché à qui les a autorisées) : `useTimerNotification` rend `armed` sur trois
> valeurs, et le chrono n'avertit que sur `false`.
> - **`null` = rien à programmer** — pause, étape qui attend « J'ai fini », échéance à moins d'une
>   seconde (`secondsUntil`) — **ou l'OS n'a pas encore répondu**. C'est ce dernier cas qui
>   faisait clignoter l'avertissement à chaque repos enchaîné après une série : `armed` restait
>   faux le temps de la programmation.
> - **`false` couvre le refus ET la panne**, là où l'issue le réservait au refus :
>   `scheduleTimerEnd` rend `null` dans les deux cas, et le minuteur ne sonnera pas plus dans l'un
>   que dans l'autre. Les distinguer demanderait un second message, pour une panne qu'aucun retour
>   n'a montrée.
> - **Le masquage sur l'étape qui attend disparaît de l'écran** : il cachait le symptôme sans
>   toucher la cause, et la pause y échappait.

> **Tranché en [#723](https://github.com/Cimavia/cimavia/issues/723)** (retrait de l'ancien
> modèle d'exercice structuré : la phase *contract* de l'épic) :
> - **La migration garde, elle ne rejoue pas** (amende BL-1, qui annonçait un rejeu de la
>   reprise). `20261101120000_retrait_ancien_modele` compte les lignes encore sans bloc et
>   s'arrête si elle en trouve (`RAISE`), en nommant la reprise à rejouer. Rejouer en silence
>   aurait caché qu'une écriture de l'ancien modèle est passée après la reprise. Le rejeu reste
>   possible à la main : la reprise est rejouable.
> - **L'e2e de la reprise part** (`session-blocks-reprise.ts`) : il relit des colonnes que le
>   *contract* retire, et ne peut plus monter son jeu de départ. La reprise reste couverte par son
>   historique, et la garde par la migration elle-même.
> - **Restent** `ScheduledSessionExercise.customMetrics`, parce que la grille en cite les
>   définitions et que la séance planifiée ne lit pas la bibliothèque, et `Exercise.description`
>   (EX-1, un *contract* à part, fait en #954). Le placement dans un bloc devient `NOT NULL`. Les CHECK de
>   placement font place à une seule règle, `scheduled_session_exercise_replaces_key` : un
>   remplaçant, et lui seul, cite la clé qu'il remplace.
> - **Une séance planifiée naît d'une séance-type**, sans exercice ni surcharge de titre ou de
>   notes : elle en copie titre, notes et blocs. Son `PUT` ne touche plus que titre, notes et date.
>   La composition et les valeurs passent par leurs gestes (#720, #721).
> - **`createSession` part avec des blocs vides** (`[]`) : une séance-type peut naître vide et se
>   composer ensuite. `updateSession` exige `blocks`, car omis il viderait la séance.
> - **Une séance planifiée tirée d'une séance-type vide le reste** : le nombre de blocs est
>   verrouillé au niveau planifié, et revenir à l'origine rend ce qui a été reçu (`baseline`), pas
>   la séance-type du moment. Le panneau le dit et renvoie à la bibliothèque : on y compose la
>   séance-type, puis on la planifie de nouveau. Déverrouiller l'ajout d'un bloc ici aurait ouvert
>   une composition sans origine, ce que le verrou planifié existe pour empêcher. Refuser une
>   séance-type vide, lui, aurait contredit #276 (une séance sans exercice est légitime).
> - **Le `PUT` d'une séance planifiée ne relit plus la séance entière** : il ne lit que les
>   colonnes qu'il édite, et sa réponse se relit dans la transaction. La composition ne s'écrit
>   plus par lui, son ancien chargement complet ne servait plus à rien.
> - **Aucune compatibilité pour les anciennes builds mobiles** : un débrief qui envoie encore
>   `tracking` (le suivi par exercice) est refusé (400). Le stockage local `cimavia-tracking:*`
>   n'est plus lu, et se purge au démarrage, sur mobile (avec le drapeau
>   `cimavia-tracking-hint-seen`) comme sur web : sans ça, ses entrées restaient sur l'appareil
>   pour toujours, faute de lecteur.
> - **Le chronomètre d'exercice mobile part** avec l'ancien modèle (`TimerOverlay`, `RunnerBody`,
>   `RestBanner`, `useSegmentRunner`, `useTrackingHint` et l'astuce « Coche au fur et à mesure ») :
>   le chrono par bloc (#722) le remplace.
> - **Une variante ne grave plus de dosage** : dupliquer un exercice ne prend que `{ title }`.
> - **Le sélecteur de bibliothèque gagne une colonne « Métriques »** : ce que l'exercice suggère,
>   là où il montrait un résumé de dosage. Le marqueur d'ajustement n'est plus que le carré du
>   niveau planifié (`AdjustmentMarker`).
> - **Renommages** : `BlockValidationIssue` devient `GridValueIssue`, `BLOCK_MAX_METRICS`
>   devient `GRID_MAX_METRICS`, et `remapCustomMetrics` prend une seule grille.
>   `withMaterializedSeries` est borné par `GRID_MAX_ROWS`.
> - **Les e2e de l'ancien modèle partent avec lui** : « Dosage à trois niveaux (#164) »,
>   « Dosage au niveau planifié (#518) », et ceux qui composaient par exercice dans les
>   planifications, le partage, le débrief (identifiants de ligne #311, exercice ajouté ou
>   dupliqué, plafond d'exercices) et la bibliothèque (« grave le dosage », EX-2 sur `blocks`).
>   Ce qu'ils gardaient d'isolation est repris sur des séances par blocs.

> **Tranché en [#724](https://github.com/Cimavia/cimavia/issues/724)** (« Progression… » dans
> Dosage) :
> - **Le pas prend le type de sa ligne, et `stepError` disparaît** (écart à l'issue et à la frame
>   3 bis) : dans la maquette, une valeur est une chaîne qui porte son unité (« 60 kg »), d'où
>   « Le pas doit être en kg ». Dans le modèle, l'unité est celle de la COLONNE et la valeur est
>   typée. Le champ du pas est donc un nombre suivi de l'unité de la colonne, une durée (« 15 s »,
>   « 1:30 ») ou un nombre de paliers : un pas dans une autre unité ne se saisit pas.
> - **Un menu ⋯ par ligne** (« Progression… », « Réinitialiser »), comme l'issue le dit, et non les
>   deux liens de la maquette. Il n'existe pas en Lecture. L'en-tête de ligne se nomme par son
>   libellé seul (`aria-labelledby`) : le menu n'en fait pas partie.
> - **Une semaine débriefée relance** (arbitrage de Kylian) : elle garde sa valeur, et la suivante
>   en repart. Elle peut servir de départ. La décharge, elle, est sautée : la suite repart de la
>   dernière semaine active.
> - **Les cotations progressent par paliers** (arbitrage de Kylian), et butent sur le premier ou le
>   dernier, comme le remplissage de colonne. Le texte ne progresse pas : l'entrée est grisée.
> - **Ajouter ou Retirer** (arbitrage de Kylian) : le pas est toujours positif, son sens se choisit.
>   Il est entier pour des tours, des secondes ou des paliers.
> - **Les bornes arrêtent la valeur** : 1 à 99 tours, 1 s à 3 h pour une durée de réglage, 0 au
>   moins pour une durée d'exercice. Un nombre d'exercice n'a pas de plancher — un lest négatif
>   est une assistance, une pente peut descendre — et l'aperçu montre tout avant « Appliquer ».
> - **Série par série** : une semaine qui a une série de plus la tire de la dernière de la semaine
>   d'avant. Une série vide la semaine d'avant n'écrase rien : la semaine garde la sienne, et la
>   suivante en repart.
> - **L'aperçu dit ce qu'« Appliquer » remplace** (« Remplace 2 valeurs ajustées (S2, S5) »), comme
>   la frame 3 bis, que l'issue ne citait pas. « Appliquer » écrit le brouillon ; « Enregistrer »
>   envoie, comme toute saisie de Dosage (#721). Le pas n'est enregistré nulle part.
> - **« Réinitialiser » rend à chaque semaine les valeurs de SA séance-type reçue** (`baseline`),
>   décharge comprise. Une semaine débriefée ne bouge pas, un ajout ou un remplaçant non plus.

> **Tranché en [#744](https://github.com/Cimavia/cimavia/issues/744)** (retirer un bloc d'une
> séance planifiée pour les semaines choisies) :
> - **Un bloc vide est un bloc retiré** (arbitrage de Kylian, écart à l'issue, qui prévoyait un
>   état stocké) : aucune colonne, aucune migration (`isRemovedBlock`). Un bloc de séance-type a
>   toujours un exercice au moins, la reprise de #716 n'en a créé aucun vide, et aucune cascade ne
>   vide un bloc planifié. Seul un retrait le vide donc. Le bloc garde sa place : les blocs se
>   répondent par leur rang, et le verrou planifié (`plannedLockIssues`) en fige toujours le nombre.
> - **Retirer le dernier exercice retire le bloc**, semaine par semaine : le refus `LAST_EXERCISE`
>   de #720 disparaît, et la fenêtre dit quelle semaine perdrait son bloc (`removesBlock`). Deux
>   refus le remplacent : `LAST_BLOCK`, car la séance garderait au moins un bloc (arbitrage de
>   Kylian), et `BLOCK_REMOVED`, car un exercice ne se change pas dans un bloc retiré. Il faut
>   d'abord rendre le bloc.
> - **Un bloc retiré reprend aussitôt les réglages reçus** (`baseline`) : il n'a qu'un état
>   possible, et ne se dose pas. Dosage ferme ses cases (`BLOCK_REMOVED`), le serveur refuse d'en
>   changer les réglages, et sa phrase comme le choix « séries » ou « tours » l'ignorent. « Revenir
>   à la séance-type » rend tous les exercices reçus, recopiés depuis la bibliothèque comme pour
>   un exercice (#720). Celui que la bibliothèque n'a plus reste retiré, barré à sa place : le bloc
>   ne reste pas bloqué pour lui, puisque rien ne s'y change tant qu'il est retiré. « Tout
>   réinitialiser » reste entier, et refuse la copie (`NOT_IN_LIBRARY`) comme pour un exercice.
> - **Défaire le dernier ajout d'un bloc qui n'a plus que lui le retire** : « Revenir à la
>   séance-type » sur la carte ne passe pas par la fenêtre, il se confirme donc en le disant.
> - **Un bloc retiré compte pour un changement**, pas pour autant d'exercices retirés.
> - **L'athlète ne le voit pas** : l'API le filtre de la séance lue, de `blockCount` dans la
>   grille et du débrief. Un suivi qui le cite est refusé (400), comme un bloc absent. Le mobile
>   ne change donc pas, y compris ses anciennes versions installées. Les copies du panneau
>   (`/copies`) le gardent à son rang, car le panneau et Dosage le montrent. Les blocs suivants se
>   renumérotent dans ce que lit l'athlète (le bloc 3 devient le 2), donc aussi dans son débrief tel
>   que le Coach le relit ; le panneau et Dosage gardent le rang. Limite connue : des coches restées
>   en local sur un bloc retiré depuis font refuser le débrief tant que la séance n'est pas relue,
>   comme pour un exercice retiré (#722).
> - **Copier une semaine copie aussi le bloc retiré**, sans code de plus : la copie reprend les
>   blocs tels qu'ils sont.

> **Tranché en [#519](https://github.com/Cimavia/cimavia/issues/519)** (les pastilles de chrono) :
> **une durée isolée ne se lance plus d'un tap.** La règle « toute durée affichée est lançable,
> le chiffre EST le bouton » (`docs/maquettes/README.md`, volet exécution, point 1) est
> remplacée : un bloc se lance en entier, par « Lancer le chrono » (#722). Ses pastilles
> répétaient la phrase et la grille, et annonçaient l'effort de la première ligne comme celui du
> bloc. Le code avait déjà disparu avec `ExerciseCard` (#723) : #519 ne corrige que la règle écrite.

## Post-MVP — Protocole d'un lien joint ([#324](https://github.com/Cimavia/cimavia/issues/324))

> **Tranché en [#324](https://github.com/Cimavia/cimavia/issues/324)** (le protocole se garde à
> l'ÉCRITURE, pas à l'affichage) : un document `LINK` passe par `linkHrefSchema`, comme le lien de
> la consigne — `http` et `https` seuls. Le rattachement est son unique entrée : la copie et le gel
> d'un exercice reprennent une ligne déjà validée. Ni l'aperçu web ni `openDocument` côté mobile ne
> revérifient donc l'URL. Ce qui était en base avant le correctif a été contrôlé par une requête
> sur la preview (`url !~* '^https?://'`, aucune ligne). Un nouvel écrivain de `exercise_document`
> (import, migration de données) passe par le même schéma, ou rouvre la question.

## Post-MVP — Lien posé sans le bouton dans la consigne ([#329](https://github.com/Cimavia/cimavia/issues/329))

> **Tranché en [#329](https://github.com/Cimavia/cimavia/issues/329)** (seul un `http(s)://` écrit
> en entier devient un lien de lui-même) : la saisie, le collage et le collage sur une sélection
> posent un lien seulement si le texte reconnu passe `linkHrefSchema`. TipTap ne donne à ses filtres
> (`isAllowedUri`, `shouldAutoLink`) que ce TEXTE, pas le `href` qu'il en déduit : une adresse
> e-mail reste donc du texte, mais « cimavia.fr » ou « www.cimavia.fr » aussi, alors que le
> `http://` qu'il y aurait ajouté passait le schéma. Les rattraper demanderait de refaire la
> reconnaissance de linkify à côté de TipTap, pour un gain faible : le bouton « lien » reste là
> pour eux. La conversion (`toInlineNode`) jette en plus tout `href` refusé, texte gardé — le
> dernier rempart avant l'API, qui refuse sinon l'exercice entier.

## Post-MVP — Sous-liste et saut de ligne dans la consigne ([#328](https://github.com/Cimavia/cimavia/issues/328))

> **Tranché en [#328](https://github.com/Cimavia/cimavia/issues/328)** (neutralisés à la saisie,
> pas portés dans le modèle) : l'éditeur laissait faire une sous-liste (Tab) et un saut de ligne
> (Maj+Entrée) que `richDocumentSchema` ne porte pas — la conversion les jetait, le coach voyait
> son texte disparaître ou se coller à l'enregistrement. Porter la sous-liste aurait défait une
> décision du schéma (« les blocs ne s'imbriquent pas », rendu trivial web et mobile), pour un geste
> que l'éditeur offrait par défaut, pas par choix.
>
> - **Un élément de liste = un paragraphe**, dans le schéma de l'éditeur (`ListItemExtension`) et
>   non par le seul retrait du raccourci : Tab sous une liste et le collage passaient aussi. Tab
>   sort donc du champ ; une liste imbriquée collée est remise à plat, en listes voisines.
> - **Maj+Entrée vaut Entrée** plutôt que rien : nouveau paragraphe, nouvel élément, nouvel encadré.
>   Un `<br>` collé devient une espace.
> - **Effacer à la jonction d'une liste et du bloc suivant joint leurs textes** (`ListJoinExtension`) :
>   sans ça, ProseMirror enveloppait le bloc dans un nouvel élément, que Backspace ressortait aussitôt.
>
> La sous-liste reste possible un jour : ce sera une issue produit, avec son rendu des deux côtés.
