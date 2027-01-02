import type {
  AbortMultipartUploadInput,
  AttachFeedbackMediaInput,
  CompleteMultipartUploadInput,
  FeedbackMediaDto,
  MediaTypeType,
  MediaUploadTicketDto,
  RequestFeedbackUploadUrlInput,
} from "@cmv/shared";
import { MediaType, maxFeedbackMediaCount } from "@cmv/shared";
import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { assertKeyUnder, buildObjectKey } from "../../infra/storage/object-key";
import { ObjectPurgeService } from "../../infra/storage/object-purge.service";
import { StorageService } from "../../infra/storage/storage.service";
import { AthletePlanService } from "../../plan/service/athlete-plan.service";
import { type RefusalKey, refusal } from "../../problem/refusal";
import type { TenantPrisma } from "../../tenancy/tenancy.extension";
import { TENANT_PRISMA } from "../../tenancy/tenancy.module";
import { toFeedbackMediaDto } from "../feedback.mapper";
import { FeedbackService } from "./feedback.service";

/**
 * Photos / vidéos d'un débrief (CDC §5.6, §10). Même flux que les documents de la bibliothèque :
 * URL PUT signée → upload direct du client vers le storage → rattachement. Le binaire ne transite
 * jamais par l'API.
 *
 * Différence avec un document : un média n'est JAMAIS copié ni partagé (une planif copie les
 * documents du coach en partageant leur clé objet ; un débrief appartient à l'athlète seul). Sa
 * clé n'appartient donc qu'à lui — ce qui n'est vrai que parce que le rattachement refuse toute clé
 * hors de la séance (`assertOwnedKey`). Son retrait passe pourtant par `ObjectPurgeService`, comme
 * un document (#75) : c'est la file qui reprend l'objet quand le stockage est en panne.
 */
const MEDIA_NOT_FOUND = refusal("feedback.mediaNotFound");

