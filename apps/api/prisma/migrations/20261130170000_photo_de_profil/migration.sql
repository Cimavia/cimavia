-- Photo de profil et couleur des initiales (#118, #119). Deux colonnes nullables, sans défaut :
-- aucune réécriture de la table, et aucun compte existant à rattraper — `null` dit « pas de
-- photo » et « couleur jamais choisie », que l'API résout en teinte tirée de l'id.

BEGIN;

ALTER TABLE "user" ADD COLUMN "avatarPath" TEXT;
ALTER TABLE "user" ADD COLUMN "avatarColor" TEXT;

COMMIT;
