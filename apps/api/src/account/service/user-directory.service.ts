import type { AvatarDto } from "@cmv/shared";
import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { StorageService } from "../../infra/storage/storage.service";
import { AVATAR_SELECT, type AvatarSource, toAvatarDto } from "../avatar.mapper";

/** Ce qu'il faut pour nommer quelqu'un ET dessiner sa pastille (#118). */
export type Identity = { name: string; avatar: AvatarDto };

/** Une identité et son adresse — ce que l'entreprise voit de ses membres (#601). */
export type Contact = Identity & { email: string };

/**
 * Résolution des noms d'utilisateurs (affichage).
 *
 * `User` n'est PAS une entité scopée (absente de TENANT_SCOPES) : le client tenant la refuse, par
 * construction — il n'existe pas de « coachId » sur un compte. On la lit donc via le client de
 * base, exactement comme la redemption d'invitation. C'est sûr **à une condition**, respectée par
 * les deux appelants : les ids proviennent toujours d'une requête DÉJÀ scopée (les relations du
 * coach courant), jamais d'une entrée client.
 *
 * La photo de profil suit le même chemin que le nom (#118) : elle vise une personne, pas la
 * relation, et le tenant d'en face la lit — le coach celle de ses athlètes, et réciproquement.
 * Quiconque voit un nom voit la pastille qui va avec, rien de plus.
 */
@Injectable()
export class UserDirectoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /**
   * Le compte ATHLÈTE portant cette adresse, ou `null` — de quoi savoir s'il y a quelqu'un à
   * prévenir quand un coach émet une invitation nominative (#146).
   *
   * **La seule lecture de ce service dont l'entrée vienne du CLIENT**, et elle demande donc sa
   * propre justification. Elle est sûre parce qu'elle ne rend qu'un `id`, jamais un profil, et
   * surtout parce que l'appelant ne fait AUCUNE différence visible entre « trouvé » et « pas
   * trouvé » : l'invitation est créée et rendue à l'identique dans les deux cas. Sans cette
   * symétrie, la route deviendrait un oracle d'existence de compte.
   *
   * `isAthlete` filtre, et ce n'est pas une précaution de style : un compte coach seul ne peut pas
   * accepter, et lui poser une notification allumerait la pastille d'un espace où il n'a rien à
   * faire. Il n'est pas pour autant introuvable — il est simplement à joindre autrement.
   *
   * Comparaison INSENSIBLE à la casse : l'adresse vient du coach, le compte a été créé par
   * l'athlète, et deux personnes n'écrivent pas forcément pareil (cf. `normalizeEmail`, dans
   * `@cmv/shared`).
   *
   * `emailVerified` filtre aussi (#270) : un compte jamais vérifié n'a prouvé posséder rien. C'est
   * peut-être celui d'un tiers qui s'est inscrit avec l'adresse de l'invité — la notification
   * partirait vers un compte qui ne se connecte pas, et le vrai propriétaire, faute d'e-mail, ne
   * saurait jamais qu'on l'attend. Pour le canal, ce compte n'existe pas.
   */
  async athleteIdByEmail(email: string): Promise<string | null> {
    const user = await this.prisma.user.findFirst({
      where: {
        email: { equals: email, mode: "insensitive" },
        isAthlete: true,
        emailVerified: true,
      },
      select: { id: true },
    });
    return user?.id ?? null;
  }

  /**
   * Le compte qui porte cette adresse et ses capacités, ou `null` s'il n'y en a pas — de quoi
   * choisir le canal de l'invitation d'une entreprise (#601, #602) : notification à un compte qui
   * porte la capacité du rôle, e-mail à une adresse sans compte, rien du tout à un compte qui ne
   * la porte pas.
   *
   * Même justification que `athleteIdByEmail`, et même condition : l'appelant ne fait AUCUNE
   * différence visible entre les trois issues, la création répond à l'identique. Même filtre
   * `emailVerified` aussi (#270) : un compte jamais vérifié compte pour « pas de compte », et
   * l'adresse reçoit l'e-mail — sans quoi un compte non vérifié sans la bonne capacité ferait
   * tomber l'invitation dans la branche « rien du tout ».
   */
  accountByEmail(
    email: string,
  ): Promise<{ id: string; isCoach: boolean; isAthlete: boolean } | null> {
    return this.prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" }, emailVerified: true },
      select: { id: true, isCoach: true, isAthlete: true },
    });
  }

  /**
   * Nom, pastille et adresse des comptes demandés — les pages Coachs et Athlètes d'une entreprise
   * (#601, #602). Les ids viennent de ses lignes `OrganizationCoach` et `OrganizationAthlete`, déjà
   * scopées : elle ne lit que ses membres, dont elle a elle-même saisi l'adresse pour les inviter.
   */
  async contactsByIds(ids: string[]): Promise<Map<string, Contact>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();

    const users = await this.prisma.user.findMany({
      where: { id: { in: unique } },
      select: { ...AVATAR_SELECT, name: true, email: true },
    });
    return this.withAvatars(users, (user, avatar) => ({
      name: user.name,
      email: user.email,
      avatar,
    }));
  }

  /**
   * Nom et pastille des comptes demandés — pour toute liste qui dessine une pastille à côté d'un
   * nom. Mêmes conditions que `namesByIds` : des ids lus dans des lignes déjà scopées.
   *
   * La photo est signée pour la fenêtre en cours (`createCacheableDownloadUrl`) : une liste
   * rafraîchie en boucle rend la même URL, que le cache garde. Aucune requête au storage — la
   * signature est locale —, un compte de plus ne coûte qu'un calcul.
   */
  async identitiesByIds(ids: string[]): Promise<Map<string, Identity>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();

    const users = await this.prisma.user.findMany({
      where: { id: { in: unique } },
      select: { ...AVATAR_SELECT, name: true },
    });
    return this.withAvatars(users, (user, avatar) => ({ name: user.name, avatar }));
  }

  async namesByIds(ids: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();

    const users = await this.prisma.user.findMany({
      where: { id: { in: unique } },
      select: { id: true, name: true },
    });
    return new Map(users.map((user) => [user.id, user.name]));
  }

  /**
   * Le nom et la langue du compte qui invite (#951), ou `null` s'il n'existe pas : l'e-mail
   * d'invitation s'écrit dans la langue de l'inviteur, celle de l'invité n'existant pas encore.
   * L'id est celui de l'acteur courant, jamais une entrée client.
   */
  inviterById(id: string): Promise<{ name: string; locale: string } | null> {
    return this.prisma.user.findUnique({ where: { id }, select: { name: true, locale: true } });
  }

  /** Chaque compte rangé sous son id, sa pastille dessinée (photo signée ou initiales). */
  private async withAvatars<User extends AvatarSource, Entry>(
    users: User[],
    entry: (user: User, avatar: AvatarDto) => Entry,
  ): Promise<Map<string, Entry>> {
    const sign = (key: string) => this.storage.createCacheableDownloadUrl(key);
    return new Map(
      await Promise.all(
        users.map(async (user) => [user.id, entry(user, await toAvatarDto(user, sign))] as const),
      ),
    );
  }
}
