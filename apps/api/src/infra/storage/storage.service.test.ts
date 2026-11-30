import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  ListPartsCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import type { EnvSchema } from "@cmv/shared";
import { MULTIPART_THRESHOLD_BYTES } from "@cmv/shared";
import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import type { PinoLogger } from "nestjs-pino";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MULTIPART_SIGNED_URL_TTL_SECONDS, StorageService } from "./storage.service";

// ConfigService réduit à ce que lit StorageService : un getteur sur les variables S3_*.
function configWith(values: Record<string, string>): ConfigService<EnvSchema, true> {
  return { get: (key: string) => values[key] } as unknown as ConfigService<EnvSchema, true>;
}

function storageWith(values: Record<string, string>, logger = { error: vi.fn() }) {
  return new StorageService(configWith(values), logger as unknown as PinoLogger);
}

const FULL_CONFIG = {
  S3_ENDPOINT: "http://localhost:9000",
  S3_REGION: "us-east-1",
  S3_BUCKET: "bucket-test",
  S3_ACCESS_KEY_ID: "key",
  S3_SECRET_ACCESS_KEY: "secret",
  S3_FORCE_PATH_STYLE: "true",
};

/**
 * Fail-closed du storage : l'API doit DÉMARRER sans configuration S3 (les autres features
 * fonctionnent), mais toute opération de storage doit alors échouer explicitement en 503 —
 * jamais silencieusement.
 */
