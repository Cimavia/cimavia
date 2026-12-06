import { MessageAttachmentType, type MessageDto } from "@cmv/shared";
import { cmvColors } from "@cmv/tokens";
import { router } from "expo-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MessageBubble } from "@/feature/message/component/MessageBubble";
import { useActingCapability } from "@/shared/hook/useExercisedCapability";
import { press, renderRn } from "@/test/render";

vi.mock("expo-router", () => ({ router: { push: vi.fn() } }));
vi.mock("@/shared/hook/useExercisedCapability", () => ({ useActingCapability: vi.fn() }));
// Le lecteur a ses propres tests, et le vrai ne demande sa re-signature que sur une lecture qui
// casse — hors d'atteinte sans pont natif. Le double la demande au tap : ce qui s'éprouve ici est
// QUEL média la bulle fait re-signer.
vi.mock("@/shared/component/CmvAudioPlayer", () => ({
  CmvAudioPlayer: ({
    resolveUrl,
    tone,
  }: {
    resolveUrl: () => Promise<string | null>;
    tone?: string;
  }) => <button type="button" data-audio data-tone={tone} onClick={() => void resolveUrl()} />,
}));
// NativeWind ne pose pas `className` dans le DOM de test : le texte l'expose sur `data-class`, pour
// que la couleur d'un média sur l'aplat d'une bulle à soi se lise (#949).
vi.mock("@/shared/component/CmvText", async () => ({
  CmvText: (await import("@/test/cmv-text-double")).CmvTextWithClass,
}));

/**
 * En `cimode`, i18next rend la CLÉ : la puce s'affirme donc sur la clé choisie, pas sur le
 * français du catalogue — qui peut être reformulé sans qu'aucune régression n'ait eu lieu.
 */
const SESSION_LABEL = "messages.attachment.session";
const FEEDBACK_LABEL = "messages.attachment.feedback";

