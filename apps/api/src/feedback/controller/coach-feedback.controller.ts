import { type FeedbackInboxQuery, feedbackInboxQuerySchema } from "@cmv/shared";
import { Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { RequireCapability } from "../../auth/decorator/require-capability.decorator";
import { ZodSchemaPipe } from "../../zod/zod-schema.pipe";
import { CoachFeedbackService } from "../service/coach-feedback.service";
import { FeedbackService } from "../service/feedback.service";

// Lecture coach des débriefs de ses athlètes. Aucune écriture du débrief lui-même : il
// appartient à l'athlète — le coach ne fait que le lire et le marquer comme lu.
@ApiTags("feedback")
@RequireCapability("coach")
@Controller()
export class CoachFeedbackController {
  constructor(
    private readonly coachFeedback: CoachFeedbackService,
    private readonly feedback: FeedbackService,
  ) {}

  // Par pages, du plus récemment touché vers le passé (#201) : `?segment=`, `?q=`, et `?before=`
  // qui reprend le `nextCursor` de la page d'avant.
  @Get("feedbacks")
  list(@Query(new ZodSchemaPipe(feedbackInboxQuerySchema)) query: FeedbackInboxQuery) {
    return this.coachFeedback.list(query);
  }

  // Les chiffres de la boîte et du tableau de bord (#201). AVANT `feedbacks/:id`, qui sinon
  // prendrait « counts » pour un id.
  @Get("feedbacks/counts")
  counts() {
    return this.coachFeedback.counts();
  }

  // Un débrief par son id (#201) : le volet de lecture ne le cherche plus dans la liste.
  @Get("feedbacks/:id")
  get(@Param("id") id: string) {
    return this.coachFeedback.get(id);
  }

  @Post("feedbacks/:id/read")
  markRead(@Param("id") id: string) {
    return this.coachFeedback.markRead(id);
  }

  // Détail du débrief d'une séance — `null` si elle n'a pas encore été débriefée.
  @Get("scheduled-sessions/:scheduledSessionId/feedback")
  getBySession(@Param("scheduledSessionId") scheduledSessionId: string) {
    return this.feedback.findByScheduledSession(scheduledSessionId);
  }
}