@Injectable()
export class FeedbackMediaService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly db: TenantPrisma,
    private readonly storage: StorageService,
    private readonly feedback: FeedbackService,
    // Garde « séance de l'athlète courant, dans un cycle PUBLISHED » — source unique (P3).
    private readonly athletePlans: AthletePlanService,
    private readonly purge: ObjectPurgeService,
  ) {}

  /**
   * Étape 1 : le ticket d'upload. Mime, taille et durée sont validés en amont par le schéma
   * (@cmv/shared) ; le quota, lui, dépend de l'état en base — on le vérifie ICI plutôt qu'au
   * rattachement seul, pour ne pas laisser l'athlète uploader 100 Mo avant de lui dire non.
   *
   * La FORME de l'envoi (PUT unique ou découpé) est arbitrée par `createUploadTicket` : elle ne
   * dépend que de la taille, donc de rien qui soit propre au débrief.
   *
   * Aucun débrief n'est créé à cette étape : demander un ticket n'est pas débriefer (sinon une
   * capture abandonnée marquerait la séance DONE). C'est le rattachement qui engage.
   */
  async createUploadUrl(
    scheduledSessionId: string,
    input: RequestFeedbackUploadUrlInput,
  ): Promise<MediaUploadTicketDto> {
    const session = await this.athletePlans.getDebriefableSessionOrThrow(scheduledSessionId);
    await this.assertQuotaLeft(scheduledSessionId, input.type);

    const storagePath = buildMediaKey(session.athleteId, scheduledSessionId, input.fileName);
    return this.storage.createUploadTicket(storagePath, input.mimeType, input.size);
  }

  /**
   * Étape 2 bis : recoller les parts. Le storage compare le décompte annoncé à ce qu'il a
   * réellement reçu et refuse en 409 si ça diverge (cf. `completeMultipartUpload`).
   *
   * Sur une séance qu'on peut encore débriefer seulement (#909) : après la rupture, le
   * rattachement serait refusé, et l'objet assemblé — souvent une vidéo lourde — resterait sans
   * ligne en base. Le 409 dit au client de renoncer (`abortUpload`, lui, reste ouvert).
   */
  async completeUpload(
    scheduledSessionId: string,
    input: CompleteMultipartUploadInput,
  ): Promise<void> {
    const session = await this.athletePlans.getDebriefableSessionOrThrow(scheduledSessionId);
    assertKeyUnder(mediaKeyPrefix(session.athleteId, scheduledSessionId), input.storagePath);
    await this.storage.completeMultipartUpload(input.storagePath, input.uploadId, input.partCount);
  }

  /** Renoncer à un envoi découpé et purger ses parts. */
  async abortUpload(scheduledSessionId: string, input: AbortMultipartUploadInput): Promise<void> {
    await this.assertOwnedKey(scheduledSessionId, input.storagePath);
    await this.storage.abortMultipartUpload(input.storagePath, input.uploadId);
  }

  /**
   * Le `storagePath` vient du CLIENT, à la clôture comme au rattachement : sans cette garde, un
   * athlète pourrait viser n'importe quelle clé du bucket, y compris hors de son périmètre — le
   * tenancy guard protège la base, pas le storage (#293).
   *
   * On le confronte donc au préfixe que `buildMediaKey` aurait produit pour CETTE séance, dont
   * l'athlète est résolu côté serveur — jamais lu dans la requête.
   */
  private async assertOwnedKey(scheduledSessionId: string, storagePath: string): Promise<void> {
    assertKeyUnder(await this.keyPrefixOf(scheduledSessionId), storagePath);
  }

  private async keyPrefixOf(scheduledSessionId: string): Promise<string> {
    const session = await this.athletePlans.getPublishedSessionOrThrow(scheduledSessionId);
    return mediaKeyPrefix(session.athleteId, scheduledSessionId);
  }

  /**
   * Étape 2 : rattacher le média uploadé. Crée le débrief s'il n'existe pas encore — un débrief
   * peut n'être que des photos — et repasse donc la séance en DONE.
   */
  async attach(
    scheduledSessionId: string,
    input: AttachFeedbackMediaInput,
  ): Promise<FeedbackMediaDto> {
    // AVANT de créer le débrief : un rattachement refusé ne doit pas passer la séance en DONE.
    // La clé, puis l'objet reçu : sans cette relecture, une vidéo d'1 Go rattachée en `IMAGE`
    // échapperait au plafond par type (#468).
    await this.storage.assertAttachable(
      await this.keyPrefixOf(scheduledSessionId),
      input.storagePath,
      input,
    );
    const writable = await this.feedback.getOrCreateWritable(scheduledSessionId);
    const { feedback } = writable;
    // Revérifié après l'upload : entre la demande d'URL et le rattachement, l'athlète a pu en
    // attacher d'autres depuis un second appareil.
    await this.assertQuotaLeft(scheduledSessionId, input.type);

    // athleteId injecté par le tenancy layer ; coachId repris du débrief (jamais du client).
    const data: Omit<Prisma.FeedbackMediaUncheckedCreateInput, "athleteId"> = {
      coachId: feedback.coachId,
      sessionFeedbackId: feedback.id,
      type: input.type,
      storagePath: input.storagePath,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.size,
      // L'image n'a pas de durée ; la vidéo et la note vocale, oui (déclarée par le client).
      durationSeconds: input.type === MediaType.IMAGE ? null : input.durationSeconds,
    };
    const media = await this.db.feedbackMedia.create({
      data: data as Prisma.FeedbackMediaUncheckedCreateInput,
    });
    // Appelé une fois PAR média : l'annonceur décide s'il y a une bulle à poser, le drapeau du
    // client s'il y a un push à faire — vingt photos d'un même geste ne font ni vingt bulles, ni
    // vingt push (#537).
    await this.feedback.markSent(writable, input.continuesBatch === true);
    return toFeedbackMediaDto(media, this.storage);
  }

  async remove(scheduledSessionId: string, mediaId: string): Promise<void> {
    await this.athletePlans.getDebriefableSessionOrThrow(scheduledSessionId);
    const media = await this.db.feedbackMedia.findFirst({
      where: { id: mediaId, sessionFeedback: { scheduledSessionId } },
    });
    if (media == null) {
      throw new NotFoundException(MEDIA_NOT_FOUND);
    }

    // La ligne d'abord, l'objet ensuite, comme en bibliothèque (#75) : une ligne sans objet
    // casserait l'affichage, un objet sans ligne ne coûte que du stockage — et il ne reste pas. Le
    // stockage en panne, sa clé rejoint la file que le tick vide, sans 500 pour un média bel et
    // bien retiré.
    const { count } = await this.db.feedbackMedia.deleteMany({ where: { id: mediaId } });
    // Retiré entre-temps par une autre requête (double appui, requête rejouée) : c'est elle qui
    // purge, et celle-ci répond comme si elle ne l'avait pas trouvé, plutôt qu'un 500.
    if (count === 0) throw new NotFoundException(MEDIA_NOT_FOUND);
    await this.purge.deleteOrDefer(media.storagePath, { mediaId });
  }

  /**
   * Plafond par type : 20 photos, 10 vidéos, 20 notes vocales (CDC §6). Ce quota ne peut pas vivre
   * dans le schéma Zod — il dépend du nombre déjà attaché. `maxFeedbackMediaCount` (@cmv/shared)
   * reste la source unique de la valeur, partagée avec le client.
   */
  private async assertQuotaLeft(scheduledSessionId: string, type: MediaTypeType): Promise<void> {
    const count = await this.db.feedbackMedia.count({
      where: { type, sessionFeedback: { scheduledSessionId } },
    });
    const max = maxFeedbackMediaCount(type);
    if (count >= max) {
      throw new ConflictException(refusal(QUOTA_REFUSAL[type], { max }));
    }
  }
}

// Une phrase par type, et non un libellé à insérer : chaque langue place le sien (409).
const QUOTA_REFUSAL = {
  [MediaType.IMAGE]: "feedback.photoQuota",
  [MediaType.VIDEO]: "feedback.videoQuota",
  [MediaType.AUDIO]: "feedback.voiceQuota",
} as const satisfies Record<MediaTypeType, RefusalKey>;

// Segment commun à tous les médias d'une séance. Extrait pour que la construction de la clé et sa
// VÉRIFICATION (assertOwnedKey) ne puissent pas diverger : deux littéraux se seraient désynchronisés
// au premier changement de segmentation, et la garde serait devenue passante sans que rien n'échoue.
function mediaKeyPrefix(athleteId: string, scheduledSessionId: string): string {
  return `athlete/${athleteId}/feedback/${scheduledSessionId}/`;
}

// Clé objet : segmentée par athlète puis séance (forme commune : `buildObjectKey`).
function buildMediaKey(athleteId: string, scheduledSessionId: string, fileName: string): string {
  return buildObjectKey(mediaKeyPrefix(athleteId, scheduledSessionId), fileName);
}
