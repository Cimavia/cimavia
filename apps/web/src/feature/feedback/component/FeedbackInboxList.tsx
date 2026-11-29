import {
  type CoachFeedbackSummaryDto,
  comparableText,
  FeedbackInboxSegment,
  replyBadge,
} from "@cmv/shared";
import { useTranslation } from "react-i18next";
import type { useFeedbackInbox } from "@/feature/feedback/hook/useFeedbacks";
import {
  CmvAvatar,
  CmvBadge,
  CmvEmptyState,
  CmvErrorState,
  type CmvPageLoad,
  CmvPageLoadRow,
  CmvSegmented,
  CmvTextField,
} from "@/shared/component";
import { useAthleteLabel } from "@/shared/hook/useAthleteLabel";
import { authClient } from "@/shared/lib/auth";
import { cn } from "@/shared/util/cn.util";
import { formatDate } from "@/shared/util/date.util";

/** « À traiter » d'abord, la file que le coach vient vider (#202) ; « Tous » au bout. */
const INBOX_SEGMENTS = [
  { value: FeedbackInboxSegment.TODO, labelKey: "feedback.inbox.filter.todo" },
  { value: FeedbackInboxSegment.UNREAD, labelKey: "feedback.inbox.filter.unread" },
  { value: FeedbackInboxSegment.ALL, labelKey: "feedback.inbox.filter.all" },
] as const;

/** Le vide d'un segment sans recherche : chacun dit ce qu'il trie, aucun ne dit « rien reçu ». */
const EMPTY_SEGMENT = {
  [FeedbackInboxSegment.TODO]: {
    title: "feedback.inbox.allDone.title",
    description: "feedback.inbox.allDone.description",
  },
  [FeedbackInboxSegment.UNREAD]: {
    title: "feedback.inbox.allRead.title",
    description: "feedback.inbox.allRead.description",
  },
  [FeedbackInboxSegment.ALL]: {
    title: "feedback.empty.title",
    description: "feedback.empty.description",
  },
} as const;

type InboxQuery = Pick<
  ReturnType<typeof useFeedbackInbox>,
  "data" | "isPending" | "isPlaceholderData" | "isError" | "refetch" | "hasNextPage"
>;

type FeedbackInboxListProps = {
  inbox: InboxQuery;
  nextPage: CmvPageLoad;
  /** Ce qui reste à traiter, compté par l'API sur toute la boîte. `null` tant qu'inconnu. */
  toProcess: number | null;
  openedId: string | null;
  segment: FeedbackInboxSegment;
  onSegment: (segment: FeedbackInboxSegment) => void;
  /** Le champ, à chaque frappe. */
  search: string;
  /** Le terme qui a produit la liste : la recherche part retardée, le champ va devant. */
  searched: string;
  onSearch: (search: string) => void;
  onOpen: (feedback: CoachFeedbackSummaryDto) => void;
};

/**
 * La colonne de gauche de la boîte de réception : ce qui reste à traiter, les trois segments, la
 * recherche, puis les débriefs — servis par l'API, par pages (#201).
 *
 * Le titre « Débriefs » de la maquette n'est PAS repris ici : `AppShell` le porte déjà en tête
 * de page, et l'écrire deux fois à dix centimètres d'écart ne dit rien de plus. Ce que la colonne
 * garde de la planche, c'est ce qu'elle seule sait : combien attendent, et sur quoi on filtre.
 *
 * Le compteur suit « À traiter » (#202), pas les non-lus : c'est le travail qui reste. Il est
 * compté par l'API, la page chargée n'étant pas la boîte.
 *
 * La recherche porte sur le NOM DE L'ATHLÈTE, pas sur le titre de séance ni sur le texte du
 * débrief : un coach qui cherche ici cherche quelqu'un, et élargir la recherche au contenu ferait
 * remonter des lignes sans que rien à l'écran n'explique pourquoi. L'API la compare comme
 * `searchMatcher`, sans casse ni accent : « lea » trouve « Léa ».
 */
