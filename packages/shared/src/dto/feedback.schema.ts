import { z } from "zod";
import type { TypesValuesOf } from "../type/generics.type";
import {
  sessionBlockTrackingInputSchema,
  sessionBlockTrackingSchema,
} from "./block-tracking.schema";
import { CURSOR_PAGE_MAX_LIMIT, cursorPageSchema, pageCursorSchema } from "./cursor-page.schema";
import {
  feedbackImageMimeTypeSchema,
  feedbackVideoMimeTypeSchema,
  MAX_FEEDBACK_PHOTO_SIZE_BYTES,
  MAX_FEEDBACK_VIDEO_DURATION_SECONDS,
  MAX_FEEDBACK_VIDEO_SIZE_BYTES,
  mediaBatchShape,
} from "./media.schema";
import { messageDtoSchema } from "./message.schema";
import { SESSION_MAX_BLOCKS } from "./session-block.schema";
import { structureSettingsSchema } from "./structure.schema";
import { uploadFileNameSchema } from "./upload.schema";

export const FEEDBACK_CONTENT_MAX_LENGTH = 5000;

// Photo / vidéo / note vocale d'un débrief. L'audio (débrief vocal, CDC §4/§5.6) a rejoint l'enum
// en P5 : l'athlète enregistre sur mobile (m4a via expo-audio), avec l'enregistreur construit pour
// la messagerie. Le flux d'upload est identique aux autres médias.
export const MediaType = {
  IMAGE: "IMAGE",
  VIDEO: "VIDEO",
  AUDIO: "AUDIO",
} as const;
export type MediaType = TypesValuesOf<typeof MediaType>;
export const mediaTypeSchema = z.enum(MediaType);

// Plafonds par débrief (CDC §6 et §10). Relevés en #156 depuis 5/3/15 : la sélection multiple a
// rendu visible que le compte, et non la taille, était ce qui gênait — un athlète débriefe une
// séance avec dix photos de ses voies. Ce qui garde le stockage prévisible reste la taille par
// fichier (ci-dessous), la vidéo étant le principal poste de coût.
// Source UNIQUE — l'API (schémas ci-dessous) et les clients (contrôle avant capture/upload) s'y
// réfèrent tous les deux.
export const MAX_FEEDBACK_PHOTOS = 20;
export const MAX_FEEDBACK_VIDEOS = 10;
export const MAX_FEEDBACK_AUDIOS = 20;
export const MAX_FEEDBACK_AUDIO_SIZE_BYTES = 100 * 1024 * 1024;
export const MAX_FEEDBACK_AUDIO_DURATION_SECONDS = 300;

// Cibles de compression CLIENT (le serveur ne transcode pas — cf. dette P4) : la photo est
// réduite à cette dimension max, la vidéo capturée à cette hauteur max.
export const FEEDBACK_PHOTO_MAX_DIMENSION_PX = 1600;
export const FEEDBACK_VIDEO_MAX_HEIGHT_PX = 720;

// Note vocale : m4a/AAC (capture native iOS/Android via expo-audio). Le débrief se débriefe sur
// mobile — pas de webm (enregistrement navigateur), contrairement à la messagerie.
export const FEEDBACK_AUDIO_MIME_TYPES = ["audio/m4a", "audio/mp4", "audio/aac"] as const;
export type FeedbackAudioMimeType = (typeof FEEDBACK_AUDIO_MIME_TYPES)[number];
export const feedbackAudioMimeTypeSchema = z.enum(FEEDBACK_AUDIO_MIME_TYPES);

// Garde de type : permet au client de filtrer un mime (string) avant l'envoi. Ses jumelles
// image/vidéo vivent dans `media.schema` — le débrief et la messagerie les partagent.
export function isAllowedFeedbackAudioMime(mimeType: string): mimeType is FeedbackAudioMimeType {
  return (FEEDBACK_AUDIO_MIME_TYPES as readonly string[]).includes(mimeType);
}

/**
 * Quota de médias par débrief, par type. Le nombre déjà attaché n'étant connu que de la base,
 * ce plafond ne peut pas être appliqué par le schéma (contrairement au mime, à la taille et à
 * la durée) : le service compte puis rejette en 409. Cette fonction reste la source unique de
 * la valeur — le client s'en sert pour désactiver le bouton d'ajout.
 */
