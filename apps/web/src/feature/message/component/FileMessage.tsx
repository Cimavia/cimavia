import { FILE_SIZE_LABEL_KEY, fileSizeOf, type MessageMediaDto } from "@cmv/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { IoDocumentTextOutline } from "react-icons/io5";
import { MEDIA_TONE, type MediaTone, useToast } from "@/shared/component";
import { type OpenInNewTabOutcome, openInNewTab } from "@/shared/lib/open-in-new-tab";
import { cn } from "@/shared/util/cn.util";

// Ce qui se dit quand l'onglet n'a pas reçu le fichier. Un onglet refermé par l'utilisateur, lui,
// n'appelle rien.
const FAILURE_KEY: Partial<Record<OpenInNewTabOutcome, string>> = {
  blocked: "messages.file.popupBlocked",
  failed: "messages.file.openError",
};

type FileMessageProps = {
  media: MessageMediaDto;
  /** L'URL ouvrable à l'instant du clic, re-signée si celle du fil a expiré (#304). */
  resolveUrl: () => Promise<string | null>;
  /** Le fond sous le fichier (#949) : une carte, ou l'aplat d'une bulle à soi. */
  tone?: MediaTone | undefined;
};

/**
 * Fichier joint d'un message (#771) : son nom et sa taille, comme la maquette `conversation_1_1`
 * le dessine. Un fichier ne se lit pas dans la bulle, il s'OUVRE — dans un onglet, où le
 * navigateur montre le PDF lui-même.
 *
 * L'URL du fil n'est jamais ouverte telle quelle : périmée, elle mènerait au 403 du storage, en
 * XML brut — la dette V-2, à laquelle ce fichier n'ajoute pas de cas.
 */
export function FileMessage({ media, resolveUrl, tone = "card" }: Readonly<FileMessageProps>) {
  const { t } = useTranslation();
  const toast = useToast();
  const [opening, setOpening] = useState(false);
  const size = fileSizeOf(media.sizeBytes);

  // Un clic à la fois : un second pendant la re-signature ouvrirait un second onglet.
  const open = async () => {
    setOpening(true);
    const failureKey = FAILURE_KEY[await openInNewTab(resolveUrl)];
    setOpening(false);
    if (failureKey != null) toast.error(t(failureKey));
  };

  return (
    <button
      type="button"
      onClick={() => void open()}
      disabled={opening}
      aria-busy={opening}
      aria-label={t("messages.file.open", { fileName: media.fileName })}
      title={t("messages.file.open", { fileName: media.fileName })}
      className="flex w-52 max-w-full items-center gap-cmv-md text-left disabled:cursor-progress"
    >
      {/* L'icône garde le rouge du PDF sur une carte ; sur l'aplat, `error-on` sur `error-soft`
          tombe à 1.88:1, et le blanc y tient 4.50 (≥ 3:1 pour une icône seule). */}
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-cmv-md bg-cmv-error-soft",
          tone === "fill" ? "text-cmv-text-on-fill" : "text-cmv-error-on",
        )}
      >
        <IoDocumentTextOutline size={18} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-semibold">{media.fileName}</span>
        <span className={cn("text-cmv-caption", MEDIA_TONE[tone].muted)}>
          {t(FILE_SIZE_LABEL_KEY[size.unit], { value: size.value })}
        </span>
      </span>
    </button>
  );
}
