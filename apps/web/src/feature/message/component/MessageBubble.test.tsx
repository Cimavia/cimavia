import { MessageAttachmentType, type MessageDto } from "@cmv/shared";
import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MessageBubble } from "@/feature/message/component/MessageBubble";
import { useActingCapability } from "@/shared/hook/useCapabilities";
import { renderInRoute } from "../../../../test/render";

vi.mock("@/shared/hook/useCapabilities", () => ({ useActingCapability: vi.fn() }));

/**
 * En `cimode`, i18next rend la CLÉ : la puce s'affirme donc sur la clé choisie, pas sur le
 * français du catalogue — qui peut être reformulé sans qu'aucune régression n'ait eu lieu.
 */
const SESSION_LABEL = "messages.attachment.session";
const FEEDBACK_LABEL = "messages.attachment.feedback";

// Toutes les destinations possibles de la puce : sans elles, le routeur ne résout pas le lien.
const LINKS = ["/sessions/$sessionId", "/sessions/$sessionId/feedback", "/feedbacks"];

function message(attachment: MessageDto["attachment"]): MessageDto {
  return {
    id: "m-1",
    conversationId: "c-1",
    senderId: "coach-1",
    type: "TEXT",
    content: "bien joué",
    media: null,
    attachment,
    createdAt: new Date().toISOString(),
  } as MessageDto;
}

const sessionAttachment = {
  type: MessageAttachmentType.SCHEDULED_SESSION,
  id: "s1",
  scheduledSessionId: "s1",
  sessionTitle: "Voie & projet 7b",
  scheduledDate: "2026-10-16",
};

const feedbackAttachment = {
  ...sessionAttachment,
  type: MessageAttachmentType.SESSION_FEEDBACK,
  id: "f1",
};

// Aucune URL ne lâche dans ces tests : la re-signature a les siens (`CmvMediaPlayer.test`).
const noResolve = async () => null;

function renderBubble(attachment: MessageDto["attachment"], hideAttachment = false) {
  return renderInRoute(
    <MessageBubble
      message={message(attachment)}
      mine={false}
      hideAttachment={hideAttachment}
      resolveMediaUrl={noResolve}
    />,
    { path: "/messages", links: LINKS },
  );
}

describe("MessageBubble — la puce « à propos de… »", () => {
  it("ne rend aucune puce sur un message qui ne porte sur rien", async () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const { queryByText } = await renderBubble(null);

    expect(queryByText(SESSION_LABEL)).toBeNull();
    expect(queryByText(FEEDBACK_LABEL)).toBeNull();
  });

  it("mène l'athlète à la séance citée", async () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const { getByText } = await renderBubble(sessionAttachment);

    expect(getByText(SESSION_LABEL).closest("a")).toHaveAttribute("href", "/sessions/s1");
  });

  it("mène l'athlète à son débrief quand c'est lui qui est cité", async () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const { getByText } = await renderBubble(feedbackAttachment);

    expect(getByText(FEEDBACK_LABEL).closest("a")).toHaveAttribute("href", "/sessions/s1/feedback");
  });

  /**
   * Le cas qui compte : c'est l'athlète qui cite une séance, et c'est le coach qui lit ce message.
   * Il n'existe aucune page de séance côté coach — l'y envoyer serait un cul-de-sac, alors que le
   * débrief est l'endroit où il a quelque chose à en faire. D'où l'adressage PAR LA SÉANCE.
   */
  it("mène le coach au débrief, même quand c'est une séance qui est citée", async () => {
    vi.mocked(useActingCapability).mockReturnValue("coach");
    const { getByText } = await renderBubble(sessionAttachment);

    expect(getByText(SESSION_LABEL).closest("a")).toHaveAttribute("href", "/feedbacks?session=s1");
  });

  /**
   * Dans un débrief, toutes les bulles pointent CE débrief : la puce y répéterait à chaque ligne
   * l'adresse de la page où l'on se trouve déjà.
   */
  it("tait la puce sur la surface qu'elle citerait", async () => {
    vi.mocked(useActingCapability).mockReturnValue("coach");
    const { queryByText } = await renderBubble(feedbackAttachment, true);

    expect(queryByText(FEEDBACK_LABEL)).toBeNull();
  });
});

/**
 * Le branchement média est EXHAUSTIF, et pas « audio d'un côté, tout le reste en image » : c'est
 * ce genre de raccourci qui rendait une vidéo par une balise image — un bloc vide, sans erreur ni
 * indice, là où l'athlète avait déposé sa voie (#151).
 */