export function maxFeedbackMediaCount(type: MediaType): number {
  if (type === MediaType.VIDEO) return MAX_FEEDBACK_VIDEOS;
  if (type === MediaType.AUDIO) return MAX_FEEDBACK_AUDIOS;
  return MAX_FEEDBACK_PHOTOS;
}

export function maxFeedbackMediaSizeBytes(type: MediaType): number {
  if (type === MediaType.VIDEO) return MAX_FEEDBACK_VIDEO_SIZE_BYTES;
  if (type === MediaType.AUDIO) return MAX_FEEDBACK_AUDIO_SIZE_BYTES;
  return MAX_FEEDBACK_PHOTO_SIZE_BYTES;
}

// ── Entrées athlète ──────────────────────────────────────────────────────────

/**
 * Le suivi d'exécution remonté AVEC le débrief (#716), bloc par bloc et rangé sous l'identifiant
 * du bloc.
 *
 * Il vit en local pendant la séance — l'athlète est souvent sans réseau en salle — et ne franchit
 * le réseau qu'à cet envoi. Une entrée absente laisse le bloc **tel quel** — non suivi s'il ne
 * l'était pas, suivi sinon ; une entrée à `null` le remet explicitement à « non suivi ». Le
 * serveur refuse un bloc que la séance n'a pas, et une case que les réglages du bloc ne donnent
 * pas (`trackingFitsBlock`).
 */
export const feedbackBlockTrackingSchema = z
  .record(z.string(), sessionBlockTrackingInputSchema.nullable())
  .refine((tracking) => Object.keys(tracking).length <= SESSION_MAX_BLOCKS, {
    message: `Le suivi ne peut pas citer plus de ${SESSION_MAX_BLOCKS} blocs.`,
  });
export type FeedbackBlockTracking = z.infer<typeof feedbackBlockTrackingSchema>;

/**
 * Débrief : un seul champ texte libre, NULLABLE — un débrief peut n'être que des photos, et
 * l'athlète peut le compléter en plusieurs fois (texte d'abord, médias plus tard, ou l'inverse).
 * Aucune règle « texte OU média » ici : elle interdirait précisément le débrief média-seul, qui
 * doit bien créer un débrief vide avant d'y rattacher le premier fichier.
 */
export const upsertSessionFeedbackSchema = z
  .object({
    content: z.string().max(FEEDBACK_CONTENT_MAX_LENGTH).nullable().optional(),
    /**
     * Absent = on ne touche à rien. Le décompte ACCOMPAGNE le ressenti, il ne le remplace pas :
     * un débrief sans texte ni média ni coche reste un débrief valable.
     */
    blockTracking: feedbackBlockTrackingSchema.optional(),
  })
  .strict();
export type UpsertSessionFeedbackInput = z.infer<typeof upsertSessionFeedbackSchema>;

// Mime, taille et durée sont contraints ICI → l'API rejette en 400 sans code dédié, et le
// client réutilise les mêmes bornes avant de lancer la capture.
export const requestFeedbackUploadUrlSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal(MediaType.IMAGE),
      fileName: uploadFileNameSchema,
      mimeType: feedbackImageMimeTypeSchema,
      size: z.number().int().positive().max(MAX_FEEDBACK_PHOTO_SIZE_BYTES),
    })
    .strict(),
  z
    .object({
      type: z.literal(MediaType.VIDEO),
      fileName: uploadFileNameSchema,
      mimeType: feedbackVideoMimeTypeSchema,
      size: z.number().int().positive().max(MAX_FEEDBACK_VIDEO_SIZE_BYTES),
      // Déclarée par le client (le serveur ne décode pas le fichier) : la borne de durée est
      // donc déclarative. La taille, elle, est vérifiée par le storage à l'upload.
      durationSeconds: z.number().int().positive().max(MAX_FEEDBACK_VIDEO_DURATION_SECONDS),
    })
    .strict(),
  z
    .object({
      type: z.literal(MediaType.AUDIO),
      fileName: uploadFileNameSchema,
      mimeType: feedbackAudioMimeTypeSchema,
      size: z.number().int().positive().max(MAX_FEEDBACK_AUDIO_SIZE_BYTES),
      durationSeconds: z.number().int().positive().max(MAX_FEEDBACK_AUDIO_DURATION_SECONDS),
    })
    .strict(),
]);
export type RequestFeedbackUploadUrlInput = z.infer<typeof requestFeedbackUploadUrlSchema>;

