import type { CatalogText } from "@cmv/shared";

/**
 * Les refus de l'API (#936), en français : il donne la forme que les autres langues suivent. Ce sont
 * aussi les phrases que lisent les logs et Sentry, quelle que soit la langue de la requête.
 */
export const fr = {
  "access.itemsNotFound": "Un ou plusieurs éléments sont introuvables",
  "access.notYourColleague":
    "Tu ne peux régler l'accès que d'un Coach de tes entreprises, autre que toi",
  "access.notYourCompany": "Tu ne peux ouvrir un accès qu'à une entreprise dont tu es membre",
  "access.ownerDeletes": "Seul le propriétaire peut supprimer cet élément",
  "access.ownerReassigns":
    "Seul le propriétaire peut confier cette planification à un autre athlète",
  "access.ownerShares": "Seul le propriétaire peut gérer les accès de cet élément",
  "access.readOnly": "Accès en lecture seule : tu ne peux pas modifier cet élément",
  "account.busy": "Ton compte vient d'être utilisé ailleurs : réessaie dans un instant",
  "account.notFound": "Compte introuvable",
  "account.outOfPurge": "Compte confirmé ou redaté : hors de la purge",
  "account.photoChanged":
    "Ta photo de profil vient d'être changée depuis un autre appareil : vérifie-la, puis réessaie si besoin",
  "account.tooManyAttempts": "Trop d'essais : réessaie plus tard",
  "account.wrongPassword": "Mot de passe incorrect",
  "athlete.notYours": "Athlète introuvable parmi les tiens",
  "athlete.unknown": "Athlète inconnu",
  "capability.activeAthletes": "Des athlètes sont encore rattachés à ce coach",
  "capability.activeCoach": "Cet athlète est encore rattaché à un coach",
  "capability.asInvalid": ({ param }: { param: string }) =>
    `${param} : « coach » ou « athlete » attendu`,
  "capability.asRequired": ({ param }: { param: string }) =>
    `${param} requis : ce compte porte les deux capacités, préciser « coach » ou « athlete »`,
  "capability.athleteOnly": "Cette action est réservée aux athlètes",
  "capability.coachOnly": "Cette action est réservée aux Coachs",
  "capability.coachOrAthleteOnly": "Cette action est réservée aux Coachs et aux athlètes",
  "capability.company": "un compte Entreprise ne coache ni ne s'entraîne",
  "capability.companyOnly": "Cette action est réservée aux comptes Entreprise",
  "company.alreadyAthlete": "Tu es déjà athlète de cette entreprise",
  "company.alreadyMember": "Tu es déjà membre de cette entreprise",
  "company.athleteAlreadyFollowed": "Cet athlète est déjà suivi par ton entreprise",
  "company.coachAlreadyMember": "Ce coach est déjà membre de ton entreprise",
  "composition.keyFromTemplate": "Un exercice nouveau prend une clé de la séance-type",
  "composition.locked": "Structure verrouillée au niveau séance planifiée",
  "composition.notACopy": ({ id }: { id: string }) =>
    `La séance ${id} n'est pas une copie de cette séance-type`,
  "composition.refused": ({ date, reason }: { date: string; reason: string }) =>
    `La séance du ${date} refuse ce changement (${reason})`,
  "conversation.notFound": "Conversation introuvable",
  "conversation.unknownParticipant": "Participant inconnu",
  "conversation.withSelf": "Tu ne peux pas ouvrir un fil avec toi-même",
  "dosage.composition": "Dosage ne change pas la composition de la séance",
  "dosage.lostMetric": "Une métrique maison sans définition ne se dose pas",
  "dosage.removedBlock": "Un bloc retiré ne se dose pas",
  "exercise.citedMeanwhile": "Une séance vient de citer cet exercice : réessaie la suppression",
  "exercise.documentNotFound": "Document introuvable",
  "exercise.foreignImage": "La consigne cite une image qui n'appartient pas à cet exercice",
  "exercise.notFound": "Exercice introuvable",
  "exercise.unknown": "Un ou plusieurs exercices sont inconnus",
  "exercise.usedInSessions": ({ count }: { count: number }) =>
    `Exercice utilisé dans ${count} séance(s) : retire-le d'abord de ces séances`,
  "feedback.mediaNotFound": "Média introuvable",
  "feedback.misfitBlocks": ({ ids }: { ids: readonly string[] }) =>
    `Le suivi coche une case que le bloc n'a pas : ${ids.join(", ")}`,
  "feedback.notFound": "Débrief introuvable",
  "feedback.photoQuota": ({ max }: { max: number }) => `Maximum ${max} photos par débrief`,
  "feedback.unknownBlocks": ({ ids }: { ids: readonly string[] }) =>
    `Le suivi cite un bloc absent de cette séance : ${ids.join(", ")}`,
  "feedback.videoQuota": ({ max }: { max: number }) => `Maximum ${max} vidéos par débrief`,
  "feedback.voiceQuota": ({ max }: { max: number }) => `Maximum ${max} notes vocales par débrief`,
  "follow.ended": "Ce suivi est terminé",
  "invitation.alreadyUsed": "Invitation déjà utilisée",
  "invitation.expired": "Invitation expirée",
  "invitation.notFound": "Invitation introuvable",
  "invitation.notFoundOrUsed": "Invitation introuvable ou déjà utilisée",
  "invitation.onlyDeclinedRemoved": "Seule une invitation refusée peut être effacée",
  "invitation.onlyPendingRevoked": "Seule une invitation en attente peut être retirée",
  "invitation.ownCoach": "Tu ne peux pas être ton propre coach",
  "invitation.revokedByCoach": "Invitation retirée par le coach",
  "invitation.revokedByCompany": "Invitation retirée par l'entreprise",
  "invoice.athleteRequired":
    "Ce cycle a une facturation saisie : affecte-le à un autre athlète plutôt que de le laisser sans destinataire",
  "invoice.cancelledIsFinal": "Facture annulée : son statut ne change plus",
  "invoice.chooseAthlete": "Choisis l'athlète de ce cycle avant d'en saisir la facturation",
  "invoice.documentBlocksAthlete":
    "Un justificatif est joint à la facturation de ce cycle : retire-le avant de changer d'athlète",
  "invoice.documentForAnotherAthlete":
    "Le justificatif joint a été préparé pour un autre athlète : retire-le ou remplace-le avant de diffuser",
  "invoice.frozen": "Cycle déjà diffusé : sa facturation est figée",
  "invoice.notFound": "Facture introuvable",
  "invoice.onlyPendingCancelled": "Seule une facture en attente de règlement peut être annulée",
  "invoice.requiredToPublish": "Renseigne la facturation avant de diffuser le cycle",
  "invoice.saveBeforeDocument": "Enregistre d'abord la facturation avant de joindre un PDF",
  "invoice.selfCoached": "Un cycle que tu t'écris à toi-même ne se facture pas",
  "message.foreignFeedback": "Débrief hors de ce fil",
  "message.foreignSession": "Séance hors de ce fil",
  "message.unknownFeedback": "Débrief inconnu",
  "message.unknownSession": "Séance inconnue",
  "metric.nameTaken": "Une métrique porte déjà ce nom",
  "metric.notFound": "Métrique introuvable",
  "metric.notInCatalog":
    "Une métrique maison citée n'existe pas dans le catalogue du propriétaire de l'exercice",
  "notification.foreignDevice": "Cet appareil est enregistré par un autre compte",
  "notification.notFound": "Notification introuvable",
  "page.unreadableCursor": "Curseur de page illisible",
  "plan.alreadyPublished": "Planification déjà diffusée",
  "plan.chooseAthlete": "Choisis l'athlète de ce cycle avant de le diffuser",
  "plan.coachNotFollowing": "Ce Coach ne suit pas l'athlète de ce cycle",
  "plan.copyOnItself": "Une semaine ne peut pas être copiée sur elle-même",
  "plan.cycleNotFound": "Cycle introuvable",
  "plan.dateOutOfCycle": ({ date }: { date: string }) =>
    `La date ${date} ne tombe dans aucune semaine du cycle`,
  "plan.dateOutOfWeek": ({ date, week }: { date: string; week: number }) =>
    `La date ${date} ne tombe pas dans la semaine ${week} du cycle`,
  "plan.foreignSession": ({ id }: { id: string }) => `La séance ${id} n'appartient pas à ce cycle`,
  "plan.neverEarlier":
    "Un cycle diffusé ne s'avance pas : il se reporte seulement, vers une date plus tardive",
  "plan.noOtherCoach": "Personne d'autre dans cette entreprise ne suit l'athlète de ce cycle",
  "plan.noWeek": "Un cycle sans semaine n'a rien à diffuser",
  "plan.notFound": "Planification introuvable",
  "plan.orderIncomplete":
    "L'ordre doit citer TOUTES les séances déjà posées ce jour-là, sans en omettre",
  "plan.publishedHeader":
    "L'en-tête d'un cycle diffusé ne se réécrit plus : son athlète s'entraîne dessus",
  "plan.publishedKeepsAthlete":
    "Le destinataire d'un cycle diffusé ne change plus : il en a déjà été prévenu",
  "plan.publishedKeepsWeeks":
    "Un cycle diffusé ne perd plus de semaine : son athlète s'entraîne dessus",
  "plan.publishedNoCopy": "Un cycle diffusé ne peut pas recevoir de copie",
  "plan.publishedNotDeleted":
    "Un cycle diffusé ne se supprime plus : sa facture est émise et son athlète s'entraîne dessus",
  "plan.sessionHasFeedback":
    "Cette séance a été débriefée par l'athlète : elle ne peut plus être supprimée, mais reste modifiable",
  "plan.sessionListedTwice": "Une séance est citée deux fois dans l'ordre demandé",
  "plan.sessionNotFound": "Séance planifiée introuvable",
  "plan.settled":
    "Une séance de ce cycle est déjà faite ou passée : il ne se reporte plus en entier",
  "plan.tooManyWeeks": ({ max }: { max: number }) =>
    `Un cycle ne peut pas dépasser ${max} semaines`,
  "plan.unknownSourceWeek": "Semaine source inconnue",
  "plan.unknownTemplate": "Séance modèle inconnue",
  "plan.weekNotFound": "Semaine introuvable",
  "plan.weeksSettled":
    "Une séance est déjà faite ou passée à partir de cette semaine : la suite ne glisse plus",
  "relation.alreadyFollowed": "Tu es déjà suivi par ce coach",
  "relation.coachedByCompanyAthlete":
    "Un athlète de cette entreprise te coache déjà, directement ou non",
  "relation.cycle": "Ce lien créerait une boucle avec tes propres athlètes",
  "relation.notFound": "Lien introuvable",
  "reminder.notFound": "Rappel introuvable",
  "reminder.targetNotFound": "Cible du rappel introuvable",
  "session.notFound": "Séance introuvable",
  "storage.foreignPath": "Ce chemin de storage n'appartient pas à ce périmètre",
  "storage.incompleteUpload": ({ received, expected }: { received: number; expected: number }) =>
    `Upload incomplet : ${received} part(s) reçue(s) sur ${expected} attendue(s)`,
  "storage.mismatch": "Le fichier envoyé ne correspond pas au type ou à la taille déclarés",
  "storage.nothingUploaded": "Aucun fichier n'a été envoyé à ce chemin de storage",
  "storage.uploadNotFound": "Upload découpé introuvable (abandonné ou expiré)",
  "structure.nameTaken": "Le Coach a déjà une structure de ce nom",
  "structure.notFound": "Structure introuvable",
  "write.stale": "Écriture fondée sur une version périmée",
} as const satisfies Record<string, CatalogText>;
