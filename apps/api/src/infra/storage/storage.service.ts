import {
  AbortMultipartUploadCommand,
  type CompletedPart,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  ListPartsCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { EnvSchema, MediaUploadTicketDto } from "@cmv/shared";
import {
  MULTIPART_PART_SIZE_BYTES,
  multipartPartSizes,
  required,
  requiresMultipart,
  SIGNED_URL_TTL_SECONDS,
  UploadMode,
} from "@cmv/shared";
import {
  BadGatewayException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectPinoLogger, type PinoLogger } from "nestjs-pino";
import { assertKeyUnder } from "./object-key";

const UNCONFIRMED_UPLOAD = "Le storage n'a pas pu confirmer la réception du fichier";

/**
 * TTL des URLs de parts — nettement plus long, et ce n'est pas du confort.
 *
 * Toutes les parts sont signées EN UNE FOIS à l'ouverture de l'upload, mais envoyées
 * séquentiellement. La dernière doit donc rester valide le temps que toutes les précédentes soient
 * montées : à ~5 Mo/s (débit mesuré depuis un mobile à travers le tunnel), 1 Go prend plus de trois
 * minutes — les 300 s du PUT unique expireraient en cours de route, et l'athlète verrait échouer un
 * envoi presque terminé. Une heure couvre un gros fichier sur une 4G médiocre depuis une salle.
 */
export const MULTIPART_SIGNED_URL_TTL_SECONDS = 3600;

/**
 * Un objet du bucket, tel que la liste le décrit. Date et taille nullables : un storage peut les
 * taire, et une absence ne se lit ni comme « ancien » ni comme « vide ».
 */
export type StoredObject = { key: string; lastModified: Date | null; size: number | null };

type S3Config = {
  endpoint: string;
  internalEndpoint: string | null;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
};

type S3Access = {
  /** Envoie les commandes que l'API passe ELLE-MÊME au storage. */
  client: S3Client;
  /** Signe les URLs que le navigateur ou le téléphone appellera. */
  signer: S3Client;
  bucket: string;
};

/**
 * Accès à l'object storage S3 (Scaleway en MVP) : buckets PRIVÉS, jamais d'accès direct.
 * Le binaire ne transite jamais par l'API — le client PUT/GET directement sur S3 via des
 * URLs signées délivrées ici (CDC §10). Non configuré → 503 (l'API démarre quand même).
 *
 * Deux clients S3 quand `S3_INTERNAL_ENDPOINT` est fourni (#649) : l'un SIGNE avec l'endpoint
 * public, le seul que le client sait joindre ; l'autre APPELLE par l'endpoint interne. Sur la
 * preview, l'endpoint public passe par Cloudflare, qui envoie un `HEAD` en `GET` vers un fichier
 * qu'il peut mettre en cache : la signature couvre la méthode, et SILO répond 403. Sans la
 * variable, les deux ne font qu'un.
 */
@Injectable()
export class StorageService {
  private readonly s3: S3Access | null;

  constructor(
    config: ConfigService<EnvSchema, true>,
    @InjectPinoLogger(StorageService.name) private readonly logger: PinoLogger,
  ) {
    const s3 = StorageService.readConfig(config);
    if (s3 == null) {
      this.s3 = null;
      return;
    }
    const clientFor = (endpoint: string) =>
      new S3Client({
        endpoint,
        region: s3.region,
        credentials: { accessKeyId: s3.accessKeyId, secretAccessKey: s3.secretAccessKey },
        // SILO, local ou NAS (endpoint sans DNS de sous-domaine) → path-style ;
        // Scaleway → virtual-hosted.
        forcePathStyle: s3.forcePathStyle,
      });
    const signer = clientFor(s3.endpoint);
    this.s3 = {
      client: s3.internalEndpoint == null ? signer : clientFor(s3.internalEndpoint),
      signer,
      bucket: s3.bucket,
    };
  }

  // Les 5 variables doivent être toutes présentes, sinon le storage est considéré désactivé.
  private static readConfig(config: ConfigService<EnvSchema, true>): S3Config | null {
    const endpoint = config.get("S3_ENDPOINT", { infer: true });
    const region = config.get("S3_REGION", { infer: true });
    const bucket = config.get("S3_BUCKET", { infer: true });
    const accessKeyId = config.get("S3_ACCESS_KEY_ID", { infer: true });
    const secretAccessKey = config.get("S3_SECRET_ACCESS_KEY", { infer: true });
    if (!endpoint || !region || !bucket || !accessKeyId || !secretAccessKey) {
      return null;
    }
    const forcePathStyle = config.get("S3_FORCE_PATH_STYLE", { infer: true }) === "true";
    const internalEndpoint = config.get("S3_INTERNAL_ENDPOINT", { infer: true }) || null;
    return {
      endpoint,
      internalEndpoint,
      region,
      bucket,
      accessKeyId,
      secretAccessKey,
      forcePathStyle,
    };
  }

  get isConfigured(): boolean {
    return this.s3 != null;
  }

  private require(): S3Access {
    if (this.s3 == null) {
      throw new ServiceUnavailableException(
        "Object storage non configuré (variables S3_* manquantes)",
      );
    }
    return this.s3;
  }

  /**
   * URL PUT signée : le client uploade directement le fichier vers S3 (jamais via l'API).
   *
   * `contentLength` fait entrer la taille dans la SIGNATURE : le storage rejette alors un envoi
   * dont le poids diffère de celui annoncé à l'API. Sans elle, un client pourrait déclarer 10 Mo,
   * obtenir son URL et pousser 2 Go — le plafond du schéma ne serait qu'une politesse. Le client
   * doit donc envoyer exactement `Content-Length: contentLength`.
   */
  async createUploadUrl(
    key: string,
    contentType: string,
    ttl = SIGNED_URL_TTL_SECONDS,
    contentLength?: number,
  ): Promise<string> {
    const { signer, bucket } = this.require();
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
      ContentLength: contentLength,
    });
    // Le presigner retire `content-type` de la signature d'office (`unsignableHeaders`) : sans le
    // remettre, le storage prendrait n'importe quel type à l'envoi, et `assertUploadedAsDeclared`
    // ne ferait que relire ce que le client a lui-même posé (#468).
    return getSignedUrl(signer, command, {
      expiresIn: ttl,
      signableHeaders: new Set(["content-type"]),
    });
  }

  /**
   * Comment envoyer `sizeBytes` octets vers `key` — l'arbitrage du MODE et la signature qui va avec.
   *
   * Écrit ICI et nulle part ailleurs : le débrief et la messagerie ne diffèrent que par la clé
   * objet qu'ils fabriquent, et l'arbitrage dupliqué chez chacun aurait dérivé au premier
   * ajustement du seuil.
   *
   * Le mode ne dépend QUE de la taille, et le client n'a pas voix au chapitre : le seuil traduit
   * une contrainte d'infrastructure (le bord réseau refuse tout corps de plus de 100 Mo), pas une
   * préférence.
   */
  async createUploadTicket(
    key: string,
    contentType: string,
    sizeBytes: number,
  ): Promise<MediaUploadTicketDto> {
    if (!requiresMultipart(sizeBytes)) {
      const uploadUrl = await this.createUploadUrl(
        key,
        contentType,
        SIGNED_URL_TTL_SECONDS,
        sizeBytes,
      );
      return {
        mode: UploadMode.SINGLE,
        uploadUrl,
        storagePath: key,
        expiresIn: SIGNED_URL_TTL_SECONDS,
      };
    }

    // Les schémas bornent déjà `size` à un entier positif : un upload sans part, qui ne pourrait
    // jamais être clos, ne s'ouvre pas.
    const partSizes = required(
      multipartPartSizes(sizeBytes),
      `[storage] taille inexploitable malgré le schéma : ${sizeBytes}`,
    );

    const uploadId = await this.createMultipartUpload(key, contentType);
    const partUrls = await this.createPartUploadUrls(key, uploadId, partSizes);
    return {
      mode: UploadMode.MULTIPART,
      storagePath: key,
      expiresIn: MULTIPART_SIGNED_URL_TTL_SECONDS,
      uploadId,
      partSize: MULTIPART_PART_SIZE_BYTES,
      partUrls,
    };
  }

  /**
   * Ouvre un upload découpé et rend son identifiant. Rien n'est visible dans le bucket tant que
   * `completeMultipartUpload` n'a pas recollé les parts : un upload ouvert puis oublié ne produit
   * aucun objet — seulement des parts facturées, d'où `abortMultipartUpload`.
   */
  async createMultipartUpload(key: string, contentType: string): Promise<string> {
    const { client, bucket } = this.require();
    const result = await client.send(
      new CreateMultipartUploadCommand({ Bucket: bucket, Key: key, ContentType: contentType }),
    );
    // Le SDK type `UploadId` comme optionnel. Sans lui, aucune part ne peut être signée : on
    // échoue ici plutôt que de propager un `undefined` qui casserait trois appels plus loin.
    if (result.UploadId == null) {
      throw new ServiceUnavailableException("Le storage n'a pas ouvert d'upload découpé");
    }
    return result.UploadId;
  }

  /**
   * Une URL PUT signée par part, dans l'ordre : l'URL d'indice `i` signe la part `i + 1`.
   *
   * Chaque taille entre dans SA signature, exactement comme pour le PUT unique — le storage
   * refuse alors une part d'un autre poids. C'est ce qui rend les plafonds opposables plutôt que
   * déclaratifs, part par part et pas seulement sur le total annoncé.
   */
  async createPartUploadUrls(
    key: string,
    uploadId: string,
    partSizes: readonly number[],
    ttl = MULTIPART_SIGNED_URL_TTL_SECONDS,
  ): Promise<string[]> {
    const { signer, bucket } = this.require();
    return Promise.all(
      partSizes.map((size, index) =>
        getSignedUrl(
          signer,
          new UploadPartCommand({
            Bucket: bucket,
            Key: key,
            UploadId: uploadId,
            PartNumber: index + 1,
            ContentLength: size,
          }),
          { expiresIn: ttl },
        ),
      ),
    );
  }

  /**
   * Recolle les parts en UN objet. Les ETags sont relus par `ListParts` côté serveur plutôt que
   * fournis par le client (cf. `upload.schema.ts` — aucun storage ne garantit l'en-tête `ETag`
   * en CORS).
   *
   * `expectedPartCount` n'est pas une ceinture de sécurité optionnelle : S3 recolle SANS BRONCHER
   * ce qu'on lui donne. Une part manquante produirait une vidéo tronquée, parfaitement valide aux
   * yeux du storage et rattachée comme si de rien n'était. On refuse donc de clore un upload
   * incomplet — sans l'abandonner pour autant, afin que le client puisse renvoyer la part perdue
   * et rappeler `complete`.
   */
  async completeMultipartUpload(
    key: string,
    uploadId: string,
    expectedPartCount: number,
  ): Promise<void> {
    const { client, bucket } = this.require();
    const parts = await this.listParts(key, uploadId);
    if (parts.length !== expectedPartCount) {
      throw new ConflictException(
        `Upload incomplet : ${parts.length} part(s) reçue(s) sur ${expectedPartCount} attendue(s)`,
      );
    }
    await client.send(
      new CompleteMultipartUploadCommand({
        Bucket: bucket,
        Key: key,
        UploadId: uploadId,
        MultipartUpload: { Parts: parts },
      }),
    );
  }

  /**
   * Abandonne un upload découpé et purge ses parts. À appeler dès qu'on renonce : les parts d'un
   * upload jamais clos restent facturées SANS apparaître à l'inventaire du bucket — invisibles,
   * donc jamais nettoyées à la main.
   */
  async abortMultipartUpload(key: string, uploadId: string): Promise<void> {
    const { client, bucket } = this.require();
    await client.send(
      new AbortMultipartUploadCommand({ Bucket: bucket, Key: key, UploadId: uploadId }),
    );
  }

  /**
   * Les parts réellement montées, triées par numéro.
   *
   * Paginé bien que nos fichiers tiennent en ~100 parts (une page en compte 1000) : le jour où la
   * taille de part baisse, une troncature silencieuse produirait ici un objet incomplet — le pire
   * mode de défaillance possible, puisqu'il ne lève rien. Le tri explicite pour la même raison :
   * S3 rend les parts dans l'ordre, `CompleteMultipartUpload` l'EXIGE, et rien ne le garantit
   * dans le contrat.
   */
  private async listParts(key: string, uploadId: string): Promise<CompletedPart[]> {
    const { client, bucket } = this.require();
    // Typé plus étroit que `CompletedPart` : une part sans numéro est écartée à la lecture, le tri
    // n'a donc aucune absence à rattraper (#512).
    const parts: { PartNumber: number; ETag: string }[] = [];
    let marker: string | undefined;

    do {
      // Un upload abandonné, expiré, ou déjà clos n'existe plus : le storage lève `NoSuchUpload`.
      // C'est une situation NORMALE côté client (il réessaie après un abandon, ou après le délai
      // de rétention du bucket) — un 404 le dit, là où l'erreur brute donnerait un 500 qui
      // ferait chercher une panne serveur.
      const page = await client
        .send(
          new ListPartsCommand({
            Bucket: bucket,
            Key: key,
            UploadId: uploadId,
            ...(marker != null && { PartNumberMarker: marker }),
          }),
        )
        .catch((error: unknown) => {
          if (error instanceof Error && error.name === "NoSuchUpload") {
            throw new NotFoundException("Upload découpé introuvable (abandonné ou expiré)");
          }
          throw error;
        });
      for (const part of page.Parts ?? []) {
        if (part.PartNumber != null && part.ETag != null) {
          parts.push({ PartNumber: part.PartNumber, ETag: part.ETag });
        }
      }
      marker = page.IsTruncated === true ? page.NextPartNumberMarker : undefined;
    } while (marker != null);

    return parts.sort((a, b) => a.PartNumber - b.PartNumber);
  }

  /**
   * Tout ce qu'un rattachement doit au storage, en UN appel : la clé désigne un objet de CE
   * périmètre (`assertKeyUnder`, #293), puis l'objet est celui que le ticket a signé
   * (`assertUploadedAsDeclared`, #317). C'est l'oubli de la seconde garde, branche par branche, qui
   * a créé S-1 : un rattachement qui passe par ici ne peut plus en sauter une (#468).
   *
   * Le préfixe se recalcule côté serveur, jamais depuis la requête. La clé d'abord : un refus de
   * clé ne coûte aucun aller-retour vers le storage.
   */
  async assertAttachable(
    prefix: string,
    key: string,
    declared: { mimeType: string; size: number },
  ): Promise<void> {
    assertKeyUnder(prefix, key);
    await this.assertUploadedAsDeclared(key, declared);
  }

  /**
   * L'objet envoyé est-il celui que le client déclare au rattachement ? Le ticket signe le type et
   * la taille, mais le rattachement les redit — et rien ne liait les deux : un client pouvait
   * demander un ticket pour 20 Mo puis rattacher en déclarant 1 Ko.
   *
   * Le storage garde ce qu'il a reçu : un `HeadObject` le relit, sans table ni état côté API.
   * 404 si l'objet n'existe pas (upload jamais fait), 409 si le type ou la taille diverge. Une
   * réponse sans type ou sans taille ne prouve rien : elle diverge aussi, plutôt que de passer.
   *
   * 502 sur tout autre refus du storage : il n'a pas pu trancher, ce qui ne dit pas que le fichier
   * manque. Sa cause part au log et à Sentry — le filtre global ignore une `HttpException`, et un
   * 502 sans cause ferait chercher la panne à l'aveugle (#649).
   *
   * ⚠️ Le 404 suppose un storage qui répond `NotFound` sur une clé absente. SILO le fait ; S3
   * répond 403 quand la clé n'a pas le droit de lister le bucket — un rattachement jamais envoyé
   * y finirait en 502, refusé quand même. Un 403 n'est pas lu comme une absence : il maquillerait
   * une vraie panne de droits (#317).
   */
  async assertUploadedAsDeclared(
    key: string,
    declared: { mimeType: string; size: number },
  ): Promise<void> {
    const { client, bucket } = this.require();
    const head = await client
      .send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "NotFound") {
          throw new NotFoundException("Aucun fichier n'a été envoyé à ce chemin de storage");
        }
        this.logger.error({ err: error, storagePath: key }, UNCONFIRMED_UPLOAD);
        throw new BadGatewayException(UNCONFIRMED_UPLOAD);
      });
    if (head.ContentType !== declared.mimeType || head.ContentLength !== declared.size) {
      throw new ConflictException(
        "Le fichier envoyé ne correspond pas au type ou à la taille déclarés",
      );
    }
  }

  // URL GET signée : lecture ponctuelle d'un objet privé.
  async createDownloadUrl(key: string, ttl = SIGNED_URL_TTL_SECONDS): Promise<string> {
    const { signer, bucket } = this.require();
    const command = new GetObjectCommand({ Bucket: bucket, Key: key });
    return getSignedUrl(signer, command, { expiresIn: ttl });
  }

  /**
   * URL GET signée qui reste LA MÊME pendant une fenêtre de `window` secondes — pour un objet
   * affiché dans une liste rafraîchie en boucle : la photo de profil (#118).
   *
   * `createDownloadUrl` signe à l'instant : chaque rafraîchissement de la messagerie rendrait une
   * URL neuve pour chaque pastille, et le navigateur comme le téléphone retéléchargeraient toutes
   * les photos à chaque passage, en clignotant. Ici la signature est datée du début de la fenêtre,
   * et valable deux fenêtres : délivrée n'importe quand dans la sienne, l'URL vit encore au moins
   * `window` secondes — le `max-age` que l'objet porte en réponse, pour que le cache ne garde
   * jamais une URL expirée. Le TTL reste court : `2 × window` au plus.
   *
   * Réservée aux objets IMMUABLES sous leur clé (une clé par envoi, `buildObjectKey`) : le cache
   * servirait sinon l'ancienne version jusqu'à la fenêtre suivante.
   */
  async createCacheableDownloadUrl(
    key: string,
    window = SIGNED_URL_TTL_SECONDS,
    now = new Date(),
  ): Promise<string> {
    const { signer, bucket } = this.require();
    const windowMs = window * 1000;
    const signingDate = new Date(Math.floor(now.getTime() / windowMs) * windowMs);
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseCacheControl: `private, max-age=${window}`,
    });
    return getSignedUrl(signer, command, { expiresIn: 2 * window, signingDate });
  }

  async deleteObject(key: string): Promise<void> {
    const { client, bucket } = this.require();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }

  /**
   * Le contenu du bucket, page par page, pour le balayage des objets orphelins (#72).
   *
   * ⚠️ Exige le droit de LISTER, que la clé d'API n'a pas et ne doit pas avoir (« Tranché en
   * #267 ») : sous elle, le storage répond `AccessDenied`. Seule la commande de balayage l'appelle,
   * lancée à la main sous l'identité root du stockage — l'API, elle, n'énumère jamais le bucket.
   *
   * Une page à la fois : le balayage confronte chaque page à la base avant de lire la suivante.
   * Une entrée sans clé ne désigne rien : écartée. `prefix` restreint la liste à une branche du
   * bucket (`conversation/`, un compte…).
   *
   * Une page tronquée qui ne dit pas où reprendre lève : s'arrêter là ferait passer une liste
   * partielle pour le bucket entier, et un « plus rien à balayer » pour vrai.
   */
  async *listObjects({
    prefix,
    pageSize = 1000,
  }: {
    prefix?: string | undefined;
    pageSize?: number;
  } = {}): AsyncGenerator<StoredObject[]> {
    const { client, bucket } = this.require();
    let continuationToken: string | undefined;
    do {
      const page = await client.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          Prefix: prefix,
          MaxKeys: pageSize,
          ContinuationToken: continuationToken,
        }),
      );
      yield (page.Contents ?? []).flatMap((object) =>
        object.Key == null
          ? []
          : [
              {
                key: object.Key,
                lastModified: object.LastModified ?? null,
                size: object.Size ?? null,
              },
            ],
      );
      if (page.IsTruncated && page.NextContinuationToken == null) {
        throw new Error("Liste du bucket tronquée sans jeton de reprise : balayage incomplet");
      }
      continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (continuationToken != null);
  }
}
