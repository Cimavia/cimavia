-- Retrait de la description en texte libre d'un exercice (#954, dette EX-1) : phase CONTRACT.
--
-- `20260824070000_reprise_descriptions_en_consigne` l'a reprise dans `instructions`, pour la
-- bibliothèque et pour ses copies diffusées. Le mobile ne la lit plus depuis la v1.0.0, ni le web
-- depuis la v1.16.0 (jusque-là, il la renvoyait en enregistrant une séance planifiée). Restait
-- l'API, qui la recopiait à côté d'une consigne qui, elle, changeait.
--
-- Pas de garde sur une description restée sans consigne, au contraire de #723 : un Coach qui a
-- effacé la sienne laisse exactement cette trace, et une garde empêcherait l'API de démarrer pour
-- un geste voulu. Compté à la main sur preview avant ce retrait : aucune ligne. Décision :
-- `docs/dette/seances-et-exercices.md`, « Tranché en #954 ».

BEGIN;

-- squawk-ignore ban-drop-column -- la consigne vit dans `instructions` depuis la reprise (#163)
ALTER TABLE "exercise" DROP COLUMN "description";

-- squawk-ignore ban-drop-column -- la consigne vit dans `instructions` depuis la reprise (#163)
ALTER TABLE "scheduled_session_exercise" DROP COLUMN "description";

COMMIT;
