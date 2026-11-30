import { Body, Controller, Delete, Get, Patch, Post, Put } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { ExercisesNoCapability } from "../../auth/decorator/require-capability.decorator";
import { RateLimit, RateLimitPolicy } from "../../rate-limit/rate-limit.policy";
import { AttachAvatarDto } from "../dto/attach-avatar.dto";
import { RequestAvatarUploadUrlDto } from "../dto/request-avatar-upload-url.dto";
import { UpdateAvatarColorDto } from "../dto/update-avatar-color.dto";
import { AvatarService } from "../service/avatar.service";

/**
 * La pastille du compte courant (#118, #119) : sa photo, ou ses initiales et leur couleur.
 *
 * AUCUNE capacité exigée : tout compte a une pastille, Entreprise comprise. La cible est toujours
 * l'acteur lui-même — l'id vient de la session, jamais du client.
 */
@ApiTags("account")
@ExercisesNoCapability()
@Controller("me/avatar")
export class AvatarController {
  constructor(private readonly avatars: AvatarService) {}

  @Get()
  get() {
    return this.avatars.get();
  }

  // Étape 1 : URL PUT signée (la photo part directement vers le storage, jamais via l'API).
  @Post("upload-url")
  @RateLimit(RateLimitPolicy.UPLOAD)
  requestUploadUrl(@Body() dto: RequestAvatarUploadUrlDto) {
    return this.avatars.requestUploadUrl(dto);
  }

  // Étape 2 : rattacher la photo envoyée, qui remplace la précédente.
  @Put()
  attach(@Body() dto: AttachAvatarDto) {
    return this.avatars.attach(dto);
  }

  @Delete()
  remove() {
    return this.avatars.remove();
  }

  @Patch()
  updateColor(@Body() dto: UpdateAvatarColorDto) {
    return this.avatars.updateColor(dto);
  }
}