describe("StorageService — storage non configuré", () => {
  it("se construit sans lever, mais se déclare non configuré", () => {
    const storage = storageWith({});
    expect(storage.isConfigured).toBe(false);
  });

  it("répond 503 sur upload, download et suppression", async () => {
    const storage = storageWith({});
    await expect(storage.createUploadUrl("k", "image/jpeg")).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(storage.createDownloadUrl("k")).rejects.toThrow(ServiceUnavailableException);
    await expect(storage.deleteObject("k")).rejects.toThrow(ServiceUnavailableException);
    await expect(
      storage.assertUploadedAsDeclared("k", { mimeType: "image/jpeg", size: 1 }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it("répond 503 sur les quatre étapes d'un upload découpé", async () => {
    const storage = storageWith({});
    await expect(storage.createMultipartUpload("k", "video/mp4")).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(storage.createPartUploadUrls("k", "u", [1024])).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(storage.completeMultipartUpload("k", "u", 1)).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(storage.abortMultipartUpload("k", "u")).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  // Les cinq variables vont ensemble : une config partielle est une erreur de déploiement, pas
  // un demi-storage. Mieux vaut un 503 franc qu'un client S3 qui échoue à l'exécution.
  it("considère une configuration partielle comme absente", () => {
    const partial = { ...FULL_CONFIG, S3_SECRET_ACCESS_KEY: "" };
    expect(storageWith(partial).isConfigured).toBe(false);
  });
});

describe("StorageService — storage configuré", () => {
  it("signe une URL d'upload portant la taille attendue", async () => {
    const storage = storageWith(FULL_CONFIG);
    expect(storage.isConfigured).toBe(true);

    const url = await storage.createUploadUrl("media.mp4", "video/mp4", 300, 1024);
    // La taille entre dans la signature : le storage rejettera un envoi d'un autre poids.
    expect(url).toContain("content-length");
    expect(url).toContain("X-Amz-Expires=300");
  });

  // Le presigner retire `content-type` de la signature d'office : sans lui, le type déclaré n'est
  // qu'une indication, et un autre type passerait à l'envoi (#468).
  it("signe le type de contenu en plus de la taille", async () => {
    const storage = storageWith(FULL_CONFIG);

    const url = await storage.createUploadUrl("media.mp4", "video/mp4", 300, 1024);

    expect(new URL(url).searchParams.get("X-Amz-SignedHeaders")).toContain("content-type");
  });

  it("signe une URL par part, numérotée à partir de 1 et portant sa propre taille", async () => {
    const storage = storageWith(FULL_CONFIG);
    const urls = await storage.createPartUploadUrls("media.mp4", "upload-1", [2048, 1024]);

    expect(urls).toHaveLength(2);
    // `PartNumber` est 1-based côté S3 : un décalage ici produirait un objet recollé à l'envers.
    expect(urls[0]).toContain("partNumber=1");
    expect(urls[1]).toContain("partNumber=2");
    for (const url of urls) {
      expect(url).toContain("uploadId=upload-1");
      // Chaque part porte SA taille dans la signature, pas seulement le total annoncé.
      expect(url).toContain("content-length");
    }
  });

  /**
   * L'arbitrage du mode vit ICI et pas dans les services de feature : le débrief et la messagerie
   * ne diffèrent que par la clé objet, et le dupliquer chez chacun aurait dérivé au premier
   * ajustement du seuil.
   */
  describe("createUploadTicket", () => {
    it("rend un ticket SINGLE au seuil — le seuil est inclusif", async () => {
      const storage = storageWith(FULL_CONFIG);
      const ticket = await storage.createUploadTicket(
        "media.mp4",
        "video/mp4",
        MULTIPART_THRESHOLD_BYTES,
      );

      expect(ticket.mode).toBe("SINGLE");
      // Le mode dicte la forme : aucun champ de l'autre branche à lire par erreur.
      expect("partUrls" in ticket).toBe(false);
    });

    // La branche MULTIPART n'est PAS testée ici : `CreateMultipartUpload` est un vrai appel au
    // storage, là où la signature d'une URL est purement locale. Elle est couverte de bout en bout
    // par les e2e (débrief et messagerie), qui tournent contre le SILO du docker-compose.
  });

  it("laisse aux parts un TTL plus long qu'au PUT unique", async () => {
    const storage = storageWith(FULL_CONFIG);
    const [url] = await storage.createPartUploadUrls("media.mp4", "upload-1", [1024]);
    // Sinon la dernière part d'un gros fichier expire pendant que les précédentes montent.
    expect(url).toContain(`X-Amz-Expires=${MULTIPART_SIGNED_URL_TTL_SECONDS}`);
  });
});

/**
 * Le dialogue avec le storage, réponse par réponse. SILO répond toujours en une page et avec un
 * `UploadId` : ce que ces tests fabriquent — pagination, part sans ETag, upload disparu — est ce
 * qu'un autre fournisseur S3 peut rendre, et que les e2e ne verront jamais.
 */
describe("StorageService — réponses du storage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Remplace le transport S3 : chaque commande reçoit la réponse suivante de `replies`. */
  function storageAnswering(...replies: (object | Error)[]) {
    const sent: { name: string; input: Record<string, unknown> }[] = [];
    const logger = { error: vi.fn() };
    vi.spyOn(S3Client.prototype, "send").mockImplementation((command: object) => {
      sent.push({
        name: command.constructor.name,
        input: (command as { input: Record<string, unknown> }).input,
      });
      const reply = replies.shift();
      return (reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply)) as never;
    });
    return { storage: storageWith(FULL_CONFIG, logger), sent, logger };
  }

  const noSuchUpload = () => Object.assign(new Error("gone"), { name: "NoSuchUpload" });

  /**
   * Une liste tronquée se suit jusqu'au bout, et les parts se recollent DANS L'ORDRE : une page
   * oubliée donnerait un objet incomplet, un ordre faux un fichier illisible — sans erreur, dans
   * les deux cas.
   */
  it("suit la pagination et recolle les parts triées par numéro", async () => {
    const { storage, sent } = storageAnswering(
      { Parts: [{ PartNumber: 2, ETag: "b" }], IsTruncated: true, NextPartNumberMarker: "2" },
      { Parts: [{ PartNumber: 1, ETag: "a" }], IsTruncated: false },
      {},
    );

    await storage.completeMultipartUpload("media.mp4", "upload-1", 2);

    expect(sent.map((call) => call.name)).toEqual([
      ListPartsCommand.name,
      ListPartsCommand.name,
      CompleteMultipartUploadCommand.name,
    ]);
    expect(sent[0]?.input).not.toHaveProperty("PartNumberMarker");
    expect(sent[1]?.input).toMatchObject({ PartNumberMarker: "2" });
    expect(sent[2]?.input).toEqual({
      Bucket: "bucket-test",
      Key: "media.mp4",
      UploadId: "upload-1",
      MultipartUpload: {
        Parts: [
          { PartNumber: 1, ETag: "a" },
          { PartNumber: 2, ETag: "b" },
        ],
      },
    });
  });

  // Une part sans ETag n'est pas montée : la compter clorait un upload auquel il manque un morceau.
  it("ne compte pas une part sans ETag, et refuse alors de clore", async () => {
    const { storage, sent } = storageAnswering({
      Parts: [{ PartNumber: 1, ETag: "a" }, { PartNumber: 2 }],
    });

    await expect(storage.completeMultipartUpload("media.mp4", "upload-1", 2)).rejects.toEqual(
      new ConflictException("Upload incomplet : 1 part(s) reçue(s) sur 2 attendue(s)"),
    );
    expect(sent.map((call) => call.name)).toEqual([ListPartsCommand.name]);
  });

  it("lit une page sans parts comme un upload vide", async () => {
    const { storage } = storageAnswering({});

    await expect(storage.completeMultipartUpload("media.mp4", "upload-1", 1)).rejects.toThrow(
      "Upload incomplet : 0 part(s) reçue(s) sur 1 attendue(s)",
    );
  });

  /**
   * Upload abandonné, expiré ou déjà clos : une situation NORMALE pour le client, qui réessaie.
   * Un 404 le dit ; l'erreur brute ferait un 500 et chercher une panne serveur.
   */
  it("répond 404 sur un upload que le storage ne connaît plus", async () => {
    const { storage } = storageAnswering(noSuchUpload());

    await expect(storage.completeMultipartUpload("media.mp4", "upload-1", 1)).rejects.toEqual(
      new NotFoundException("Upload découpé introuvable (abandonné ou expiré)"),
    );
  });

  // Toute autre panne reste ce qu'elle est : la maquiller en 404 cacherait un storage en panne.
  it("laisse remonter une autre panne telle quelle", async () => {
    const outage = new Error("connect ECONNREFUSED");
    const { storage } = storageAnswering(outage);

    await expect(storage.completeMultipartUpload("media.mp4", "upload-1", 1)).rejects.toBe(outage);
  });

  /**
   * Ce que doit un rattachement, en un appel (#468) : la clé du périmètre, PUIS l'objet reçu. Une
   * clé hors périmètre ne coûte aucun aller-retour vers le storage.
   */
  describe("assertAttachable", () => {
    const prefix = "conversation/c1/";
    const key = `${prefix}0b6f3c2e-8d1a-4c5e-9f7b-2a4d6e8c0f13-doc.pdf`;
    const declared = { mimeType: "application/pdf", size: 2048 };

    it("laisse passer une clé du périmètre dont l'objet est tel que déclaré", async () => {
      const { storage, sent } = storageAnswering({
        ContentType: "application/pdf",
        ContentLength: 2048,
      });

      await expect(storage.assertAttachable(prefix, key, declared)).resolves.toBeUndefined();
      expect(sent).toHaveLength(1);
    });

    it("refuse une clé hors périmètre sans interroger le storage (403)", async () => {
      const { storage, sent } = storageAnswering({});

      await expect(
        storage.assertAttachable(
          prefix,
          `conversation/autre/${key.slice(prefix.length)}`,
          declared,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(sent).toEqual([]);
    });

    it("refuse un objet qui dément la déclaration (409)", async () => {
      const { storage } = storageAnswering({ ContentType: "video/mp4", ContentLength: 2048 });

      await expect(storage.assertAttachable(prefix, key, declared)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  /**
   * Le rattachement redit le type et la taille du ticket : le storage, qui a reçu l'objet, tranche.
   * Une réponse muette sur l'un des deux ne prouve rien — elle diverge, plutôt que de passer.
   */
  describe("assertUploadedAsDeclared", () => {
    const declared = { mimeType: "application/pdf", size: 2048 };

    it("laisse passer l'objet reçu tel que déclaré, relu par sa clé", async () => {
      const { storage, sent } = storageAnswering({
        ContentType: "application/pdf",
        ContentLength: 2048,
      });

      await expect(storage.assertUploadedAsDeclared("doc.pdf", declared)).resolves.toBeUndefined();
      expect(sent).toEqual([
        { name: HeadObjectCommand.name, input: { Bucket: "bucket-test", Key: "doc.pdf" } },
      ]);
    });

    it.each([
      ["une autre taille", { ContentType: "application/pdf", ContentLength: 4096 }],
      ["un autre type", { ContentType: "image/png", ContentLength: 2048 }],
      ["une réponse sans taille", { ContentType: "application/pdf" }],
      ["une réponse sans type", { ContentLength: 2048 }],
    ])("répond 409 sur %s", async (_case, head) => {
      const { storage } = storageAnswering(head);

      await expect(storage.assertUploadedAsDeclared("doc.pdf", declared)).rejects.toEqual(
        new ConflictException(
          "Le fichier envoyé ne correspond pas au type ou à la taille déclarés",
        ),
      );
    });

    // Rattacher avant d'envoyer, ou sans jamais envoyer : la ligne désignerait un objet absent.
    it("répond 404 sur une clé où rien n'a été envoyé", async () => {
      const { storage } = storageAnswering(
        Object.assign(new Error("absent"), { name: "NotFound" }),
      );

      await expect(storage.assertUploadedAsDeclared("doc.pdf", declared)).rejects.toEqual(
        new NotFoundException("Aucun fichier n'a été envoyé à ce chemin de storage"),
      );
    });

    /**
     * Tout autre refus du storage dit qu'il n'a pas pu trancher, pas que le fichier manque : un 403
     * lu comme une absence maquillerait une vraie panne de droits (#317). C'est le 403 de SILO
     * derrière Cloudflare (#649), ou un storage injoignable. Il répondait en 500 muet ; il répond
     * 502, et sa cause part au log, d'où `pinoIntegration` la transmet à Sentry.
     */
    it.each([
      ["un 403", Object.assign(new Error("UnknownError"), { $metadata: { httpStatusCode: 403 } })],
      ["un storage injoignable", new Error("connect ECONNREFUSED")],
    ])("répond 502 sur %s, et en garde la cause", async (_case, outage) => {
      const { storage, logger } = storageAnswering(outage);

      await expect(storage.assertUploadedAsDeclared("doc.pdf", declared)).rejects.toEqual(
        new BadGatewayException("Le storage n'a pas pu confirmer la réception du fichier"),
      );
      expect(logger.error).toHaveBeenCalledWith(
        { err: outage, storagePath: "doc.pdf" },
        "Le storage n'a pas pu confirmer la réception du fichier",
      );
    });
  });

  it("répond 503 quand le storage ouvre un upload sans identifiant", async () => {
    const { storage, sent } = storageAnswering({});

    await expect(storage.createMultipartUpload("media.mp4", "video/mp4")).rejects.toEqual(
      new ServiceUnavailableException("Le storage n'a pas ouvert d'upload découpé"),
    );
    expect(sent).toEqual([
      {
        name: CreateMultipartUploadCommand.name,
        input: { Bucket: "bucket-test", Key: "media.mp4", ContentType: "video/mp4" },
      },
    ]);
  });
  /** Le contenu du bucket pour le balayage des orphelins (#72), page par page. */
  describe("listObjects", () => {
    const pagesOf = async (storage: StorageService, prefix?: string) => {
      const pages = [];
      for await (const page of storage.listObjects({ prefix, pageSize: 2 })) pages.push(page);
      return pages;
    };

    // Une page oubliée laisserait ses orphelins au bucket ; un jeton mal repris relirait la même.
    it("suit le jeton de continuation jusqu'à la dernière page", async () => {
      const day = new Date("2026-11-01T00:00:00Z");
      const { storage, sent } = storageAnswering(
        {
          Contents: [
            { Key: "a", LastModified: day, Size: 10 },
            { Key: "b", LastModified: day, Size: 20 },
          ],
          IsTruncated: true,
          NextContinuationToken: "page-2",
        },
        { Contents: [{ Key: "c", LastModified: day, Size: 30 }], IsTruncated: false },
      );

      await expect(pagesOf(storage)).resolves.toEqual([
        [
          { key: "a", lastModified: day, size: 10 },
          { key: "b", lastModified: day, size: 20 },
        ],
        [{ key: "c", lastModified: day, size: 30 }],
      ]);
      expect(sent.map((call) => call.name)).toEqual([
        ListObjectsV2Command.name,
        ListObjectsV2Command.name,
      ]);
      expect(sent[0]?.input).toEqual({
        Bucket: "bucket-test",
        Prefix: undefined,
        MaxKeys: 2,
        ContinuationToken: undefined,
      });
      expect(sent[1]?.input).toMatchObject({ ContinuationToken: "page-2" });
    });

    it("restreint la liste au préfixe demandé, sur chaque page", async () => {
      const { storage, sent } = storageAnswering(
        { Contents: [], IsTruncated: true, NextContinuationToken: "page-2" },
        { Contents: [] },
      );

      await pagesOf(storage, "conversation/");

      expect(sent.map((call) => call.input.Prefix)).toEqual(["conversation/", "conversation/"]);
    });

    it("lit mille clés par page par défaut", async () => {
      const { storage, sent } = storageAnswering({});

      await storage.listObjects().next();

      expect(sent[0]?.input).toMatchObject({ MaxKeys: 1000 });
    });

    // Tronquée sans jeton : rien ne dit où reprendre. S'arrêter ferait passer la liste partielle
    // pour le bucket entier ; relire depuis le début bouclerait.
    it("lève sur une page tronquée qui ne dit pas où reprendre", async () => {
      const { storage, sent } = storageAnswering({ Contents: [], IsTruncated: true });

      await expect(pagesOf(storage)).rejects.toThrow("tronquée sans jeton de reprise");
      expect(sent).toHaveLength(1);
    });

    // Une date ou une taille tue reste inconnue : ni « ancien », ni « vide ».
    it("rend null une date ou une taille absente, et écarte une entrée sans clé", async () => {
      const { storage } = storageAnswering({ Contents: [{ Key: "a" }, { Size: 5 }] });

      await expect(pagesOf(storage)).resolves.toEqual([
        [{ key: "a", lastModified: null, size: null }],
      ]);
    });

    it("lit un bucket vide comme une page vide", async () => {
      const { storage } = storageAnswering({});

      await expect(pagesOf(storage)).resolves.toEqual([[]]);
    });

    // Le refus de la clé d'API (#267) remonte tel quel : c'est à la commande de l'expliquer.
    it("laisse remonter le refus de lister", async () => {
      const denied = Object.assign(new Error("denied"), { name: "AccessDenied" });
      const { storage } = storageAnswering(denied);

      await expect(pagesOf(storage)).rejects.toBe(denied);
    });

    it("répond 503 sans storage configuré", async () => {
      await expect(storageWith({}).listObjects().next()).rejects.toThrow(
        ServiceUnavailableException,
      );
    });
  });
});

/**
 * Deux endpoints, deux usages (#649). L'URL signée part chez le navigateur ou le téléphone : elle
 * garde l'endpoint PUBLIC. L'appel que l'API fait elle-même vise l'endpoint INTERNE quand il
 * existe : sur la preview, le public passe par Cloudflare, qui envoie un `HEAD` en `GET` vers un
 * fichier qu'il peut mettre en cache — la signature couvre la méthode, SILO répond 403.
 */
describe("StorageService — endpoint interne", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const INTERNAL_CONFIG = { ...FULL_CONFIG, S3_INTERNAL_ENDPOINT: "http://silo:9000" };

  /** Chaque commande envoyée, avec l'hôte que visait le client qui l'a envoyée. */
  function recordingHosts(config: Record<string, string>) {
    const hosts: { name: string; host: string }[] = [];
    vi.spyOn(S3Client.prototype, "send").mockImplementation(async function (
      this: S3Client,
      command: object,
    ) {
      const endpoint = await this.config.endpoint?.();
      hosts.push({
        name: command.constructor.name,
        host: `${endpoint?.hostname}:${endpoint?.port}`,
      });
      return { UploadId: "upload-1", ContentType: "application/pdf", ContentLength: 2048 } as never;
    });
    return { storage: storageWith(config), hosts };
  }

  it("relit, supprime et ouvre un upload découpé par l'endpoint interne", async () => {
    const { storage, hosts } = recordingHosts(INTERNAL_CONFIG);

    await storage.assertUploadedAsDeclared("doc.pdf", { mimeType: "application/pdf", size: 2048 });
    await storage.deleteObject("doc.pdf");
    await storage.createMultipartUpload("media.mp4", "video/mp4");
    await storage.abortMultipartUpload("media.mp4", "upload-1");

    expect(hosts).toEqual([
      { name: HeadObjectCommand.name, host: "silo:9000" },
      { name: DeleteObjectCommand.name, host: "silo:9000" },
      { name: CreateMultipartUploadCommand.name, host: "silo:9000" },
      { name: AbortMultipartUploadCommand.name, host: "silo:9000" },
    ]);
  });

  it("signe toujours sur l'endpoint public : c'est lui que le client appellera", async () => {
    const { storage } = recordingHosts(INTERNAL_CONFIG);

    const urls = [
      await storage.createUploadUrl("doc.pdf", "application/pdf"),
      await storage.createDownloadUrl("doc.pdf"),
      await storage.createCacheableDownloadUrl("moi.jpg"),
      ...(await storage.createPartUploadUrls("media.mp4", "upload-1", [1024])),
    ];

    for (const url of urls) {
      expect(url.startsWith("http://localhost:9000/bucket-test/")).toBe(true);
    }
  });

  it("appelle l'endpoint public quand aucun endpoint interne n'est fourni", async () => {
    const { storage, hosts } = recordingHosts(FULL_CONFIG);

    await storage.deleteObject("doc.pdf");

    expect(hosts).toEqual([{ name: DeleteObjectCommand.name, host: "localhost:9000" }]);
  });
});

describe("StorageService.createCacheableDownloadUrl (#118)", () => {
  const at = (iso: string) => new Date(iso);

  it("rend la même URL dans une fenêtre, une autre à la suivante", async () => {
    const storage = storageWith(FULL_CONFIG);

    const first = await storage.createCacheableDownloadUrl(
      "moi.jpg",
      300,
      at("2026-11-30T10:00:10Z"),
    );
    const same = await storage.createCacheableDownloadUrl(
      "moi.jpg",
      300,
      at("2026-11-30T10:04:59Z"),
    );
    const next = await storage.createCacheableDownloadUrl(
      "moi.jpg",
      300,
      at("2026-11-30T10:05:00Z"),
    );

    expect(same).toBe(first);
    expect(next).not.toBe(first);
  });

  it("date la signature du début de la fenêtre, valable deux fenêtres, mise en cache une", async () => {
    const storage = storageWith(FULL_CONFIG);

    const url = new URL(
      await storage.createCacheableDownloadUrl("moi.jpg", 300, at("2026-11-30T10:03:00Z")),
    );

    expect(url.searchParams.get("X-Amz-Date")).toBe("20261130T100000Z");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("600");
    expect(url.searchParams.get("response-cache-control")).toBe("private, max-age=300");
  });

  it("exige un storage configuré, comme toute signature", async () => {
    await expect(storageWith({}).createCacheableDownloadUrl("k")).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
