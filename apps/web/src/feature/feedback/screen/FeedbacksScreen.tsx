import {
  type CoachFeedbackSummaryDto,
  type FeedbackInboxFilter,
  FeedbackInboxSegment,
  openedFeedback,
} from "@cmv/shared";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AthleteSheetPanel } from "@/feature/athlete/component/AthleteSheetPanel";
import { FeedbackInboxList } from "@/feature/feedback/component/FeedbackInboxList";
import { FeedbackReadingPane } from "@/feature/feedback/component/FeedbackReadingPane";
import {
  useFeedback,
  useFeedbackCounts,
  useFeedbackInbox,
  useMarkFeedbackRead,
  useSessionFeedback,
} from "@/feature/feedback/hook/useFeedbacks";
import { useNextInboxPage } from "@/feature/feedback/hook/useNextInboxPage";
import { AppShell } from "@/feature/shell";
import { CmvEmptyState, CmvErrorState } from "@/shared/component";
import { useDebouncedValue } from "@/shared/hook/useDebouncedValue";
import { ApiError } from "@/shared/lib/api";

// `getRouteApi` plutôt qu'un import de `Route` : l'écran est importé PAR la route, l'inverse
// fermerait le cycle. Le typage des search params est conservé.
const route = getRouteApi("/feedbacks");

/** Le temps de laisser finir un mot : la recherche part à l'API (#201), pas à chaque touche. */
const SEARCH_DEBOUNCE_MS = 300;

/**
 * Les débriefs reçus, en BOÎTE DE RÉCEPTION (#121) : la liste à gauche, le débrief ouvert à
 * droite, tous deux visibles en même temps.
 *
 * C'était une liste de cartes qu'un tiroir recouvrait. Le motif de la maquette
 * (`coach_debrief.dc.html`) n'est pas un habillage : le coach traite ses débriefs à la suite, et
 * un tiroir l'obligeait à fermer pour retrouver où il en était.
 */
export function FeedbacksScreen() {
  const { t } = useTranslation();
  return (
    <AppShell title={t("feedback.inbox.title")} subtitle={t("feedback.inbox.subtitle")}>
      <FeedbackInbox />
    </AppShell>
  );
}

/**
 * La boîte elle-même : ce qu'on trie, ce qu'on lit, et la fiche qu'on consulte au passage.
 *
 * Servie par l'API, par pages (#201) : le segment et la recherche y partent, et la liste rendue
 * est celle qu'elle a choisie. Elle se monte donc d'emblée — c'est elle qui dit le chargement, la
 * panne et le vide, qui dépendent du segment : « Tout est traité » n'est pas « Aucun débrief ».
 *
 * « À traiter » par défaut (#202) : non lu, ou sans réponse d'aucun Coach. C'est la file que le
 * coach vient vider ; « Tous » reste à un clic.
 *
 * Le débrief ouvert est porté par l'URL (`?feedback=<id>`, ou `?session=<id>` depuis la puce
 * « à propos de… »), pour que le tableau de suivi et la messagerie puissent y mener directement.
 * Conséquence : l'ouverture peut venir d'un clic OU d'une URL, donc le marquage « lu » ne peut pas
 * vivre dans le gestionnaire de clic — il vit dans l'effet ci-dessous, seul chemin pour les deux.
 *
 * Le SEGMENT, la RECHERCHE et la FICHE ouverte restent en état d'écran : ce ne sont pas des
 * destinations. Personne ne lie vers « les débriefs non lus de Cédric », alors qu'on lie vers UN
 * débrief — c'est ce qui décide, pas une préférence pour l'URL ou le `useState`. Corollaire voulu :
 * arriver par un lien ouvre toujours son débrief, même si le segment le cacherait de la liste,
 * parce que le volet se résout par son id, et non dans la page chargée.
 */