describe("MessageBubble — les médias", () => {
  const media = {
    url: "https://x/f",
    fileName: "voie.jpg",
    mimeType: "image/jpeg",
    sizeBytes: 1,
    durationSeconds: null,
  };

  function renderMedia(type: MessageDto["type"]) {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const dto = { ...message(null), type, content: null, media } as MessageDto;
    return renderInRoute(<MessageBubble message={dto} mine={false} resolveMediaUrl={noResolve} />, {
      path: "/messages",
      links: LINKS,
    });
  }

  it("rend une note vocale dans un lecteur audio", async () => {
    const { container } = await renderMedia("AUDIO");
    expect(container.querySelector("audio")).not.toBeNull();
  });

  it("rend une vidéo dans un lecteur vidéo", async () => {
    const { container } = await renderMedia("VIDEO");
    expect(container.querySelector("video")).not.toBeNull();
  });

  it("rend une photo, et ni audio ni vidéo", async () => {
    const { container } = await renderMedia("IMAGE");
    expect(container.querySelector("img")).not.toBeNull();
    expect(container.querySelector("video")).toBeNull();
  });

  // Le lecteur redemande une url fraîche quand la signature a expiré : pour CE message.
  it("re-signe le média du message dont la lecture échoue", async () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const resolve = vi.fn(async () => null);
    const dto = { ...message(null), type: "AUDIO", content: null, media } as MessageDto;
    const { container } = await renderInRoute(
      <MessageBubble message={dto} mine={false} resolveMediaUrl={resolve} />,
      { path: "/messages", links: LINKS },
    );

    fireEvent.error(container.querySelector("audio") as HTMLAudioElement);

    await waitFor(() => expect(resolve).toHaveBeenCalledWith("m-1"));
  });

  // Un média sans fichier (retiré du stockage) ne se rend pas en lecteur vide.
  it("ne rend aucun lecteur quand le média manque", async () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const dto = { ...message(null), type: "IMAGE", content: null, media: null } as MessageDto;
    const { container } = await renderInRoute(
      <MessageBubble message={dto} mine={false} resolveMediaUrl={noResolve} />,
      { path: "/messages", links: LINKS },
    );

    expect(container.querySelector("img, audio, video")).toBeNull();
  });

  it("ouvre la photo en plein écran, et la referme", async () => {
    const { user, getByRole, queryByRole } = await renderMedia("IMAGE");

    await user.click(getByRole("button", { name: media.fileName }));
    expect(getByRole("button", { name: "common.close" })).toBeInTheDocument();

    await user.click(getByRole("button", { name: "common.close" }));
    expect(queryByRole("button", { name: "common.close" })).toBeNull();
  });
});