// Rattachement, après l'upload direct vers le storage.
export const attachFeedbackMediaSchema = z.discriminatedUnion("type", [
  z
    .object({
      ...mediaBatchShape,
      type: z.literal(MediaType.IMAGE),
      storagePath: z.string().min(1),
      fileName: uploadFileNameSchema,
      mimeType: feedbackImageMimeTypeSchema,
      size: z.number().int().positive().max(MAX_FEEDBACK_PHOTO_SIZE_BYTES),
    })
    .strict(),
  z
    .object({
      ...mediaBatchShape,
      type: z.literal(MediaType.VIDEO),
      storagePath: z.string().min(1),
      fileName: uploadFileNameSchema,
      mimeType: feedbackVideoMimeTypeSchema,
      size: z.number().int().positive().max(MAX_FEEDBACK_VIDEO_SIZE_BYTES),
      durationSeconds: z.number().int().positive().max(MAX_FEEDBACK_VIDEO_DURATION_SECONDS),
    })
    .strict(),
  z
    .object({
      ...mediaBatchShape,
      type: z.literal(MediaType.AUDIO),
      storagePath: z.string().min(1),
      fileName: uploadFileNameSchema,
      mimeType: feedbackAudioMimeTypeSchema,
      size: z.number().int().positive().max(MAX_FEEDBACK_AUDIO_SIZE_BYTES),
      durationSeconds: z.number().int().positive().max(MAX_FEEDBACK_AUDIO_DURATION_SECONDS),
    })
    .strict(),
]);
export type AttachFeedbackMediaInput = z.infer<typeof attachFeedbackMediaSchema>;

// ── DTO de sortie ────────────────────────────────────────────────────────────

export const feedbackMediaDtoSchema = z.object({
  id: z.string(),
  type: mediaTypeSchema,
  // URL GET signée, régénérée à chaque lecture (bucket privé) — jamais une URL publique.
  url: z.url(),
  fileName: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().int(),
  durationSeconds: z.number().int().nullable(),
  createdAt: z.iso.datetime(),
});
export type FeedbackMediaDto = z.infer<typeof feedbackMediaDtoSchema>;

/**
 * Le suivi d'UN bloc, tel qu'il se lit dans un débrief (#722) : de quoi refaire ses cases et son
 * décompte (`blockChecks`, `blockTally`) sans charger la séance. Le décompte est une phrase, que
 * chaque app écrit dans sa langue : le serveur en envoie la matière, pas le texte.
 */
export const trackedBlockDtoSchema = z.object({
  blockId: z.string(),
  label: z.string().nullable(),
  name: z.string(),
  settings: structureSettingsSchema,
  /** Les clés des exercices du bloc, dans l'ordre : une case désigne son exercice par elle. */
  exerciseKeys: z.array(z.string()),
  /** `null` = NON SUIVI, ce qui n'est pas « rien coché ». */
  tracking: sessionBlockTrackingSchema.nullable(),
});
export type TrackedBlockDto = z.infer<typeof trackedBlockDtoSchema>;