function FeedbackInbox() {
  const navigate = useNavigate();
  const markRead = useMarkFeedbackRead();
  const [segment, setSegment] = useState<FeedbackInboxSegment>(FeedbackInboxSegment.TO_PROCESS);
  const [search, setSearch] = useState("");
  const filter: FeedbackInboxFilter = {
    segment,
    q: useDebouncedValue(search, SEARCH_DEBOUNCE_MS),
  };
  // On garde l'ID et non l'objet : la boîte se rafraîchit sous le panneau, et une copie figée y
  // afficherait un nom périmé.
  const [sheetAthleteId, setSheetAthleteId] = useState<string | null>(null);

  const inbox = useFeedbackInbox(filter);
  const counts = useFeedbackCounts();
  const nextPage = useNextInboxPage(inbox, `${filter.segment}|${filter.q}`);
  const feedbacks = inbox.data ?? [];

  const { feedback: openedId, session: openedSessionId } = route.useSearch();
  // Deux entrées possibles : par le débrief (tableau de suivi, #113) ou par la SÉANCE débriefée
  // (puce « à propos de… », qui ne connaît pas l'id du débrief, que son détail donne). Une séance
  // jamais débriefée ne résout rien : on reste sur la liste plutôt que d'ouvrir un volet vide.
  const bySession = useSessionFeedback(openedId == null ? (openedSessionId ?? null) : null);
  const resolvedId = openedId ?? bySession.data?.id ?? null;
  const detail = useFeedback(resolvedId);
  // La lecture qui résout le lien, et donc celle dont la panne se dit : la séance tant que l'id du
  // débrief manque, le débrief ensuite. Sans lien, la séance est inactive et ne tombe jamais.
  const resolving = resolvedId == null ? bySession : detail;
  // La ligne de la boîte, sondée, l'emporte quand l'athlète a écrit depuis — et remplace la lecture
  // par l'id tant qu'elle manque, en route ou en panne (`openedFeedback`).
  const opened = openedFeedback(
    feedbacks.find((feedback) => feedback.id === resolvedId),
    detail.data,
  );

  const openFeedback = (feedback: CoachFeedbackSummaryDto) =>
    navigate({ to: "/feedbacks", search: { feedback: feedback.id, session: undefined } });

  /**
   * Marquer à l'OUVERTURE, pas au survol ni au chargement de la liste : « lu » doit vouloir dire lu.
   * Idempotent côté API — rouvrir ne redate pas la lecture.
   *
   * Dépendances volontairement réduites à l'id et à l'état lu : `opened` change d'identité à chaque
   * relecture, le mettre en dépendance relancerait l'effet en boucle.
   */
  const openedUnreadId = opened != null && opened.coachReadAt == null ? opened.id : null;
  useEffect(() => {
    if (openedUnreadId != null) markRead.mutate(openedUnreadId);
  }, [openedUnreadId, markRead.mutate]);

  // Le débrief porte déjà l'id ET le nom de son athlète : la fiche s'ouvre sans charger la liste
  // des athlètes, donc sans une requête de plus sur cet écran.
  const sheet =
    [opened, ...feedbacks].find((feedback) => feedback?.athleteId === sheetAthleteId) ?? null;

  return (
    <>
      {/* Hauteur FIXE et non `min-h` : les deux colonnes défilent chacune dans son cadre, ce qui
          est tout l'intérêt du motif — la liste reste sous la main pendant qu'on lit un débrief
          long. Même cadre que la messagerie, qui a le même problème. */}
      <div className="flex h-[calc(100vh-11rem)] overflow-hidden rounded-cmv-lg border border-cmv-border bg-cmv-bg-1">
        <FeedbackInboxList
          inbox={inbox}
          nextPage={nextPage}
          toProcess={counts.data?.toProcess ?? null}
          openedId={opened?.id ?? null}
          segment={segment}
          onSegment={setSegment}
          search={search}
          searched={filter.q}
          onSearch={setSearch}
          onOpen={openFeedback}
        />

        {opened == null ? (
          <div className="flex flex-1 items-center justify-center p-cmv-lg">
            <LinkState resolving={resolving} />
          </div>
        ) : (
          // `key` sur le débrief : changer de ligne remonte un volet neuf plutôt que de recycler
          // l'état du précédent (défilement, requête de détail en vol).
          <FeedbackReadingPane
            key={opened.id}
            feedback={opened}
            onOpenSheet={() => setSheetAthleteId(opened.athleteId)}
          />
        )}
      </div>

      {sheet == null ? null : (
        <AthleteSheetPanel athlete={sheet} onClose={() => setSheetAthleteId(null)} />
      )}
    </>
  );
}

/**
 * Le volet sans débrief à montrer. Un lien que rien ne remplace dit sa panne, et se rejoue —
 * « choisis un débrief » laisserait croire que le lien ne menait nulle part. Un 404 n'est pas une
 * panne : le débrief a disparu, ou n'est plus lisible (lien rompu, #909), et réessayer redonnerait
 * le même 404.
 */
function LinkState({
  resolving,
}: Readonly<{ resolving: { isError: boolean; error: unknown; refetch: () => unknown } }>) {
  const { t } = useTranslation();
  if (!resolving.isError) return <CmvEmptyState title={t("feedback.inbox.pick")} />;
  if (resolving.error instanceof ApiError && resolving.error.status === 404) {
    return (
      <CmvEmptyState
        title={t("feedback.inbox.gone.title")}
        description={t("feedback.inbox.gone.description")}
      />
    );
  }
  return (
    <CmvErrorState
      title={t("common.errorTitle")}
      description={t("common.errorDescription")}
      retryLabel={t("common.retry")}
      onRetry={() => resolving.refetch()}
    />
  );
}
