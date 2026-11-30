import {
  type AttachAvatarInput,
  type AvatarDto,
  type RequestAvatarUploadUrlInput,
  SIGNED_URL_TTL_SECONDS,
  type UpdateAvatarColorInput,
  type UploadUrlDto,
} from "@cmv/shared";
import { Injectable, NotFoundException } from "@nestjs/common";
import { ClsService } from "nestjs-cls";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { ObjectPurgeService } from "../../infra/storage/object-purge.service";
import { StorageService } from "../../infra/storage/storage.service";
import { currentActor } from "../../tenancy/tenant-context.type";
import {
  AVATAR_SELECT,
  type AvatarSource,
  avatarKeyPrefix,
  buildAvatarKey,
  toAvatarDto,
} from "../avatar.mapper";

/**
 * La photo de profil et la couleur des initiales du compte courant (#118, #119).
 *
 * Client de base et NON le client tenant, comme `CapabilityService` : la cible est la ligne `user`
 * de l'acteur lui-même, qui n'est pas une entité scopée. Chaque requête vise `currentActor().userId`
 * — un id de la session, jamais du client —, et le dossier des photos s'en déduit : un compte ne
 * peut ni écrire ni rattacher sous celui d'un autre.
 *
 * Tout compte y a droit, Entreprise comprise (son logo).
 */
@Injectable()
export class AvatarService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cls: ClsService,
    private readonly storage: StorageService,
    private readonly purge: ObjectPurgeService,
  ) {}

  async get(): Promise<AvatarDto> {
    return this.toDto(await this.readOwn());
  }

  /**
   * Étape 1 : URL PUT signée pour la photo. Type et taille sont bornés en amont par le schéma
   * (@cmv/shared) et entrent dans la signature. Rien n'est écrit : c'est le rattachement qui engage.
   */
  async requestUploadUrl(input: RequestAvatarUploadUrlInput): Promise<UploadUrlDto> {
    const { userId } = currentActor(this.cls);
    const storagePath = buildAvatarKey(userId, input.fileName);
    const uploadUrl = await this.storage.createUploadUrl(
      storagePath,
      input.mimeType,
      SIGNED_URL_TTL_SECONDS,
      input.size,
    );
    return { uploadUrl, storagePath, expiresIn: SIGNED_URL_TTL_SECONDS };
  }

  /**
   * Étape 2 : rattacher la photo envoyée. La clé vient du client : elle doit désigner un objet du
   * dossier de CE compte (#293), et l'objet être celui que le ticket a signé (#468). La photo
   * précédente part ensuite — après l'écriture, et sans la faire échouer : un storage en panne la
   * confie à la file (#73).
   */
  async attach(input: AttachAvatarInput): Promise<AvatarDto> {
    const { userId } = currentActor(this.cls);
    await this.storage.assertAttachable(avatarKeyPrefix(userId), input.storagePath, input);

    const previous = await this.readOwn();
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarPath: input.storagePath },
      select: AVATAR_SELECT,
    });
    if (previous.avatarPath != null && previous.avatarPath !== input.storagePath) {
      await this.purge.deleteOrDefer(previous.avatarPath);
    }
    return this.toDto(updated);
  }

  /**
   * Retirer sa photo — c'est aussi « rester en initiales » (#119) : aucune photo n'est gardée de
   * côté. Sans photo, la réponse est la même : l'état visé est atteint.
   */
  async remove(): Promise<AvatarDto> {
    const current = await this.readOwn();
    if (current.avatarPath == null) return this.toDto(current);

    const updated = await this.prisma.user.update({
      where: { id: current.id },
      data: { avatarPath: null },
      select: AVATAR_SELECT,
    });
    await this.purge.deleteOrDefer(current.avatarPath);
    return this.toDto(updated);
  }

  async updateColor(input: UpdateAvatarColorInput): Promise<AvatarDto> {
    const { userId } = currentActor(this.cls);
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarColor: input.color },
      select: AVATAR_SELECT,
    });
    return this.toDto(updated);
  }

  private async readOwn(): Promise<AvatarSource> {
    const { userId } = currentActor(this.cls);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: AVATAR_SELECT,
    });
    // Une session sans compte : effacé entre-temps (#256).
    if (user == null) throw new NotFoundException("Compte introuvable");
    return user;
  }

  private toDto(user: AvatarSource): Promise<AvatarDto> {
    return toAvatarDto(user, (key) => this.storage.createCacheableDownloadUrl(key));
  }
}
