import type { ConversationParticipantDto } from "@cmv/shared";
import { CmvAvatar } from "@/shared/component";

type ParticipantAvatarsProps = {
  participants: readonly Pick<ConversationParticipantDto, "userId" | "name" | "avatar">[];
  /** Combien de pastilles au plus : la liste en montre deux, l'en-tête d'un fil trois. */
  max: number;
};

// Plus personne (compte effacé, MC-18) : une pastille vide et neutre plutôt qu'un trou dans la
// ligne — aucune couleur à prêter à qui n'existe plus.
const NOBODY = [{ userId: "", name: "", avatar: null }];

/**
 * Les pastilles des AUTRES participants d'une conversation, en éventail : la photo de chacun, ou
 * ses initiales sur sa couleur (#119). La planche de #598 donnait déjà une couleur par personne,
 * mais prise dans les teintes d'état ; elle vient désormais de la famille décorative.
 *
 * Décoratives : le titre de la conversation, écrit à côté, nomme déjà chacun.
 */
export function ParticipantAvatars({ participants, max }: Readonly<ParticipantAvatarsProps>) {
  const shown = participants.length === 0 ? NOBODY : participants.slice(0, max);

  return (
    <span className="flex shrink-0">
      {shown.map((participant, index) => (
        <span
          key={participant.userId}
          className={
            index === 0 ? "rounded-cmv-md" : "-ml-cmv-md rounded-cmv-md ring-2 ring-cmv-bg-1"
          }
        >
          <CmvAvatar name={participant.name} avatar={participant.avatar} />
        </span>
      ))}
    </span>
  );
}