function message(attachment: MessageDto["attachment"]): MessageDto {
  return {
    id: "m-1",
    senderId: "coach-1",
    type: "TEXT",
    content: "bien joué",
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

beforeEach(() => {
  vi.mocked(router.push).mockClear();
});

// Aucune URL n'expire dans ces tests : la re-signature a les siens (`useFreshMediaUrl`).
const noResolve = async () => null;

describe("MessageBubble — la puce « à propos de… »", () => {
  it("ne rend aucune puce sur un message qui ne porte sur rien", () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const { queryByText } = renderRn(
      <MessageBubble message={message(null)} mine={false} resolveMediaUrl={noResolve} />,
    );

    expect(queryByText(SESSION_LABEL)).toBeNull();
    expect(queryByText(FEEDBACK_LABEL)).toBeNull();
  });

  it("mène l'athlète à la séance citée", () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const { getByRole } = renderRn(
      <MessageBubble
        message={message(sessionAttachment)}
        mine={false}
        resolveMediaUrl={noResolve}
      />,
    );

    press(getByRole("link", { name: SESSION_LABEL }));
    expect(router.push).toHaveBeenCalledWith("/session/s1");
  });

  it("mène l'athlète à son débrief quand c'est lui qui est cité", () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const { getByRole } = renderRn(
      <MessageBubble
        message={message(feedbackAttachment)}
        mine={false}
        resolveMediaUrl={noResolve}
      />,
    );

    press(getByRole("link", { name: FEEDBACK_LABEL }));
    expect(router.push).toHaveBeenCalledWith("/session/s1/feedback");
  });

  /**
   * Le cas qui compte : c'est l'athlète qui cite une séance, et c'est le coach qui lit ce message.
   * Il n'existe aucune page de séance côté coach — l'y envoyer serait un cul-de-sac, alors que le
   * débrief est l'endroit où il a quelque chose à en faire.
   */
  it("mène le coach au débrief, même quand c'est une séance qui est citée", () => {
    vi.mocked(useActingCapability).mockReturnValue("coach");
    const { getByRole } = renderRn(
      <MessageBubble
        message={message(sessionAttachment)}
        mine={false}
        resolveMediaUrl={noResolve}
      />,
    );

    press(getByRole("link", { name: SESSION_LABEL }));
    expect(router.push).toHaveBeenCalledWith("/feedbacks/s1");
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
    durationSeconds: 12,
  };

  function renderMedia(type: MessageDto["type"], mine = false, served = media) {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const dto = { ...message(null), type, content: null, media: served } as MessageDto;
    return renderRn(<MessageBubble message={dto} mine={mine} resolveMediaUrl={noResolve} />);
  }

  const classOf = (element: Element) => element.getAttribute("data-class") ?? "";
  const pdf = { ...media, fileName: "plan.pdf", mimeType: "application/pdf", sizeBytes: 2_048 };

  /**
   * Sur l'aplat `accent-fill` d'une bulle à soi, seul le blanc tient AA (4.58:1) : `text-hi` y
   * tombe à 3.85, `text-mid` à 2.22. Le média suit le texte de la bulle (#949).
   */
  describe("sur l'aplat d'une bulle à soi (#949)", () => {
    const WHITE = cmvColors.text["on-fill"];

    it("passe le nom, la taille et l'icône d'un fichier au blanc", () => {
      const { getByText, container } = renderMedia("FILE", true, pdf);

      expect(classOf(getByText("plan.pdf"))).toContain("text-cmv-text-on-fill");
      expect(classOf(getByText("common.fileSize.kilobytes"))).toContain("text-cmv-text-on-fill");
      expect(container.querySelector("[data-icon]")?.getAttribute("data-color")).toBe(WHITE);
    });

    it("passe la pastille vidéo sans vignette au blanc, durée comprise", () => {
      const { getByText, container } = renderMedia("VIDEO", true);

      expect(classOf(getByText("media.video.label"))).toContain("text-cmv-text-on-fill");
      expect(classOf(getByText("0:12"))).toContain("text-cmv-text-on-fill");
      expect(container.querySelector('[data-icon="play-circle"]')?.getAttribute("data-color")).toBe(
        WHITE,
      );
    });

    it("pose la note vocale sur l'aplat", () => {
      const { container } = renderMedia("AUDIO", true);

      expect(container.querySelector("[data-audio]")?.getAttribute("data-tone")).toBe("fill");
    });

    it("dit un type inconnu en blanc", () => {
      const { getByText } = renderMedia("STICKER" as MessageDto["type"], true);

      expect(classOf(getByText("messages.unsupported"))).toContain("text-cmv-text-on-fill");
    });

    it("garde les couleurs de carte dans une bulle reçue", () => {
      const { getByText, container } = renderMedia("FILE", false, pdf);

      expect(classOf(getByText("plan.pdf"))).toContain("text-cmv-text-hi");
      expect(classOf(getByText("common.fileSize.kilobytes"))).toContain("text-cmv-text-mid");
      expect(container.querySelector("[data-icon]")?.getAttribute("data-color")).toBe(
        cmvColors.error.on,
      );
      expect(
        renderMedia("AUDIO").container.querySelector("[data-audio]")?.getAttribute("data-tone"),
      ).toBe("card");
    });
  });

  it("ne rend pas le texte d'un média", () => {
    expect(renderMedia("AUDIO").queryByText("bien joué")).toBeNull();
    expect(renderMedia("VIDEO").queryByText("bien joué")).toBeNull();
    expect(renderMedia("IMAGE").queryByText("bien joué")).toBeNull();
  });

  it("rend une photo par une image", () => {
    const { container } = renderMedia("IMAGE");
    expect(container.querySelector("img")).not.toBeNull();
  });

  it("fait re-signer la note vocale par l'id de SON message", () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const resolve = vi.fn(async () => null);
    const dto = { ...message(null), type: "AUDIO", content: null, media } as MessageDto;
    const { container } = renderRn(
      <MessageBubble message={dto} mine={false} resolveMediaUrl={resolve} />,
    );

    press(container.querySelector("[data-audio]") as Element);

    expect(resolve).toHaveBeenCalledWith("m-1");
  });

  it("rend un fichier joint par son nom et sa taille (#771)", () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const file = { ...media, fileName: "plan.pdf", mimeType: "application/pdf", sizeBytes: 2_048 };
    const dto = { ...message(null), type: "FILE", content: null, media: file } as MessageDto;
    const { getByText } = renderRn(
      <MessageBubble message={dto} mine={false} resolveMediaUrl={noResolve} />,
    );

    expect(getByText("plan.pdf")).toBeTruthy();
    expect(getByText("common.fileSize.kilobytes")).toBeTruthy();
  });

  /**
   * Un type que ce binaire ne connaît pas — l'API en a appris un depuis sa sortie. Il se DIT, au
   * lieu de tomber dans le lecteur vidéo, qui donnait une pastille ne lisant rien.
   */
  it("dit qu'un type inconnu ne s'affiche pas, sans lecteur", () => {
    const { container, getByText } = renderMedia("STICKER" as MessageDto["type"]);

    expect(getByText("messages.unsupported")).toBeTruthy();
    expect(container.querySelector('[data-icon="play-circle"]')).toBeNull();
  });

  /** Un message média sans média servi ne rend rien plutôt qu'un lecteur vide. */
  it("ne rend aucun lecteur sur un média absent", () => {
    vi.mocked(useActingCapability).mockReturnValue("athlete");
    const dto = { ...message(null), type: "IMAGE", content: null, media: null } as MessageDto;
    const { container } = renderRn(
      <MessageBubble message={dto} mine={false} resolveMediaUrl={noResolve} />,
    );

    expect(container.querySelector("img")).toBeNull();
  });
});

