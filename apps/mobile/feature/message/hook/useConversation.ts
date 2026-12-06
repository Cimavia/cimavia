import {
  type ConversationCandidatesDto,
  type ConversationDto,
  type CreateConversationInput,
  createThreadPages,
  isFollowEndedError,
  type MessagePages,
  type SendMessageInput,
  type TrainingCapability,
  withConversation,
} from "@cmv/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { messageApi, messageKeys } from "@/feature/message/api";
import { useExercisedCapability } from "@/shared/hook/useExercisedCapability";
import { usePausedMutation } from "@/shared/hook/usePausedMutation";
import { keepThreadPageUrls, signedUrlKeeper } from "@/shared/lib/signed-url";

// Le fil se rafraîchit toutes les 10 s en messagerie asynchrone (CDC §5.8) — mais seulement quand
// l'écran est au premier plan : polling en continu viderait la batterie.
const POLL_INTERVAL_MS = 10_000;

// UNE pour l'app, comme la table des URLs qu'elle consulte : elle retient quand chaque page
// d'avant a été lue. L'horloge est lue à l'appel, pour les faux minuteurs des tests.
const threadPagesOptions = createThreadPages(signedUrlKeeper, () => Date.now());

/**
 * Les fils de l'acteur, sous le titre qu'il exerce — chacun porte SA marque de lecture (#611). Pas
 * de sondage : le retour au premier plan, le tirer-pour-rafraîchir et l'invalidation par `markRead`
 * suffisent (un intervalle permanent viderait la batterie pour des compteurs qu'on ne regarde pas
 * changer).
 *
 * `pinned` : titre imposé par un écran mono-titre, voir `useExercisedCapability` (#343).
 */
export function useConversations(pinned?: TrainingCapability) {
  const as = useExercisedCapability(pinned);
  return useQuery<ConversationDto[]>({
    queryKey: messageKeys.conversations(as),
    queryFn: () => messageApi.listConversations(as),
  });
}

/**
 * Une conversation de MA liste, par son id : c'est la liste qui porte ses participants et ma
 * marque de lecture (#611), et `markRead` l'invalide. Pas de requête de plus — la liste, montée
 * sous le fil dans la pile de l'onglet Messages, la tient déjà. `undefined` tant qu'elle charge,
 * `null` une fois chargée sans elle (lien périmé, conversation qui n'est pas la mienne).
 */
export function useConversation(conversationId: string) {
  const conversations = useConversations();
  const conversation =
    conversations.data == null
      ? undefined
      : (conversations.data.find((listed) => listed.id === conversationId) ?? null);
  return { conversation, conversations };
}

/** Qui l'acteur peut réunir, au titre qu'il exerce (#611) : de quoi « Nouvelle conversation ». */
export function useConversationCandidates() {
  const as = useExercisedCapability();
  return useQuery<ConversationCandidatesDto>({
    queryKey: messageKeys.candidates(as),
    queryFn: () => messageApi.listCandidates(as),
  });
}

/**
 * Crée une conversation, ou rouvre celle qui réunit déjà ces participants (#611) — c'est l'API qui
 * le décide, l'écran ouvre ce qu'elle rend. Posée aussitôt dans la liste en cache : le fil s'y lit
 * par son id, et y serait absent jusqu'à la relecture.
 */
export function useCreateConversation() {
  const queryClient = useQueryClient();
  const as = useExercisedCapability();
  return useMutation({
    mutationFn: (input: CreateConversationInput) => messageApi.createConversation(input, as),
    onSuccess: (conversation) => {
      queryClient.setQueryData<ConversationDto[]>(messageKeys.conversations(as), (list) =>
        withConversation(list, conversation),
      );
      void queryClient.invalidateQueries({ queryKey: messageKeys.conversations(as) });
    },
  });
}

/**
 * Ouvre (get-or-create) le fil du coach avec UN athlète désigné. Idempotent → sûr comme query.
 * `staleTime` infini : c'est une résolution stable, le sondage vit sur les messages.
 */