export const sessionFeedbackDtoSchema = z.object({
  id: z.string(),
  scheduledSessionId: z.string(),
  athleteId: z.string(),
  content: z.string().nullable(),
  // Pas de « lu » ici : le détail sert l'athlète comme le Coach, et un débrief de cycle partagé a
  // autant de lectures que de Coachs (#610). Celle du Coach courant vit dans le résumé.
  media: z.array(feedbackMediaDtoSchema),
  /**
   * Le suivi, bloc par bloc — ce que le coach voit du décompte.
   *
   * Servi avec le débrief : le coach ne charge pas la séance de son athlète pour le lire, et le
   * faire dépendre d'un second appel, sur deux surfaces, doublerait la même réponse.
   */
  trackedBlocks: z.array(trackedBlockDtoSchema),
  /**
   * Les messages rattachés à ce débrief, du plus ancien au plus récent — la conversation qu'il a
   * ouverte, lue là où elle a commencé.
   *
   * Ce ne sont PAS des messages à part : ce sont les mêmes enregistrements que la messagerie rend,
   * servis par un second chemin. Rien à copier, rien à tenir en phase — et pas de second marqueur
   * de lecture : celle du fil reste la seule (`lastReadAt` de chaque participant, #611).
   *
   * Pas de pagination : les réponses à un débrief se comptent en unités. La messagerie complète a
   * son issue de pagination (#77), qui les absorbera si le besoin apparaît.
   */
  messages: z.array(messageDtoSchema),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type SessionFeedbackDto = z.infer<typeof sessionFeedbackDtoSchema>;

// Vue coach : de quoi lister les débriefs reçus sans charger les médias (tuile dashboard,
// écran « Débriefs »). Le détail passe par la lecture du débrief de la séance.
export const coachFeedbackSummaryDtoSchema = z.object({
  id: z.string(),
  scheduledSessionId: z.string(),
  planId: z.string(),
  athleteId: z.string(),
  athleteName: z.string(),
  sessionTitle: z.string(),
  scheduledDate: z.iso.date(),
  content: z.string().nullable(),
  mediaCount: z.number().int(),
  /**
   * Quand le Coach COURANT l'a lu (#610) — C et M lisent le même débrief chacun à son heure. Repasse
   * à `null` chez tous quand l'athlète complète son débrief : « non lu » veut dire « quelque chose
   * reste à lire », pas « jamais ouvert ».
   */
  coachReadAt: z.iso.datetime().nullable(),
  /**
   * La PREMIÈRE réponse d'un Coach à ce débrief, quel que soit son fil (#610) : C voit que M a
   * répondu, et qui. La date et l'auteur seulement — le contenu reste dans le fil où il a été écrit.
   *
   * DÉRIVÉ, jamais stocké : aucune colonne à tenir cohérente, même dispositif que « en retard »
   * (`resolveInvoiceState`) et « dû » (`isReminderDue`). Distinct de `coachReadAt` : « lu » et
   * « répondu » sont deux axes, et `coachReadAt` repasse à `null` quand l'athlète complète son
   * débrief, ce que « répondu » ne doit pas faire.
   *
   * `null` = personne n'a encore répondu. Un seul objet plutôt que trois champs nullables qui
   * bougeraient ensemble (règle dure n°5).
   */
  firstReply: z
    .object({ at: z.iso.datetime(), coachId: z.string(), coachName: z.string() })
    .nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type CoachFeedbackSummaryDto = z.infer<typeof coachFeedbackSummaryDtoSchema>;

/**
 * Les trois segments de la boîte de réception du coach (#121, #202) :
 * - `TO_PROCESS` (« À traiter ») — non lu **ou** sans réponse : ce qui reste à faire. La file se vide
 *   d'elle-même à mesure qu'il travaille, sans rangement à sa charge ;
 * - `UNREAD` (« Non lus ») — ce qu'il n'a pas encore lu, ou que l'athlète a complété depuis ;
 * - `ALL` (« Tous ») — l'historique.
 *
 * « OU », pas « ET » : un débrief répondu puis COMPLÉTÉ par l'athlète repasse non lu, et doit
 * revenir dans la file — sinon un ajout tardif ne serait jamais retraité. « Répondu » vaut pour
 * n'importe quel Coach (#610) : si M a répondu et que C l'a lu, il sort de la file de C, qui ne
 * répondra pas une seconde fois. Sur ses PROPRES débriefs, un Coach qui s'auto-coache ne se répond
 * pas : « à traiter » s'y réduit à « non lu ».
 *
 * Évalué par l'API, jamais sur une page chargée : filtrer côté client dirait « à traiter parmi les
 * 30 derniers ».
 */
export const FeedbackInboxSegment = { TO_PROCESS: "todo", UNREAD: "unread", ALL: "all" } as const;
export type FeedbackInboxSegment = TypesValuesOf<typeof FeedbackInboxSegment>;
export const feedbackInboxSegmentSchema = z.enum(FeedbackInboxSegment);

/** Une page de la boîte : assez pour remplir la colonne, assez peu pour ne pas tirer l'historique. */
export const FEEDBACK_INBOX_PAGE_SIZE = 30;

/**
 * La recherche porte sur le NOM de l'athlète, et aucun nom n'approche cette longueur : au-delà, la
 * requête n'a pas de sens, et un 400 le dit mieux qu'une liste vide.
 */
export const FEEDBACK_INBOX_SEARCH_MAX_LENGTH = 100;

/**
 * `GET /feedbacks` (#201) : un segment, une recherche, et le curseur de la page — la boîte est un
 * FLUX, lu du plus récemment touché vers le passé, avec des écritures concurrentes (#68) : curseur,
 * pas `?page`.
 *
 * Toujours paginée : pas de mode « tout charger », qui laisserait le chemin par défaut sans borne.
 * Sans `segment`, c'est `ALL` — l'API ne choisit pas le défaut de l'écran, elle sert ce qu'on lui
 * demande. `q` coupé puis vide = pas de recherche, comme un champ effacé (même règle que
 * `listExercisesQuerySchema`). Strict, `as` toléré : voir `cursorPageQuerySchema`.
 */
export const feedbackInboxQuerySchema = z
  .object({
    segment: feedbackInboxSegmentSchema.default(FeedbackInboxSegment.ALL),
    q: z
      .string()
      .trim()
      .normalize("NFC")
      .max(FEEDBACK_INBOX_SEARCH_MAX_LENGTH)
      .optional()
      .transform((q) => q || undefined),
    before: pageCursorSchema.optional(),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(CURSOR_PAGE_MAX_LIMIT)
      .default(FEEDBACK_INBOX_PAGE_SIZE),
    as: z.string().optional(),
  })
  .strict();
export type FeedbackInboxQuery = z.infer<typeof feedbackInboxQuerySchema>;
/** Ce que l'écran choisit ; le curseur, lui, appartient à la requête infinie. */
export type FeedbackInboxFilter = { segment: FeedbackInboxSegment; q: string };

/**
 * Une page de la boîte, du plus récemment touché au plus ancien — l'inverse d'un fil, qui se lit
 * de haut en bas. Le curseur porte `(updatedAt, id)` : une ligne que l'athlète complète pendant
 * qu'on pagine remonte en tête et saute des pages suivantes, et c'est la relecture de la première
 * page qui la rend. Une ligne vue deux fois se dédoublonne à l'affichage (`inboxOfPages`).
 */
export const coachFeedbackPageDtoSchema = cursorPageSchema(coachFeedbackSummaryDtoSchema);
export type CoachFeedbackPageDto = z.infer<typeof coachFeedbackPageDtoSchema>;

/**
 * Les chiffres de la boîte, servis par l'API (`GET /feedbacks/counts`, sur le modèle de
 * `unreadCountDtoSchema`, #111) : ils ne se comptent plus en parcourant une liste, qui n'est plus
 * entière.
 *
 * - `toProcess` — le compteur en tête de la boîte, qui suit son segment par défaut (« À traiter ») ;
 * - `unread` — la tuile « Débriefs à relire » du tableau de bord ;
 * - `byAthlete` — le tableau de suivi : par athlète, ses non-lus et le plus ancien d'entre eux, que
 *   son lien ouvre (#704). Seuls y figurent les athlètes qui en ont : un absent en a zéro. Borné
 *   par le nombre d'athlètes, pas par l'historique.
 */
export const coachFeedbackCountsDtoSchema = z.object({
  toProcess: z.number().int().min(0),
  unread: z.number().int().min(0),
  byAthlete: z.array(
    z.object({
      athleteId: z.string(),
      unread: z.number().int().min(1),
      /**
       * `null` = momentanément introuvable : lu ou complété entre les deux lectures de l'API.
       * Le compte reste juste ; le lien ouvre la boîte plutôt qu'un débrief précis.
       */
      oldestUnreadId: z.string().nullable(),
    }),
  ),
});
export type CoachFeedbackCountsDto = z.infer<typeof coachFeedbackCountsDtoSchema>;
