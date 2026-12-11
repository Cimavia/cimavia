-- Date du push d'une notification (#98), posée à l'écriture de la ligne. Une colonne nullable,
-- sans défaut : aucune réécriture de la table, et aucune ligne existante à rattraper — `null` dit
-- « aucun push daté », ce qui laisse pousser le premier ajustement qui suit.

BEGIN;

ALTER TABLE "notification" ADD COLUMN "pushedAt" TIMESTAMP(3);

COMMIT;