describe("MessageBubble — le fichier joint (#771)", () => {
  const pdf = {
    url: "https://x/programme.pdf",
    fileName: "programme.pdf",
    mimeType: "application/pdf",
    sizeBytes: 320 * 1024,
    durationSeconds: null,
  };

  function renderFile(resolve: (id: string) => Promise<string | null>) {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const dto = { ...message(null), type: "FILE", content: null, media: pdf } as MessageDto;
    return renderInRoute(<MessageBubble message={dto} mine={false} resolveMediaUrl={resolve} />, {
      path: "/messages",
      links: LINKS,
    });
  }

  it("nomme le fichier et sa taille, sans lecteur", async () => {
    const { container, getByText } = await renderFile(noResolve);

    expect(getByText("programme.pdf")).toBeInTheDocument();
    expect(getByText("common.fileSize.kilobytes")).toBeInTheDocument();
    expect(container.querySelector("img, audio, video")).toBeNull();
  });

  // L'URL du fil n'est jamais ouverte telle quelle : elle peut avoir expiré (V-2).
  it("ouvre l'url re-signée de CE message dans un onglet", async () => {
    const tab = { opener: {}, location: { href: "" }, close: vi.fn() };
    const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const resolve = vi.fn(async () => "https://x/fraiche.pdf");
    const { user, getByRole } = await renderFile(resolve);

    await user.click(getByRole("button", { name: "messages.file.open" }));

    await waitFor(() => expect(tab.location.href).toBe("https://x/fraiche.pdf"));
    expect(resolve).toHaveBeenCalledWith("m-1");
    expect(tab.opener).toBeNull();
    open.mockRestore();
  });

  it("dit l'échec plutôt que d'ouvrir le 403 du storage", async () => {
    const tab = { opener: {}, location: { href: "" }, close: vi.fn() };
    const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const { user, getByRole, findByText } = await renderFile(noResolve);

    await user.click(getByRole("button", { name: "messages.file.open" }));

    expect(await findByText("messages.file.openError")).toBeInTheDocument();
    expect(tab.close).toHaveBeenCalledOnce();
    expect(tab.location.href).toBe("");
    open.mockRestore();
  });

  // Réessayer ne servirait à rien : c'est au navigateur qu'il faut toucher.
  it("dit l'onglet bloqué par le navigateur autrement qu'un fichier introuvable", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { user, getByRole, findByText } = await renderFile(noResolve);

    await user.click(getByRole("button", { name: "messages.file.open" }));

    expect(await findByText("messages.file.popupBlocked")).toBeInTheDocument();
    open.mockRestore();
  });

  it("n'ouvre qu'un onglet tant que la re-signature traîne", async () => {
    const tab = { closed: false, opener: {}, location: { href: "" }, close: vi.fn() };
    const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    let release: (url: string) => void = () => {};
    const resolve = vi.fn(
      () =>
        new Promise<string>((resolveUrl) => {
          release = resolveUrl;
        }),
    );
    const { user, getByRole } = await renderFile(resolve);
    const button = getByRole("button", { name: "messages.file.open" });

    await user.click(button);
    await user.click(button);
    release("https://x/fraiche.pdf");

    await waitFor(() => expect(button).toBeEnabled());
    expect(open).toHaveBeenCalledOnce();
    open.mockRestore();
  });

  /**
   * Un type que ce client ne connaît pas encore ne se rend pas en lecteur : le DTO n'est pas validé
   * côté client, et le vieux repli « tout le reste est une vidéo » affichait un lecteur cassé.
   */
  it("rend un type inconnu en libellé neutre, jamais en lecteur", async () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const dto = { ...message(null), type: "STICKER", content: null, media: pdf } as unknown;
    const { container, getByText } = await renderInRoute(
      <MessageBubble message={dto as MessageDto} mine={false} resolveMediaUrl={noResolve} />,
      { path: "/messages", links: LINKS },
    );

    expect(getByText("messages.unsupported")).toBeInTheDocument();
    expect(container.querySelector("img, audio, video, button")).toBeNull();
  });
});

/**
 * Sur l'aplat `accent-fill` d'une bulle à soi, seul le blanc tient AA (4.58:1) : `text-mid` y tombe
 * à 2.22, `error-on` à 1.91. Le média suit le texte de la bulle (#949).
 */
describe("MessageBubble — un média sur l'aplat d'une bulle à soi (#949)", () => {
  const pdf = {
    url: "https://x/programme.pdf",
    fileName: "programme.pdf",
    mimeType: "application/pdf",
    sizeBytes: 320 * 1024,
    durationSeconds: 12,
  };

  function renderMedia(type: string, mine: boolean) {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const dto = { ...message(null), type, content: null, media: pdf } as unknown as MessageDto;
    return renderInRoute(<MessageBubble message={dto} mine={mine} resolveMediaUrl={noResolve} />, {
      path: "/messages",
      links: LINKS,
    });
  }

  it("passe la taille et l'icône d'un fichier au blanc", async () => {
    const { container, getByText } = await renderMedia("FILE", true);

    expect(getByText("common.fileSize.kilobytes")).toHaveClass("text-cmv-text-on-fill");
    expect(container.querySelector("svg")?.parentElement).toHaveClass("text-cmv-text-on-fill");
  });

  it("dit un type inconnu en blanc", async () => {
    const { getByText } = await renderMedia("STICKER", true);

    expect(getByText("messages.unsupported")).toHaveClass("text-cmv-text-on-fill");
  });

  it("dit en blanc qu'une note vocale ne se lit plus", async () => {
    const { container, findByText } = await renderMedia("AUDIO", true);

    fireEvent.error(container.querySelector("audio") as HTMLAudioElement);

    expect(await findByText("common.mediaUnavailable")).toHaveClass("text-cmv-text-on-fill");
  });

  it("garde les couleurs de carte dans une bulle reçue", async () => {
    const { container, getByText } = await renderMedia("FILE", false);

    expect(getByText("common.fileSize.kilobytes")).toHaveClass("text-cmv-text-mid");
    expect(container.querySelector("svg")?.parentElement).toHaveClass("text-cmv-error-on");
  });
});