export function FeedbackInboxList({
  inbox,
  nextPage,
  toProcess,
  openedId,
  segment,
  onSegment,
  search,
  searched,
  onSearch,
  onOpen,
}: Readonly<FeedbackInboxListProps>) {
  const { t } = useTranslation();
  const feedbacks = inbox.data ?? [];

  return (
    <div className="flex w-80 shrink-0 flex-col overflow-hidden border-cmv-border border-r">
      <div className="flex flex-col gap-cmv-sm border-cmv-border border-b px-cmv-md py-cmv-md">
        {/* Inconnu, le compte ne s'écrit pas : « 0 à traiter » sur une panne serait un mensonge. */}
        {toProcess == null ? null : (
          <p className="text-cmv-caption text-cmv-text-mid">
            {t("feedback.inbox.toProcessCount", { count: toProcess })}
          </p>
        )}
        <CmvSegmented
          ariaLabel={t("feedback.inbox.filterLabel")}
          options={INBOX_SEGMENTS.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
          }))}
          value={segment}
          onChange={onSegment}
        />
        {/* `type="search"` : le navigateur donne la croix d'effacement, qu'on n'a pas à redessiner. */}
        <CmvTextField
          label={t("feedback.inbox.searchLabel")}
          name="feedbackSearch"
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder={t("feedback.inbox.searchPlaceholder")}
        />
      </div>

      <div className="flex flex-1 flex-col overflow-y-auto">
        <InboxState inbox={inbox} segment={segment} searched={searched} />

        {feedbacks.map((feedback) => (
          <InboxRow
            key={feedback.id}
            feedback={feedback}
            opened={feedback.id === openedId}
            onOpen={onOpen}
          />
        ))}

        {inbox.hasNextPage ? (
          <div className="p-cmv-md">
            <CmvPageLoadRow
              pages={nextPage}
              loadingLabel={t("feedback.inbox.next.loading")}
              errorLabel={t("feedback.inbox.next.error")}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Ce que la colonne dit quand elle n'a pas de ligne à montrer : chargement, panne, ou un vide qui
 * répond à la question posée. « Aucun athlète trouvé » sur une recherche, « tout est traité » sur
 * « À traiter » — dire « tout est lu » à quelqu'un qui vient de taper un nom introuvable serait
 * une réponse à une question qu'il n'a pas posée, et « aucun débrief » sur une panne un mensonge.
 *
 * Le vide se lit sur le terme qui a produit la liste (`searched`), pas sur le champ : pendant que
 * la recherche attend la fin du mot, la liste est encore celle du terme d'avant. Et une liste vide
 * gardée à l'écran le temps que la suivante arrive (`isPlaceholderData`) ne dit encore rien.
 *
 * La panne ne remplace la liste que quand il n'y a rien à montrer : un sondage raté garde les
 * débriefs déjà chargés, le suivant rattrape.
 */
function InboxState({
  inbox,
  segment,
  searched,
}: Readonly<{ inbox: InboxQuery; segment: FeedbackInboxSegment; searched: string }>) {
  const { t } = useTranslation();
  if (inbox.data == null && inbox.isError) {
    return (
      <div className="p-cmv-lg">
        <CmvErrorState
          title={t("common.errorTitle")}
          description={t("common.errorDescription")}
          retryLabel={t("common.retry")}
          onRetry={() => inbox.refetch()}
        />
      </div>
    );
  }
  if ((inbox.data ?? []).length > 0) return null;
  if (inbox.isPending || inbox.isPlaceholderData) {
    return <p className="p-cmv-lg text-cmv-text-mid">{t("common.loading")}</p>;
  }

  const empty = EMPTY_SEGMENT[segment];
  return (
    <div className="p-cmv-lg">
      {comparableText(searched) === "" ? (
        <CmvEmptyState title={t(empty.title)} description={t(empty.description)} />
      ) : (
        <CmvEmptyState
          title={t("feedback.inbox.noMatch.title")}
          description={t("feedback.inbox.noMatch.description", { query: searched.trim() })}
        />
      )}
    </div>
  );
}

function InboxRow({
  feedback,
  opened,
  onOpen,
}: Readonly<{
  feedback: CoachFeedbackSummaryDto;
  opened: boolean;
  onOpen: (feedback: CoachFeedbackSummaryDto) => void;
}>) {
  const { t } = useTranslation();
  const athleteLabel = useAthleteLabel();
  const viewerId = authClient.useSession().data?.user.id;

  return (
    <button
      type="button"
      onClick={() => onOpen(feedback)}
      className={cn(
        "flex gap-cmv-sm border-cmv-border border-b px-cmv-md py-cmv-sm text-left transition-colors",
        opened ? "bg-cmv-surface" : "hover:bg-cmv-surface",
      )}
    >
      <CmvAvatar name={feedback.athleteName} />

      <div className="flex min-w-0 flex-1 flex-col gap-cmv-xs">
        <div className="flex items-center gap-cmv-sm">
          <span className="flex-1 truncate text-cmv-body text-cmv-text-hi">
            {athleteLabel(feedback.athleteId, feedback.athleteName)}
          </span>
          {feedback.coachReadAt == null ? (
            <CmvBadge variant="accent">{t("feedback.unread")}</CmvBadge>
          ) : null}
          {/* « Répondu » reste un BADGE à côté du segment « À traiter » (#202) : le segment trie,
              le badge dit sur la ligne QUI a répondu — un autre Coach, nommé (#610). Dérivé côté
              serveur (`firstReply`), donc jamais à tenir cohérent ici. */}
          <ReplyBadge feedback={feedback} viewerId={viewerId} />
        </div>

        <span className="truncate text-cmv-caption text-cmv-text-mid">
          {feedback.sessionTitle} · {formatDate(feedback.scheduledDate)}
        </span>

        {/* Un aperçu, pas le débrief entier — et « — » plutôt qu'un blanc : un débrief peut
            n'être que des médias, ce qui est un état, pas une absence de ligne. */}
        <span className="line-clamp-2 text-cmv-caption text-cmv-text-lo">
          {feedback.content ?? "—"}
        </span>

        {feedback.mediaCount > 0 ? (
          <span className="text-cmv-caption text-cmv-text-lo">
            {t("feedback.mediaCount", { count: feedback.mediaCount })}
          </span>
        ) : null}
      </div>
    </button>
  );
}

/** « Répondu », ou « Répondu par M » quand la première réponse est celle d'un autre Coach (#610). */
function ReplyBadge({
  feedback,
  viewerId,
}: Readonly<{ feedback: CoachFeedbackSummaryDto; viewerId: string | undefined }>) {
  const { t } = useTranslation();
  const badge = replyBadge(feedback, viewerId);
  if (badge == null) return null;
  return (
    <CmvBadge variant="success">
      {badge.by == null ? t("feedback.replied") : t("feedback.repliedBy", { name: badge.by })}
    </CmvBadge>
  );
}