export function useConversationWith(athleteId: string | null) {
  return useQuery<ConversationDto>({
    queryKey: messageKeys.conversationWith(athleteId ?? ""),
    // Cibler un athlète, c'est agir en coach : le titre est dans le geste, pas dans le persona.
    queryFn: () =>
      messageApi.createConversation(
        { participants: [{ userId: athleteId as string, capability: "athlete" }] },
        "coach",
      ),
    // `null` tant que l'écran n'a pas chargé de quoi désigner l'athlète : un get-or-create sans
    // cible créerait un fil au hasard. Le hook est appelé inconditionnellement (règle des hooks),
    // c'est `enabled` qui décide s'il part.
    enabled: athleteId != null,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/**
 * Ouvre (get-or-create) le fil de l'athlète avec UN de ses coachs (#599) : il en a 0..N, c'est
 * donc à lui de désigner lequel. Symétrique de `useConversationWith` : désigner un de ses coachs,
 * c'est agir en athlète. `null` tant que rien n'est désigné — même raison que côté coach.
 */
export function useConversationWithCoach(coachId: string | null) {
  return useQuery<ConversationDto>({
    queryKey: messageKeys.conversationWithCoach(coachId ?? ""),
    queryFn: () =>
      messageApi.createConversation(
        { participants: [{ userId: coachId as string, capability: "coach" }] },
        "athlete",
      ),
    enabled: coachId != null,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/**
 * Ouvre (get-or-create) la conversation À DEUX avec un de mes coachs, depuis « Mes coachs » (#612).
 * Une mutation et non une query comme `useConversationWithCoach` : c'est un geste, et l'écran
 * navigue vers ce qu'elle rend. Toujours à titre d'athlète — c'est l'écran qui y bascule un compte
 * à double capacité —, donc pas de pose dans une liste dont la clé change sous ses pieds : la
 * conversation la relit si elle n'y est pas.
 */
export function useOpenCoachConversation() {
  return useMutation({
    mutationFn: (coachId: string) =>
      messageApi.createConversation(
        { participants: [{ userId: coachId, capability: "coach" }] },
        "athlete",
      ),
  });
}

/**
 * Le fil, page par page (#77) : la plus récente d'abord, les précédentes à la demande
 * (`fetchNextPage`, quand le lecteur remonte). `data` est le fil À PLAT, dans l'ordre de lecture —
 * l'écran ne voit pas les pages.
 *
 * Le sondage relit la page la plus récente depuis sa frontière, et les pages d'avant seulement
 * quand elles sont périmées (`createThreadPages`) : le fil chargé ne glisse pas sous le lecteur
 * remonté, et le coût ne grandit pas avec la remontée. Un cache restauré au démarrage relit
 * chaque page une fois : on ignore quand elle a été lue.
 */
export function useMessages(conversationId: string | undefined) {
  // Polling gated par le focus de l'écran (useFocusEffect) : pas de refetch quand l'onglet est
  // en arrière-plan. Le focusManager global (retour au premier plan) reste en plus actif.
  const [focused, setFocused] = useState(false);
  const as = useExercisedCapability();
  const queryClient = useQueryClient();
  const queryKey =
    conversationId != null ? messageKeys.thread(conversationId, as) : messageKeys.all;

  const query = useInfiniteQuery({
    queryKey,
    ...threadPagesOptions(messageApi, conversationId as string, as, () =>
      queryClient.getQueryData<MessagePages>(queryKey),
    ),
    enabled: conversationId != null,
    refetchInterval: focused && conversationId != null ? POLL_INTERVAL_MS : false,
    // Chaque sondage re-signe les médias : sans ça, une note vocale repart de zéro toutes les 10 s.
    structuralSharing: keepThreadPageUrls,
  });

  /**
   * Le polling seul ne suffit PAS à l'arrivée sur l'écran : le cache est persisté et frais 5 min,
   * donc rien n'est redemandé, et le premier tick n'arrive qu'au bout de 10 s. C'est précisément
   * le moment où l'on ouvre le fil — souvent depuis une notification — donc le pire endroit où
   * afficher l'état d'avant. On redemande à chaque passage au premier plan.
   *
   * `refetch` est stable (TanStack Query) : l'abonnement n'est pas recréé à chaque rendu.
   */
  const { refetch } = query;
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      void refetch();
      return () => setFocused(false);
    }, [refetch]),
  );

  return query;
}

/**
 * Comment un envoi s'inscrit dans l'écran qui le fait — une forme pour le texte comme pour les
 * médias (`useSendMessageMedia`), pour qu'un titre ne se passe jamais à la mauvaise position.
 */
export type SendMessageOptions = {
  /**
   * Ce sur quoi le message porte (« à propos de… »). Il vit ICI et non dans le `Composer` : la
   * barre d'envoi ne sait rien du contexte où on l'a posée — c'est l'écran qui répond depuis un
   * débrief, pas elle. Sans lui, une réponse écrite depuis le débrief partirait nue dans le fil.
   */
  attachment?: { sessionFeedbackId: string } | undefined;
  /** Titre imposé par un écran mono-titre, voir `useExercisedCapability` (#343). */
  pinned?: TrainingCapability;
};

/**
 * Envoie un texte dans le fil.
 *
 * Les envois d'un même fil partent l'un après l'autre (`scope`) : hors ligne, TanStack les met en
 * pause puis les rejoue tous ensemble au retour du réseau, et trois messages écrits dans l'ordre
 * pouvaient arriver dans le désordre (#948).
 *
 * `isPaused` dit qu'UN envoi du fil attend, lu dans le cache : il survit à l'écran quitté puis
 * rouvert, quand l'observateur neuf ne sait plus rien de l'envoi lancé avant (`usePausedMutation`).
 */
export function useSendMessage(conversationId: string, options?: SendMessageOptions) {
  const queryClient = useQueryClient();
  const as = useExercisedCapability(options?.pinned);
  const attachment = options?.attachment;
  const mutationKey = ["message-send", conversationId];
  const isPaused = usePausedMutation(mutationKey);
  const mutation = useMutation({
    mutationKey,
    scope: { id: `message-send:${conversationId}` },
    mutationFn: (input: SendMessageInput) =>
      messageApi.sendMessage(conversationId, { ...input, ...attachment }, as),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: messageKeys.thread(conversationId, as) });
      // La liste des fils porte l'aperçu du dernier message : sans ça, le coach revient sur une
      // liste qui date d'avant son propre envoi (#309).
      void queryClient.invalidateQueries({ queryKey: messageKeys.conversations(as) });
    },
    // Refusé parce que le suivi a pris fin (#911) : le fil a été lu avant la rupture. Relire la
    // liste lui apporte sa fin de suivi, et l'écran remplace la barre par la phrase qui le dit —
    // sinon chaque essai finirait sur le même refus.
    onError: (error) => {
      if (isFollowEndedError(error)) {
        void queryClient.invalidateQueries({ queryKey: messageKeys.conversations(as) });
      }
    },
  });
  return { ...mutation, isPaused };
}

/**
 * Marque le fil comme lu. N'invalide QUE la liste des fils (unreadCount, la pastille), jamais les
 * messages : sinon le refetch relancerait le marquage en boucle. C'est l'écran qui décide quand
 * repartir — à chaque nouvel entrant, par son id (#305).
 *
 * Pas le fil résolu (`conversationWithCoach`) : on n'en lit que l'id, et l'invalider rejouerait
 * le get-or-create à chaque lecture (#309).
 */
export function useMarkRead(conversationId: string | undefined) {
  const queryClient = useQueryClient();
  const as = useExercisedCapability();
  return useMutation({
    mutationFn: () => messageApi.markRead(conversationId as string, as),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: messageKeys.conversations(as) });
    },
  });
}