/**
 * Un avis n'est pas une parole : le serveur le pose. Ce qui s'éprouve ici est qu'il ne se DÉGUISE
 * pas en message — ni bulle alignée, ni couleur d'auteur — tout en gardant le lien qui est sa seule
 * raison d'être.
 */
describe("MessageBubble — les avis de débrief", () => {
  function renderNotice(type: MessageDto["type"], mine: boolean) {
    vi.mocked(useActingCapability).mockReturnValue("coach");
    const dto = {
      ...message(feedbackAttachment),
      type,
      content: null,
      media: null,
    } as MessageDto;
    return renderInRoute(<MessageBubble message={dto} mine={mine} resolveMediaUrl={noResolve} />, {
      path: "/messages",
      links: LINKS,
    });
  }

  it("dit ce qui s'est passé, et mène au débrief", async () => {
    const { queryByText } = await renderNotice("FEEDBACK_CREATED", false);

    expect(queryByText("messages.feedback.created")).not.toBeNull();
    expect(queryByText(FEEDBACK_LABEL)).not.toBeNull();
  });

  it("distingue un dépôt d'un complément", async () => {
    const { queryByText } = await renderNotice("FEEDBACK_UPDATED", false);

    expect(queryByText("messages.feedback.updated")).not.toBeNull();
    expect(queryByText("messages.feedback.created")).toBeNull();
  });

  /**
   * `mine` ne doit RIEN changer : un avis reste au bord de l'athlète, dont il annonce le geste.
   * Renvoyé à droite chez lui, « Débrief déposé » se lirait comme une phrase qu'il aurait tapée —
   * et `self-end` est précisément ce qui produirait cet alignement.
   */
  it("reste au même bord, que le lecteur soit l'auteur du geste ou non", async () => {
    const auteur = await renderNotice("FEEDBACK_CREATED", true);
    const lecteur = await renderNotice("FEEDBACK_CREATED", false);

    expect(auteur.container.querySelector(".self-end")).toBeNull();
    expect(auteur.container.textContent).toBe(lecteur.container.textContent);
  });

  // Le libellé se lit AVANT le lien : ce qui s'est passé, puis où aller le voir.
  it("place le libellé avant le lien, sur une seule ligne", async () => {
    const { container } = await renderNotice("FEEDBACK_CREATED", false);

    expect(container.textContent).toBe(`messages.feedback.created${FEEDBACK_LABEL}`);
  });
});

describe("MessageBubble — le bord", () => {
  it("range ses propres messages à droite, ceux de l'autre à gauche", async () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const mine = await renderInRoute(
      <MessageBubble message={message(null)} mine resolveMediaUrl={noResolve} />,
      { path: "/messages", links: LINKS },
    );

    expect(mine.container.querySelector(".self-end")).not.toBeNull();
    expect(mine.container.querySelector(".self-start")).toBeNull();
  });

  // Un avis dont la cible a disparu garde son libellé, sans lien mort.
  it("garde le libellé d'un avis dont le débrief a disparu, sans puce", async () => {
    vi.mocked(useActingCapability).mockReturnValue("coach");
    const dto = { ...message(null), type: "FEEDBACK_CREATED", content: null } as MessageDto;
    const { container } = await renderInRoute(
      <MessageBubble message={dto} mine={false} resolveMediaUrl={noResolve} />,
      { path: "/messages", links: LINKS },
    );

    expect(container.textContent).toBe("messages.feedback.created");
  });
});

describe("MessageBubble — l'auteur, à plusieurs (#612)", () => {
  const renderWithAuthor = (author: { name: string | null } | null) =>
    renderInRoute(
      <MessageBubble
        message={message(null)}
        mine={false}
        author={author}
        resolveMediaUrl={noResolve}
      />,
      { path: "/messages", links: LINKS },
    );

  it("nomme l'auteur en tête de bulle", async () => {
    const view = await renderWithAuthor({ name: "M" });

    expect(view.getByText("M")).toBeInTheDocument();
  });

  // Un auteur dont la ligne de participant est partie avec son compte (MC-18).
  it("rend « — » pour un auteur qu'on ne connaît plus", async () => {
    const view = await renderWithAuthor({ name: null });

    expect(view.getByText("—")).toBeInTheDocument();
  });

  it("ne nomme personne quand on ne le lui demande pas", async () => {
    const view = await renderWithAuthor(null);

    expect(view.queryByText("—")).toBeNull();
  });
});
