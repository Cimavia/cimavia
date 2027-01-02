import { type CatalogParams, renderText } from "./util/text-catalog.util";

/**
 * Les messages que nos schémas Zod écrivent eux-mêmes (#936) : ceux qu'un `.refine` ou un `regex`
 * donne à son refus, et que l'API rend dans la langue de la requête. Aucune app ne les affiche
 * d'elle-même : leur anglais vit donc côté API (`problem/locale/schema.en.ts`), hors des bundles,
 * et une clé qu'il n'aurait pas n'y compile pas. Ceux que Zod donne par défaut s'y traduisent aussi
 * (`zod-issue-message.ts`).
 */
const MESSAGES = {
  "access.citedTwice": "Un élément ne peut pas être cité deux fois.",
  "access.coachCitedTwice": "Un Coach ne peut pas être cité deux fois.",
  "access.companyCitedTwice": "Une entreprise ne peut pas être citée deux fois.",
  "access.noChange": "Aucun changement à appliquer.",
  "block.onePerNeedsSlots":
    "« Un seul par… » demande au moins autant de bips ou d'intervalles que d'exercices.",
  "block.oneSource":
    "Un bloc vient d'une structure prête ou d'une structure du Coach, pas des deux.",
  "block.tooManyRows": "La grille a plus de lignes que l'exercice n'a de tours ou de passages.",
  "capability.atLeastOne": "au moins une capacité requise",
  "composition.newKey": "Un remplaçant prend une clé neuve.",
  "composition.noSource": "Un exercice sans source ne s'applique nulle part.",
  "composition.noTarget": "Le changement ne vise aucune séance.",
  "document.linkProtocol": "Un lien doit être en http ou https.",
  "document.tooLong": ({ max }: { max: number }) =>
    `Le texte du document dépasse ${max} caractères.`,
  "exercise.duplicateMetric": "Un exercice ne peut pas suggérer deux fois la même métrique.",
  "exercise.duplicateTag": "Un exercice ne peut pas porter deux fois le même tag.",
  "exercise.imageFormat": "Une image de consigne doit être au format PNG, JPEG ou WebP.",
  "grid.duplicateColumn": "Deux colonnes ne peuvent pas partager le même identifiant.",
  "grid.duplicateRow": "Deux lignes ne peuvent pas partager le même identifiant.",
  "grid.invalidValue": "Cette valeur ne convient pas à sa colonne.",
  "grid.unknownMetric": "Cette colonne référence une métrique introuvable.",
  "grid.valueWithoutColumn": "Une ligne porte une valeur pour une colonne inexistante.",
  "invoice.period": "Période attendue au format YYYY-MM",
  "message.participantOnce": "Un participant ne se nomme qu'une fois",
  "metric.distinctSteps": "Les paliers d'une échelle doivent être distincts.",
  "metric.durationMax": "Une durée ne peut pas dépasser 24 h.",
  "metric.scaleNeedsSteps": "Une métrique d'échelle exige des paliers, et elle seule.",
  "metric.unit": "Cette unité n'est pas admise par la métrique.",
  "metric.unknownStep": "Ce palier n'appartient pas à l'échelle de la colonne.",
  "page.beforeOrSince": "before et since s'excluent",
  "plan.startsOnMonday": "La date de début doit être un lundi",
  "push.invalidSecret": "Secret d'installation invalide",
  "push.invalidToken": "Token de notification Expo invalide",
  "reminder.dueOrNote": "Renseigner au moins l'échéance ou la note",
  "session.citedTwice": "Une séance est citée deux fois.",
  "session.duplicateBlockId": "Deux blocs ne peuvent pas partager le même identifiant.",
  "session.duplicateExerciseKey":
    "Deux exercices d'une séance ne peuvent pas partager la même clé.",
  "session.exerciseKeptOnce":
    "Un exercice de la séance-type ne peut être gardé ou remplacé qu'une fois.",
  "session.tooManyBlocks": ({ max }: { max: number }) =>
    `Une séance ne peut pas dépasser ${max} blocs.`,
  "session.tooManyExercises": ({ max }: { max: number }) =>
    `Une séance ne peut pas dépasser ${max} exercices.`,
  "structure.lockedSetting":
    "Ce réglage est grisé par les autres réponses : il ne peut pas être choisi.",
  "structure.onePerNeedsPace": "« Un seul par… » demande un bip, ou un effort et un repos imposés.",
  "tracking.checkedTwice": "Une case ne peut être cochée qu'une fois.",
  "tracking.tooManyBlocks": ({ max }: { max: number }) =>
    `Le suivi ne peut pas citer plus de ${max} blocs.`,
} as const;

export type SchemaMessages = typeof MESSAGES;

/** Un message de schéma nommé : sa clé, et les paramètres de son texte. */
export type NamedSchemaMessage = { key: keyof SchemaMessages; params: unknown };

/** Chaque message déjà donné à un schéma, par son texte. */
const written = new Map<string, NamedSchemaMessage>();

/**
 * Le message à donner au schéma : son texte FRANÇAIS, et non sa clé. Le schéma ne sait pas qui le
 * lira, un refus de Zod ne porte qu'un message, et c'est le français que lisent les logs et les
 * tests. Sa clé se range sous ce texte, que `namedSchemaMessage` retrouve.
 */
export function schemaMessage<K extends keyof SchemaMessages>(
  key: K,
  ...params: CatalogParams<SchemaMessages[K]>
): string {
  const text = renderText(MESSAGES[key], params[0]);
  written.set(text, { key, params: params[0] });
  return text;
}

/** La clé d'un message de refus, ou `null` s'il ne vient pas de nos schémas. */
export function namedSchemaMessage(message: string): NamedSchemaMessage | null {
  return written.get(message) ?? null;
}