/**
 * Un avis n'est pas une parole : le serveur le pose. Ce qui s'éprouve ici est qu'il ne se DÉGUISE
 * pas en message de l'athlète, tout en gardant le lien qui est sa seule raison d'être.
 */
describe("MessageBubble — les avis de débrief", () => {
  function renderNotice(type: MessageDto["type"], mine: boolean) {
    vi.mocked(useActingCapability).mockReturnValue("coach");
    const dto = { ...message(feedbackAttachment), type, content: null } as MessageDto;
    return renderRn(<MessageBubble message={dto} mine={mine} resolveMediaUrl={noResolve} />);
  }

  it("dit ce qui s'est passé, et garde la puce qui mène au débrief", () => {
    const { queryByText } = renderNotice("FEEDBACK_CREATED", false);

    expect(queryByText("messages.feedback.created")).not.toBeNull();
    expect(queryByText(FEEDBACK_LABEL)).not.toBeNull();
  });

  it("distingue un dépôt d'un complément", () => {
    const { queryByText } = renderNotice("FEEDBACK_UPDATED", false);

    expect(queryByText("messages.feedback.updated")).not.toBeNull();
    expect(queryByText("messages.feedback.created")).toBeNull();
  });

  // La puce reste cliquable : un avis qui ne mène nulle part ne servirait à rien.
  it("mène au débrief quand on presse sa puce", () => {
    const { getByRole } = renderNotice("FEEDBACK_CREATED", false);

    press(getByRole("link", { name: FEEDBACK_LABEL }));

    expect(vi.mocked(router.push)).toHaveBeenCalledWith("/feedbacks/s1");
  });

  it("dit l'avis sans puce quand il ne porte sur rien", () => {
    vi.mocked(useActingCapability).mockReturnValue("coach");
    const dto = { ...message(null), type: "FEEDBACK_CREATED", content: null } as MessageDto;
    const { container } = renderRn(
      <MessageBubble message={dto} mine={false} resolveMediaUrl={noResolve} />,
    );

    expect(container.textContent).toBe("messages.feedback.created");
  });

  // Le libellé se lit AVANT le lien : ce qui s'est passé, puis où aller le voir.
  it("place le libellé avant le lien", () => {
    const { container } = renderNotice("FEEDBACK_CREATED", false);

    expect(container.textContent).toBe(`messages.feedback.created${FEEDBACK_LABEL}`);
  });

  /**
   * `mine` ne doit RIEN changer : un avis reste au bord de l'athlète, dont il annonce le geste.
   * Renvoyé de son côté, « Débrief déposé » se lirait comme une phrase qu'il aurait tapée.
   */
  it("se rend pareil, que le lecteur soit l'auteur du geste ou non", () => {
    // Comparé sur le CONTENU de chaque rendu, et non par une requête par texte : les deux vivent
    // dans le même document, une recherche globale trouverait les deux à la fois.
    const auteur = renderNotice("FEEDBACK_CREATED", true).container.textContent;
    const lecteur = renderNotice("FEEDBACK_CREATED", false).container.textContent;

    expect(auteur).toContain("messages.feedback.created");
    expect(auteur).toBe(lecteur);
  });
});

describe("MessageBubble — l'auteur, à plusieurs (#612)", () => {
  const text = { ...message(null), content: "Comment s'est passé le renfo ?" };

  it("nomme l'auteur d'une bulle reçue", () => {
    const { queryByText } = renderRn(
      <MessageBubble
        message={text}
        mine={false}
        author={{ name: "Marc" }}
        resolveMediaUrl={noResolve}
      />,
    );

    expect(queryByText("Marc")).not.toBeNull();
  });

  // Un compte effacé (MC-18) : on ne devine pas un nom.
  it("rend « — » pour un auteur qui n'a plus de nom", () => {
    const { queryByText } = renderRn(
      <MessageBubble
        message={text}
        mine={false}
        author={{ name: null }}
        resolveMediaUrl={noResolve}
      />,
    );

    expect(queryByText("—")).not.toBeNull();
  });

  it("ne nomme personne sans auteur à dire", () => {
    const { container } = renderRn(
      <MessageBubble message={text} mine={false} resolveMediaUrl={noResolve} />,
    );

    expect(container.textContent).toBe("Comment s'est passé le renfo ?");
  });
});
