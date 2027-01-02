# Changelog

## [1.20.0](https://github.com/Cimavia/cimavia/compare/v1.19.1...v1.20.0) (2027-01-02)


### Fonctionnalités

* **api:** /me/avatar envoie, rattache et retire la photo, purgée avec le compte ([c22bb17](https://github.com/Cimavia/cimavia/commit/c22bb17df9b495763340b515071f3bd592f7a1c6))
* **api:** balayage des objets sans ligne en base, après 7 jours de grâce ([8ac2bdc](https://github.com/Cimavia/cimavia/commit/8ac2bdc81ca716a0bdaf52cc0ecccd574fae92cb))
* **api:** commande sweep-orphans, en simulation par défaut, rapport gardé sur panne ([e7f6cfc](https://github.com/Cimavia/cimavia/commit/e7f6cfc4ba3d3681f48796c4a6c82d3cbf2e709f))
* **api:** comptes de la boîte, à traiter, non lus et par athlète, sans la liste entière ([401dcd5](https://github.com/Cimavia/cimavia/commit/401dcd5185f59641288d69ef3006aafa1f6a9b89))
* **api:** dupliquer un cycle lisible en brouillon sans athlète, après la fin de sa source ([8657649](https://github.com/Cimavia/cimavia/commit/865764991d2b39afac70a21c6fd6c117d9d11df2))
* **api:** écrire dans un suivi terminé répond 409 follow_ended, la lecture reste ouverte ([ffe8857](https://github.com/Cimavia/cimavia/commit/ffe88572094750712f18a321c2abfc8da8e4458f))
* **api:** effacer un compte non confirmé en gardant les invitations de son adresse ([55ccde4](https://github.com/Cimavia/cimavia/commit/55ccde4f24e3fea199e3a4eed4d3d79388a3320c))
* **api:** fenêtre de génération de 30 jours, pour qu'un rappel purgé ne renaisse pas ([385d070](https://github.com/Cimavia/cimavia/commit/385d0700d845f901c0e214ba3e2f1f5802d890f2))
* **api:** insérer une semaine fait glisser la suite, sauf ce que l'athlète a déjà fait ([6743524](https://github.com/Cimavia/cimavia/commit/674352406b4b27ad58355661a0b5427e9e46bc34))
* **api:** inventaire des colonnes qui citent une clé d'objet, gardé par le schéma prisma ([88f4c9d](https://github.com/Cimavia/cimavia/commit/88f4c9d089b3658e2e3d09a04a2baca913686c08))
* **api:** l'annuaire rend la pastille avec le nom, signée par fenêtre pour le cache ([aa83d5e](https://github.com/Cimavia/cimavia/commit/aa83d5e2686edd275589ef7d3ea2aafa9001c839))
* **api:** l'e-mail d'invitation part dans la langue de l'inviteur ([c8e5257](https://github.com/Cimavia/cimavia/commit/c8e52572e8b2ee457b2ed3eb6328775c40b47671))
* **api:** la boîte des débriefs servie par pages, filtrée par segment et nom d'athlète ([d644413](https://github.com/Cimavia/cimavia/commit/d644413124d79678cdec44bf762c402ea4d61c18))
* **api:** le coach rompt, l'athlète quitte, et un cycle ne naît plus dans un couple rompu ([2b0a832](https://github.com/Cimavia/cimavia/commit/2b0a83220f242d841899e048af7abf65e82b9712))
* **api:** le fil de messages se lit par pages de 50, curseur opaque scopé au tenant ([fad374b](https://github.com/Cimavia/cimavia/commit/fad374b3881792bf372d444666545c13a797ed27))
* **api:** le push porte l'id de sa ligne, datée à l'écriture et dédatée si rien ne part ([28e64da](https://github.com/Cimavia/cimavia/commit/28e64da44a491e1d4a0799f0742a9e6af0607450))
* **api:** le tick purge invitations sans suite, sessions expirées, comptes non confirmés ([ebe5114](https://github.com/Cimavia/cimavia/commit/ebe5114302103df6586b71bcb8c11f18729b3430))
* **api:** les push partent dans la langue du destinataire, par le catalogue serveur ([c69e2f5](https://github.com/Cimavia/cimavia/commit/c69e2f5eadfb9654c99cb8d0649b8a1f350b1aac))
* **api:** les rappels à traiter et l'historique sur deux routes, l'historique par curseur ([c1441b4](https://github.com/Cimavia/cimavia/commit/c1441b4b4f7d58a355a3fef7616984b38c6976ee))
* **api:** liste paginée du bucket, qui lève sur une page tronquée sans jeton ([b95c3fb](https://github.com/Cimavia/cimavia/commit/b95c3fb88819be94158d990634857c11fbffcd3a))
* **api:** photo et couleur sur le compte, l'image de better auth fermée à l'écriture ([b4f4fb2](https://github.com/Cimavia/cimavia/commit/b4f4fb20bf4a821c4fbbe00b060c26f65c5e7010))
* **api:** purge au tick des notifications lues depuis six mois, jamais les non-lues ([6a1123d](https://github.com/Cimavia/cimavia/commit/6a1123d1d6682bdf99f85ecefc3551b7cf1fadbb))
* **api:** purge au tick des rappels traités depuis plus de six mois, jamais ceux à faire ([37e8f1d](https://github.com/Cimavia/cimavia/commit/37e8f1d4e8f2a9c320893c51e430ce2039dfaaf6))
* **api:** tous les refus 4xx sont nommés, en français et en anglais ([acf0f81](https://github.com/Cimavia/cimavia/commit/acf0f813332af3c5ec2130a2bc7efc5408a5eedf))
* **api:** un cycle diffusé que rien n'a touché se reporte plus tard, l'athlète prévenu ([ccbb905](https://github.com/Cimavia/cimavia/commit/ccbb90559dafbdea9cab17cb0858f26dca32246c))
* **api:** un débrief se lit par son id, le marquer lu ne relit plus toute la boîte ([842025d](https://github.com/Cimavia/cimavia/commit/842025d5ddc603e72ff4fba4c4066997491e11b3))
* **api:** un lien rompu passe à ended, daté, et les cycles du couple gardent sa fin ([a5a5ade](https://github.com/Cimavia/cimavia/commit/a5a5adedcc8e188aef8d9b48f7d97205bd176a93))
* **api:** un lien rompu reste listé pour relire l'archive, sans plus retenir de capacité ([2b21770](https://github.com/Cimavia/cimavia/commit/2b2177007afe954492fe5340a14ed1c7fc3cca59))
* **api:** un refus nommé se rend dans la langue de la requête ([ffc988b](https://github.com/Cimavia/cimavia/commit/ffc988b20653830588d821a612bef33e84c9cea3))
* **api:** une invitation émise après la rupture rouvre le lien et ses cycles ([6fd8e09](https://github.com/Cimavia/cimavia/commit/6fd8e09b8538a8a5ce1c55c78ca4c9804177bad7))
* **api:** une rafale d'ajustements d'un cycle ne vibre qu'une fois, dix minutes au plus ([d373dea](https://github.com/Cimavia/cimavia/commit/d373dea9269b18352b00ad52a0ac2cb372139f42))
* check:i18n refuse un en.json qui perd une clé, une variable ou une balise ([d5af54d](https://github.com/Cimavia/cimavia/commit/d5af54debf10bbba36b201f68a49f4e4c38202d6))
* **dashboard:** tuile et tableau de suivi lisent les comptes de l'api, pas toute la boîte ([943c0b9](https://github.com/Cimavia/cimavia/commit/943c0b9009d0e68463d4af3e44fecfa7a12e2e3c))
* la pastille dans les débriefs, les factures et les cycles ([c5d38cc](https://github.com/Cimavia/cimavia/commit/c5d38ccd9c36c43dea6433024662ac183d4d634e))
* la pastille dans les relations et invitations, coachnames gardé aux anciens clients ([8f8d74a](https://github.com/Cimavia/cimavia/commit/8f8d74a7ec4c9ba4b18120fc70d9c4eefbbcf272))
* la pastille des participants dans la messagerie ([c53d129](https://github.com/Cimavia/cimavia/commit/c53d129f4734292eb58539be449dd1e7c045180c))
* la pastille montre la photo, ou les initiales sur leur teinte ([aad778f](https://github.com/Cimavia/cimavia/commit/aad778f895edc07b5065b482b8a7367b9218e927))
* la pastille sur les pages de l'entreprise et dans son invitation ([7e4beec](https://github.com/Cimavia/cimavia/commit/7e4beec3a7621b87e0aa4d5ad965933b8d66a196))
* **mobile:** catalogue anglais complet ([21f8578](https://github.com/Cimavia/cimavia/commit/21f85783abe7a7193b61eb8045ee6714e45d63eb))
* **mobile:** catalogue anglais, premier lot, dormant tant que la langue reste forcée ([2fc22f6](https://github.com/Cimavia/cimavia/commit/2fc22f6be096c1975c4e66dd22a02fdf20edf53b))
* **mobile:** choisir sa langue dans le profil, deux pastilles plutôt qu'un écran ([76e7638](https://github.com/Cimavia/cimavia/commit/76e76383ea1b71edd7ad3146c9c0f3a990765568))
* **mobile:** choisir sa photo, ou la teinte de ses initiales, depuis le profil ([1b00286](https://github.com/Cimavia/cimavia/commit/1b00286964ec0a2bac8ecff4b2a128fecacfbc5b))
* **mobile:** débriefs en segments et paginés, à traiter par défaut, détail lu par son id ([4dfdfa0](https://github.com/Cimavia/cimavia/commit/4dfdfa06ab154bf042476f420f81b868d5dccc50))
* **mobile:** fait et repousser sur un rappel dû du centre, verrouillés l'un sur l'autre ([c235d61](https://github.com/Cimavia/cimavia/commit/c235d6144aed4a60f107da8c0c99b94d4600c75c))
* **mobile:** fiche et débrief d'un athlète parti se relisent, sans édition ni réponse ([4a03d3a](https://github.com/Cimavia/cimavia/commit/4a03d3a0e9bf84bc25f807ae24ca8024ebf48279))
* **mobile:** l'app suit la langue du compte, celle du téléphone avant connexion ([08a53e3](https://github.com/Cimavia/cimavia/commit/08a53e35c024f6d21f428fe1fba20f28f4ca2c62))
* **mobile:** l'athlète quitte un coach depuis mes coachs et relit à part ses anciens fils ([265ebd1](https://github.com/Cimavia/cimavia/commit/265ebd1e5ce69859c2fbd56954f0acb09b8c85f3))
* **mobile:** l'historique des rappels se charge en descendant, totaux tirés du résumé ([234b737](https://github.com/Cimavia/cimavia/commit/234b7371f4ae324acfcd775ec91b42e661f8e391))
* **mobile:** le débrief d'un suivi terminé se relit, sans champ ni barre de réponse ([7b696c6](https://github.com/Cimavia/cimavia/commit/7b696c6b5157ffac16d48368330d183beaa2ea39))
* **mobile:** le fil d'un suivi terminé se relit, la fin du suivi tient lieu de composeur ([3a2888f](https://github.com/Cimavia/cimavia/commit/3a2888f4aa6d98940a31406421767c0139b0f8f4))
* **mobile:** le fil se remonte page par page depuis la tête de la liste inversée ([9dc5463](https://github.com/Cimavia/cimavia/commit/9dc5463004bf1c172d6b9a683364f44e2dafffc5))
* **mobile:** le planning marque d'un suivi terminé les séances et cycles d'un lien rompu ([7b717a5](https://github.com/Cimavia/cimavia/commit/7b717a5a7a35727b6295201f102636cc9486e048))
* **mobile:** le tableau de bord range à part les athlètes partis, fiche et fil à relire ([bf75e58](https://github.com/Cimavia/cimavia/commit/bf75e586f9fd2876b20d3fb291be1c60b26b839a))
* **mobile:** réencode la vidéo en 720p avant l'envoi, hors wifi elle chargeait sans fin ([009057e](https://github.com/Cimavia/cimavia/commit/009057ee059a65773d1260f27a646461b1a808ba))
* **mobile:** toucher un push marque lue sa notification, ce qui réarme la rafale ([2b1686c](https://github.com/Cimavia/cimavia/commit/2b1686cfe8ec985ee4a85d2430ae936683412e7a))
* **mobile:** une ligne dit qu'un envoi en pause attend le retour du réseau ([832c16f](https://github.com/Cimavia/cimavia/commit/832c16f400729a0af92e617a46bc469d768c899a))
* **mobile:** une séance d'un suivi terminé se relit, sans se débriefer ni se cocher ([01e955a](https://github.com/Cimavia/cimavia/commit/01e955a93171f5c92f3d7a901e52d8ca3dedf199))
* **notification:** l'athlète est prévenu qu'un cycle diffusé a glissé, sans e-mail ([8f19ba3](https://github.com/Cimavia/cimavia/commit/8f19ba300c54906a9604e0067aad284aad66d529))
* **notification:** l'autre partie est prévenue qu'un suivi a pris fin ([aa3d6bf](https://github.com/Cimavia/cimavia/commit/aa3d6bf076d09381fcb70caa104626815a1a2a98))
* **reminder:** le tick ne relance plus un suivi terminé et écarte ses rappels en attente ([b4e698f](https://github.com/Cimavia/cimavia/commit/b4e698fa70497cf0cca99db29185dcf1a33e7433))
* **scripts:** check:bundle refuse aussi un paquet en deux copies dans le bundle web ([004b23a](https://github.com/Cimavia/cimavia/commit/004b23a3175808f5ff4d98afc0ff81284ef26861))
* **shared:** ce que la fin d'un suivi ferme se décide une fois pour le web et le mobile ([9a68236](https://github.com/Cimavia/cimavia/commit/9a68236733f6cb10afbf2468f19dbde933db5480))
* **shared:** curseur de page générique, fil de messages par pages recousues au sondage ([0d80b62](https://github.com/Cimavia/cimavia/commit/0d80b62b6a761a38d560ff830d58240326b605fc))
* **shared:** dto de pastille, sa couleur tirée de l'id tant que rien n'est choisi ([ed3fd60](https://github.com/Cimavia/cimavia/commit/ed3fd602f8640778528364c87460267e0321304b))
* **shared:** la langue de l'interface : le compte, puis l'appareil, sinon le français ([8962494](https://github.com/Cimavia/cimavia/commit/8962494414499ca968aadeab3f7df0d20104ae90))
* **shared:** la requête et le client de l'historique des rappels, servi par pages ([7facd73](https://github.com/Cimavia/cimavia/commit/7facd735e695d42664bd6765cbee8c62e56763bb))
* **shared:** mettre fin à un suivi des deux bouts, le cache range aussitôt le lien rompu ([075d279](https://github.com/Cimavia/cimavia/commit/075d279554cf875f7c4d6cac9708b380721b2d58))
* **shared:** règle de compression vidéo en 720p, un original de caméra dépasse la 5g ([65ae4a0](https://github.com/Cimavia/cimavia/commit/65ae4a003e412f4d433de72449864dc64a367954))
* **shared:** requête, page et comptes de la boîte des débriefs, pages fusionnées par id ([c72d48d](https://github.com/Cimavia/cimavia/commit/c72d48d38b7131e151461a3a8672debe5386f14b))
* **shared:** schéma de duplication, début du cycle suivant, titre de copie dans sa borne ([50c128c](https://github.com/Cimavia/cimavia/commit/50c128c5c4ca6c0a2f5d8e0e4330fa314b36bed5))
* **shared:** un verrou par rappel, pour qu'un geste en route ferme les autres ([a0441f0](https://github.com/Cimavia/cimavia/commit/a0441f0992310d8fbb8fe120bda4bc3bb7bd98e6))
* **shared:** une séance faite ne bouge plus, règle du report et de la semaine insérée ([7a704bb](https://github.com/Cimavia/cimavia/commit/7a704bb9203a7468469f2f83984ab91bb9bf4599))
* **tenancy:** le scope ferme l'écriture d'un suivi terminé, cycles, fiche et fil direct ([dfc8350](https://github.com/Cimavia/cimavia/commit/dfc835001abbfb74605b7b38a0ef2bfa700297e8))
* **tokens:** huit teintes décor, pour distinguer deux personnes sans signaler d'état ([1b25b15](https://github.com/Cimavia/cimavia/commit/1b25b151322f51c7370759129f5114505e7302f7))
* **web,mobile:** les appels à l'api portent la langue affichée ([5b10748](https://github.com/Cimavia/cimavia/commit/5b10748501788c7f56ecebf2df15009238dd121e))
* **web:** boîte paginée en trois segments, à traiter par défaut, volet lu par son id ([f125a62](https://github.com/Cimavia/cimavia/commit/f125a6265c6ba499cc4a33ced801776743fcc1d2))
* **web:** catalogue anglais complet, du compte aux notifications ([a05db5d](https://github.com/Cimavia/cimavia/commit/a05db5d3ad7181a1dca45b48427dd00232d0379a))
* **web:** catalogue anglais, deuxième lot : les plans ([30448cb](https://github.com/Cimavia/cimavia/commit/30448cb84ef955cb655f0228892ed1aa944ec131))
* **web:** catalogue anglais, premier lot : exercices, bibliothèque et blocs ([c807dd4](https://github.com/Cimavia/cimavia/commit/c807dd446a066ca5eca5fd1a7374d53bcd37799c))
* **web:** choisir sa langue dans le compte, bascule immédiate sans enregistrer ([e186cc0](https://github.com/Cimavia/cimavia/commit/e186cc093ec3bab8283eaf9a5e5e228f61a812b4))
* **web:** choisir sa photo, ou la teinte de ses initiales, depuis le compte ([937680c](https://github.com/Cimavia/cimavia/commit/937680cfd134fd7517d838d8e74d650b0fdbacbc))
* **web:** dupliquer un cycle en un clic depuis son constructeur, fermé sur une saisie ([6b7f932](https://github.com/Cimavia/cimavia/commit/6b7f9327686a1770574043e27fe808f043fd1b02))
* **web:** insérer une semaine avant une autre depuis sa carte, fermé avec sa raison ([1e5160a](https://github.com/Cimavia/cimavia/commit/1e5160a69864e22c6b6feed1bc113ac2ce67c5da))
* **web:** l'athlète quitte un coach depuis mes coachs, ses anciens restent à relire ([21077c7](https://github.com/Cimavia/cimavia/commit/21077c7d0f4b520a950222f607b39e28b6e82ee5))
* **web:** l'en-tête d'un cycle diffusé rouvre son début, vers plus tard seulement ([ad6b5d2](https://github.com/Cimavia/cimavia/commit/ad6b5d23cf793c8c447035a6b94ba98616c80508))
* **web:** l'historique des rappels se charge en descendant, totaux tirés du résumé ([2b55bc7](https://github.com/Cimavia/cimavia/commit/2b55bc75e100210f77a11a916b4c8c2bdf61d8ff))
* **web:** la langue du compte, du navigateur avant connexion, l'anglais à la demande ([3e8640b](https://github.com/Cimavia/cimavia/commit/3e8640baeaa76786500615057a1a73b254e78ffc))
* **web:** la séance d'un suivi terminé ne se débriefe plus, le débrief envoyé se relit ([7db66b8](https://github.com/Cimavia/cimavia/commit/7db66b83e17b413ece5bbb629e0311d89888a415))
* **web:** le bouton à confirmer prend le ton d'un changement, pas d'une suppression ([837550a](https://github.com/Cimavia/cimavia/commit/837550a39af1fa4c73051e61e925a48eef5dc366))
* **web:** le coach met fin au suivi depuis la fiche, après avoir lu ce qui reste et cesse ([3cc5fb6](https://github.com/Cimavia/cimavia/commit/3cc5fb6b636bbef29dec7db1d1515ca481ac31fd))
* **web:** le cycle d'un suivi terminé se relit sans s'écrire, même en droit d'écriture ([d140dbc](https://github.com/Cimavia/cimavia/commit/d140dbca529f58b535264c069edb42b3fe6f0819))
* **web:** le débrief d'un suivi terminé se relit, sans complément ni réponse ([0852d76](https://github.com/Cimavia/cimavia/commit/0852d760f2fc6e50eaee0522ed32d4380e28c3d9))
* **web:** le fil direct d'un suivi terminé se relit, sans zone de saisie ([cd54fb9](https://github.com/Cimavia/cimavia/commit/cd54fb91e6c8ad6c97714e348190aec16b843ca3))
* **web:** le fil se remonte page par page, le lecteur reste sur ce qu'il lisait ([875ea54](https://github.com/Cimavia/cimavia/commit/875ea54b4ff662fd64cca48d0856690928572d0b))
* **web:** les refus de retrait de casquette disent le geste qui les lève ([413ef0d](https://github.com/Cimavia/cimavia/commit/413ef0d1c0c0459b53897b4f82687f84cb673b23))
* **web:** les suivis terminés du coach se rangent sous le tableau, fiche et fil à relire ([70f07eb](https://github.com/Cimavia/cimavia/commit/70f07eb824d4780df7f5023452f5a17fae386151))
* **web:** marquer fait un rappel dû depuis la cloche, verrouillé avec repousser ([16eef80](https://github.com/Cimavia/cimavia/commit/16eef803de0fe55ec864d84a806cf664447341e9))


### Corrections

* **api:** chaque étape du tick est tentée même si une autre lève, rappels compris ([4a36bb7](https://github.com/Cimavia/cimavia/commit/4a36bb7d0e35ef3383188343d44d3b10bdd198cf))
* **api:** chaque lien envoyé à un compte non confirmé le date, sans retenir l'e-mail ([558239f](https://github.com/Cimavia/cimavia/commit/558239fac646265af6ee87ed9d8094c02af33927))
* **api:** délais smtp courts, une panne du fournisseur ne tient plus la requête ([b4f6b67](https://github.com/Cimavia/cimavia/commit/b4f6b67c5ae68f20e0e0b64a21fef9fefbe3d954))
* **api:** deux acceptations simultanées du même coach répondent 409, pas 500 ([8751ab8](https://github.com/Cimavia/cimavia/commit/8751ab8e435e7237c67119a6159041a7b4b2e577))
* **api:** deux gestes concurrents sur la photo ne s'écrasent plus, le devancé répond 409 ([58cd07c](https://github.com/Cimavia/cimavia/commit/58cd07c8174875aef423bdf6cb77ac9d25f1eb68))
* **api:** insérer devant une semaine retirée depuis répond 404, la suite ne glisse pas ([0320c5e](https://github.com/Cimavia/cimavia/commit/0320c5e2d059b780e5e162ba3e77dc00275e3f60))
* **api:** l'affectation écrit ses semaines par numéro, sans interblocage avec l'insertion ([5dd366e](https://github.com/Cimavia/cimavia/commit/5dd366e4c2957b7dc49c939b744fd94217c87c96))
* **api:** l'e-mail d'auth part dans une micro-tâche, une exception n'atteint plus la route ([00f86d9](https://github.com/Cimavia/cimavia/commit/00f86d96d6436fe73e18f57079a263e00230a20f))
* **api:** l'entreprise lit son nom avant de choisir la branche, la durée ne la trahit plus ([3d89339](https://github.com/Cimavia/cimavia/commit/3d89339e7cb80f4fbb49e55a260a24d1291522f8))
* **api:** l'image que la consigne ne cite plus passe par la file, la garde dédiée part ([a2d8feb](https://github.com/Cimavia/cimavia/commit/a2d8feb6ecbbf0ebbd81532ba8e01b6295b670f4))
* **api:** l'invitation dit qui a confié l'adresse et lie la politique de confidentialité ([9533e65](https://github.com/Cimavia/cimavia/commit/9533e65b0ad5fee82deb3ba9ac60e5a116575866))
* **api:** l'invitation n'attend plus son e-mail, sa durée ne dit plus qui est inscrit ([25dd026](https://github.com/Cimavia/cimavia/commit/25dd026a779a729c7e3e1124894aada3c37d717a))
* **api:** la citation se relit juste avant chaque retrait, une clé citée reste en file ([0afcd49](https://github.com/Cimavia/cimavia/commit/0afcd491c1b141d2ae66cf3c3e764b55ddce8053))
* **api:** la file des objets relit les citations, une clé rattachée garde son objet ([82292ca](https://github.com/Cimavia/cimavia/commit/82292ca085ff8410fa4c52d78acfa33880d0e353))
* **api:** la langue du compte bornée à fr et en, à l'inscription comme au changement ([ea68c49](https://github.com/Cimavia/cimavia/commit/ea68c49b810f0aa60577943528394d72fd93c782))
* **api:** la page la plus récente se relit depuis sa frontière, ce qui est arrivé compris ([e4b0aae](https://github.com/Cimavia/cimavia/commit/e4b0aae2e522841d8b40c71b3dbd91fff5911024))
* **api:** la page la plus récente se relit depuis sa frontière, ce qui est arrivé compris ([5ea2835](https://github.com/Cimavia/cimavia/commit/5ea2835aad4f71c7dacc8c50e772ef43e65f3177))
* **api:** la purge ne journalise que le nom de l'erreur, le sdk s3 y recopie la clé ([21ede57](https://github.com/Cimavia/cimavia/commit/21ede5773c342f59c9d3f9e556d947a5c854b7eb))
* **api:** la purge va par lots relus de 10, s'arrête au premier échec, un log par geste ([ee39ded](https://github.com/Cimavia/cimavia/commit/ee39dedefe14abdbb47d4197ecec4303de56c979))
* **api:** la rafale se décide au tour du push, daté seulement quand expo l'a accepté ([4c3fda3](https://github.com/Cimavia/cimavia/commit/4c3fda33bdf07550d546040995b2832fd927b5d7))
* **api:** la rupture retire les invitations en attente, l'acceptation réserve la sienne ([2fdd94d](https://github.com/Cimavia/cimavia/commit/2fdd94dc665120c157193f7659aef91cb13aa20b))
* **api:** la source se lit dans l'instantané de la copie, rejouée sur conflit ([f72604f](https://github.com/Cimavia/cimavia/commit/f72604f7138715de974d98452309e8f7947447b5))
* **api:** le push nomme le canal android où il tombe, partagé par shared ([f90982e](https://github.com/Cimavia/cimavia/commit/f90982e549780d1b84577770ff228b159d84f1ae))
* **api:** le tick recale sur la nouvelle fin le rappel d'un cycle reporté ([893ea8c](https://github.com/Cimavia/cimavia/commit/893ea8cc8c0b2948fda71e962e6ba6a25a56c72b))
* **api:** les e-mails d'auth partent sans être attendus, la durée ne trahit plus le compte ([170319a](https://github.com/Cimavia/cimavia/commit/170319a8260ef5c4a12ac4ef5b7418afead7f4f4))
* **api:** push et e-mail d'une notification partent après la réponse, l'arrêt les attend ([3fc76df](https://github.com/Cimavia/cimavia/commit/3fc76df6636994ea246f39d2d049f15e37ce86de))
* **api:** remplacer ou retirer le justificatif ne rend plus 500 si le stockage tombe ([856c8e0](https://github.com/Cimavia/cimavia/commit/856c8e0817b986512e549293fa70e66313ce6933))
* **api:** séance créée ou déplacée, sa date relue sous verrou qu'un report a pu décaler ([d6ca1ea](https://github.com/Cimavia/cimavia/commit/d6ca1ea6091bca7df25a4066b8debe261db6e009))
* **api:** settled attend les livraisons sans recopier l'ensemble, issue sonar s7747 ([6493b26](https://github.com/Cimavia/cimavia/commit/6493b26f5147a9b1b5a47f4ec9720f29cce70900))
* **api:** supprimer un brouillon retire son justificatif, après le commit et pas avant ([a9df8eb](https://github.com/Cimavia/cimavia/commit/a9df8eb7cc2bcd75305b807f625547b705a02dc0))
* **api:** supprimer un exercice ne rend plus 500 quand le stockage échoue après ([f362f3e](https://github.com/Cimavia/cimavia/commit/f362f3ef8b25752af3e50a4c7d5de424bd7dd451))
* **api:** tags triés par localecompare, tris sans mutation (sonar s2871, s4043) ([04b314f](https://github.com/Cimavia/cimavia/commit/04b314f4157f56baea1b484ebc011f166f0262b1))
* **api:** un avis d'adresse prise qui n'est pas parti rend son créneau d'une heure ([85c520d](https://github.com/Cimavia/cimavia/commit/85c520db11f0f6559b19af96d971cdc539995196))
* **api:** un compte sans la capacité exigée lit à qui l'action est réservée ([aa37e3c](https://github.com/Cimavia/cimavia/commit/aa37e3cb03bca8e01b4bd9107bc59241f4e2ce27))
* **api:** un cycle au suivi terminé ne reste à traiter que non lu, nul n'y répond plus ([4f9c5ec](https://github.com/Cimavia/cimavia/commit/4f9c5ec64e62bbf80c945065150e7e7cde7471af))
* **api:** un document retiré part de sa ligne, puis son objet par la file ([71cdc53](https://github.com/Cimavia/cimavia/commit/71cdc53c1e7b5c2b9a90abe8fc328720c1e94102))
* **api:** un double retrait de document ou de média répond 404 et ne purge qu'une fois ([20f1ff2](https://github.com/Cimavia/cimavia/commit/20f1ff2ce9ca469ee6bb82e6f7f726845c61c823))
* **api:** un envoi découpé ne se recolle plus après la rupture, débrief comme message ([c36c551](https://github.com/Cimavia/cimavia/commit/c36c551c65e49f2bb14f8cf1144e97f5c9cefeed))
* **api:** un envoi détaché qui lève quand même est journalisé, pas un rejet non géré ([500914c](https://github.com/Cimavia/cimavia/commit/500914c058bf7344ea18683b837a5eb27398a4b2))
* **api:** un média de débrief retiré part de sa ligne, puis son objet par la file ([d26fd9a](https://github.com/Cimavia/cimavia/commit/d26fd9a4b50b3ff3c8379f2fa0c994e26f67ae24))
* **api:** un non confirmé n'est effacé qu'encore périmé, l'opérateur garde ses invitations ([4030211](https://github.com/Cimavia/cimavia/commit/40302115b778e836e4d50fb9ab57d6fcfc124f3c))
* **api:** un refus vouvoyait, et le contrôle de tutoiement ne voyait pas vôtre ([47d1553](https://github.com/Cimavia/cimavia/commit/47d1553f37b0e874bc7e95e106092e301cbc94a5))
* **api:** un retrait situe sa purge dans les journaux par exercice, document ou média ([a1e6b14](https://github.com/Cimavia/cimavia/commit/a1e6b14025d3b0eec8e49a3e409f2f3e83cd4b0f))
* **api:** un stockage en échec confie l'objet à la file, le geste ne tombe pas ([0ac90d3](https://github.com/Cimavia/cimavia/commit/0ac90d348e2a0a78c85280af71c18d5ee509f08f))
* **api:** une langue illisible ne coûte plus le push, parti en français et journalisé ([89a84f1](https://github.com/Cimavia/cimavia/commit/89a84f1f45c8e163df18596f6fe30bf5fd189413))
* **api:** une page se retourne par copie, sonar s4043 et s5906 sur son test ([9784082](https://github.com/Cimavia/cimavia/commit/9784082bb283fb1a60ba9eccbe0a85d0fb7fea30))
* chaque langue se lit au lecteur d'écran avec sa propre voix, au web et au mobile ([a852ca5](https://github.com/Cimavia/cimavia/commit/a852ca5f46de00b7c518bf7254bfb6275b86e7fe))
* **i18n:** le contrôle g exige la clé nue anglaise dès que le français l'a ([15ec8f8](https://github.com/Cimavia/cimavia/commit/15ec8f8dfbdf977337c904d3ae31eacadf89da73))
* la pastille se relit quand un autre appareil l'a devancée ([966b511](https://github.com/Cimavia/cimavia/commit/966b51150ace89e2b2d9243ef6c5bdcdecb1c46e))
* le placeholder de la fiche athlète ne cite plus de blessure, web et mobile ([2754bfb](https://github.com/Cimavia/cimavia/commit/2754bfbade6cd0fe87c586077b59aea8f990419e))
* **mobile:** au changement de segment, la boîte attend sa réponse sans annoncer son vide ([ae79254](https://github.com/Cimavia/cimavia/commit/ae79254848e4934fde2f9a116772eed785ff0c09))
* **mobile:** hors ligne sans cache, le débrief dit attendre le réseau au lieu de tourner ([1133fc1](https://github.com/Cimavia/cimavia/commit/1133fc135007b69ad467909282a002097e5eb958))
* **mobile:** l'archive de mes coachs dit la panne des fils et offre de les relire ([ae565f9](https://github.com/Cimavia/cimavia/commit/ae565f935f2a4bb188d7253212e715b6c9a76120))
* **mobile:** l'envoi en attente se lit dans le cache et rejoue dans l'ordre ([583ceaf](https://github.com/Cimavia/cimavia/commit/583ceaf5ab1b8e34d85e2ca4c15e9f3e93037016))
* **mobile:** l'erreur d'un parcours e2e dit si la liaison adb a lâché ([973c11d](https://github.com/Cimavia/cimavia/commit/973c11dea0608f34ec72afc7aee649a71daf3206))
* **mobile:** la build e2e a 1 gio de metaspace, sans lint ni daemon : l'apk sort en ci ([2a961db](https://github.com/Cimavia/cimavia/commit/2a961db7a14189d55678c47d25401f0c2cfeae54))
* **mobile:** la fiche n'offre de modifier qu'une fois le suivi su en cours ([5f58707](https://github.com/Cimavia/cimavia/commit/5f5870734f2f534f528f9d24858c7cd20ac1c293))
* **mobile:** la pastille de la fiche athlète garde la taille de son en-tête ([31b571d](https://github.com/Cimavia/cimavia/commit/31b571d61b1634667d5117f0d5f2b52749527701))
* **mobile:** la purge du cache retire les téléchargements abandonnés en route ([690b1a8](https://github.com/Cimavia/cimavia/commit/690b1a89eaef847d80d62d8d64d427fc208442ef))
* **mobile:** le canal des push vibre comme le repli, retiré quand rien n'y est affiché ([0abb48e](https://github.com/Cimavia/cimavia/commit/0abb48e33c62a5f923153d945977fcb117ea529c))
* **mobile:** le débrief dit qu'un texte, une note ou un retrait attend le réseau ([05ee5dd](https://github.com/Cimavia/cimavia/commit/05ee5ddf0bdd04cab45f3bbc7e1b6d791c5712c4))
* **mobile:** le débrief tait le rang du lot pendant la compression, comme le fil ([280a53e](https://github.com/Cimavia/cimavia/commit/280a53e1ab1ee94925c42ca1dcbc3f488301008d))
* **mobile:** le fil et la réponse de débrief disent qu'un envoi attend le réseau ([2e52e7a](https://github.com/Cimavia/cimavia/commit/2e52e7ac4b1067ed93683fd5e660169a372a5d51))
* **mobile:** le fil fermé ne redit pas en panne le refus qui l'a fermé ([5422496](https://github.com/Cimavia/cimavia/commit/54224961c1363ead14d86dffb3882d4a5a87c7a9))
* **mobile:** le groupe des langues porte un nom pour le lecteur d'écran ([646fe69](https://github.com/Cimavia/cimavia/commit/646fe6912a37bf2749702430b7fdda9b9aa63d98))
* **mobile:** le jpeg d'une photo envoyée est effacé du cache, comme la copie d'une vidéo ([6a79cac](https://github.com/Cimavia/cimavia/commit/6a79cac66beb453dfe2ae58e46193b256a2cc5fb))
* **mobile:** le résumé posé par la ligne est à relire, un débrief complété se marque lu ([5d46666](https://github.com/Cimavia/cimavia/commit/5d46666422588d2cf0ba7f5d426140a264789a52))
* **mobile:** le sondage ne relit que la page la plus récente, urls et effacements compris ([0707227](https://github.com/Cimavia/cimavia/commit/0707227f884283c93a1dd6471603a8e2bf0651ec))
* **mobile:** les dernières cibles annoncent leur rôle, presstext quitte le harnais ([0012edd](https://github.com/Cimavia/cimavia/commit/0012edd9179cd38eb4ce9e16ca7f01c8f124b09d))
* **mobile:** les documents écrits avant 947 sont abandonnés et redescendus ([10a0b7f](https://github.com/Cimavia/cimavia/commit/10a0b7f7b6223b0a1111aa70f3160ac4731b6f50))
* **mobile:** les factures annoncent leurs rôles, ligne dépliée et page affichée comprises ([2aaab31](https://github.com/Cimavia/cimavia/commit/2aaab313df4f109ec93e8b61c0635865ec13f3b4))
* **mobile:** les liens de l'auth et changer de compte annoncent leur rôle ([f3391ca](https://github.com/Cimavia/cimavia/commit/f3391ca0b4ad4e671cf9ab7211e303ab6b8bf220))
* **mobile:** les push tombent dans un canal traduit, le repli anglais d'expo est retiré ([0eea88e](https://github.com/Cimavia/cimavia/commit/0eea88e60a1ab0b845fe752da69d160b258734e9))
* **mobile:** les rappels annoncent leurs rôles, échéance cochée et onglet sélectionné ([8f1666e](https://github.com/Cimavia/cimavia/commit/8f1666edc45163610f1be9c9d1fb1f7a94d0d122))
* **mobile:** les refus de casquette nomment le geste qui lève le blocage ([e191d61](https://github.com/Cimavia/cimavia/commit/e191d61064feb248fa59e678ff90f5a52c06ae6c))
* **mobile:** thème de navigation pris d'expo-router, seul contexte que lisent ses piles ([6229531](https://github.com/Cimavia/cimavia/commit/622953164fc3517602770a8ff82b26e55f5f1b47))
* **mobile:** un document hors ligne se télécharge à côté puis se déplace, jamais tronqué ([0afbac2](https://github.com/Cimavia/cimavia/commit/0afbac2bf5c5478ba575faccfc279a360ebbf97b))
* **mobile:** un média dans une bulle à soi passe au blanc comme le texte, contraste aa ([4ad2dda](https://github.com/Cimavia/cimavia/commit/4ad2ddac1a51794e298054bf35cdaf3c9208e351))
* **mobile:** un refus de fin de suivi relit la fiche ou le débrief, et se dit tel quel ([8e5a495](https://github.com/Cimavia/cimavia/commit/8e5a4958c541c9e59c9d8fccfe7f7c41a186547a))
* **mobile:** un texte refusé pour suivi terminé relit les fils, le fil ouvert se referme ([aa176d5](https://github.com/Cimavia/cimavia/commit/aa176d5ad26bb3276b31ca77cc92c6d28aa00f16))
* **mobile:** une build e2e bloquée échoue en 20 min, daemon compris, sans être annulée ([beef763](https://github.com/Cimavia/cimavia/commit/beef763cc34187f26b1dc3474068435cffe9026f))
* **mobile:** une copie plus lourde ou illisible est écartée, l'original part à sa place ([849b511](https://github.com/Cimavia/cimavia/commit/849b511d7dbce2a00cbe68b51c533d2a02592da4))
* **mobile:** une page d'avant annulée par une relecture se redemande seule ([0e9c189](https://github.com/Cimavia/cimavia/commit/0e9c1897d9ac7225124224c3d64524e57d11f06d))
* **mobile:** une relance e2e attend la fin des coupures adb de l'émulateur ([8047803](https://github.com/Cimavia/cimavia/commit/8047803c6e1e08380627433fe9a6ab5c882684b8))
* **mobile:** une relecture ne retire plus le formulaire d'un débrief déjà offert ([d0a9bc4](https://github.com/Cimavia/cimavia/commit/d0a9bc40ff6506ddb9c432b6be716912bf5248ca))
* **mobile:** une réponse de débrief refusée dit pourquoi sous la barre, comme le fil ([adc3971](https://github.com/Cimavia/cimavia/commit/adc3971bf49891b559a9fff5776500b67b768fe9))
* **reminder:** les rappels d'un suivi terminé sont effacés et renaissent s'il reprend ([75861ae](https://github.com/Cimavia/cimavia/commit/75861ae56172974f6e00810244c759b18d92094a))
* **shared,web,mobile:** les durées d'entraînement s'écrivent à l'anglaise en anglais ([f0e0fbd](https://github.com/Cimavia/cimavia/commit/f0e0fbdf116fbb10a4f1a2e92e8000644877e227))
* **shared:** « 1,500 » refusé en anglais, où la virgule groupe les milliers ([6e27d07](https://github.com/Cimavia/cimavia/commit/6e27d0756d4acbe999500c9713f37053a587e065))
* **shared:** select stable pour les boîtes par pages, plus de recalcul à chaque rendu ([6c1ea95](https://github.com/Cimavia/cimavia/commit/6c1ea95d61cccdddde6130e75643c14d180e8cc9))
* **shared:** une cellule refusée et trois refus de schéma se lisent dans chaque langue ([7f34e8a](https://github.com/Cimavia/cimavia/commit/7f34e8a913e65c73d92b5d6c352ccd352b59ed80))
* **shared:** une plage en anglais écrit oct 12 – 18, le mois partagé où la langue le met ([72cee3b](https://github.com/Cimavia/cimavia/commit/72cee3b92090f7bd4f62fb87438a4fbe136229fb))
* **tenancy:** seul un lien rompu ferme le fil direct, un couple sans lien reste ouvert ([24d5aca](https://github.com/Cimavia/cimavia/commit/24d5acaa149fcf0e65e5961c551db9b8beb7d2a1))
* **web:** des liens illisibles n'éteignent plus la réponse au débrief, l'api tranchera ([b7c6508](https://github.com/Cimavia/cimavia/commit/b7c650807d4364c581336f58cbadbeafb3675da9))
* **web:** échap ne ferme plus un panneau caché sous la reconnexion, qui le rend inerte ([92ed875](https://github.com/Cimavia/cimavia/commit/92ed875dda43e81c09e98879513d2c3f1f70b05a))
* **web:** en mode strict, un panneau monté ouvert laisse le focus à son champ autofocus ([f34af40](https://github.com/Cimavia/cimavia/commit/f34af40c70f9824376789a63803a76c6772f016c))
* **web:** l'archive repliée ne désigne plus par aria-controls une liste absente du dom ([f07e591](https://github.com/Cimavia/cimavia/commit/f07e5911664440993b9c983a6a281fa22798b7de))
* **web:** l'image refuse un dsn ou des médias que la csp bloquante couperait sans bruit ([12f1d23](https://github.com/Cimavia/cimavia/commit/12f1d23d23ed2c4895318b2cef94bf9470bfd676))
* **web:** l'inertie se compte par élément, le premier calque fermé ne rallume plus l'écran ([7ae395e](https://github.com/Cimavia/cimavia/commit/7ae395e059371b4dc6289de2498213443d5e24e9))
* **web:** la boucle de tab compte lecteurs et zones éditables, saute le visibility hidden ([f11df50](https://github.com/Cimavia/cimavia/commit/f11df5096e4a3f21bf32d1d1ca810afd92d3968d))
* **web:** la csp bloque, un seul en-tête, frame-ancestors compris, report-uri gardé ([37df336](https://github.com/Cimavia/cimavia/commit/37df3367422d5558b73d570c0517ebb4b4842111))
* **web:** la fiche ne rompt pas sur une saisie non enregistrée, et fermée dit fermer ([95bd5f2](https://github.com/Cimavia/cimavia/commit/95bd5f2a2b942ec92e2f6f9934b043ac3d1efa4a))
* **web:** la politique compte l'invitation d'une entreprise dans sa base légale ([79390d3](https://github.com/Cimavia/cimavia/commit/79390d36088b35a225a56ed1bb9015dbc76a2f32))
* **web:** la poubelle d'une carte de séance s'écarte du bord droit, comme la poignée ([85d9e63](https://github.com/Cimavia/cimavia/commit/85d9e635098631f9daaf0b9758e399111f4bd012))
* **web:** la tête du fil s'annonce par un output, rôle status natif, sonar s6819 ([5c01333](https://github.com/Cimavia/cimavia/commit/5c01333814096766fd705cddd67574f40b73074b))
* **web:** la tuile planifications ne compte plus les cycles des suivis terminés ([140ec27](https://github.com/Cimavia/cimavia/commit/140ec271d6de2a5873d844359970517eef4f53e1))
* **web:** la variante raccourcit un titre à la borne pour que son suffixe tienne ([26f7521](https://github.com/Cimavia/cimavia/commit/26f75216462186f47453b11a77b62878c61ed943))
* **web:** le constructeur se remonte par cycle, rien de la source ne suit la copie ([401aee1](https://github.com/Cimavia/cimavia/commit/401aee1bd648da6e0cd8bf2ff02ba5b4c0bcc35c))
* **web:** le formulaire de débrief attend la séance, pour ne pas se retirer sous la frappe ([04193fd](https://github.com/Cimavia/cimavia/commit/04193fd9783146595332959e027b956e883203a6))
* **web:** le panneau est un dialog ouvert par son attribut, tab écouté sur lui, pour sonar ([1c7ef93](https://github.com/Cimavia/cimavia/commit/1c7ef933cfc7c7f0b8f8f00936e8d63519a0d909))
* **web:** le panneau latéral retient le focus, éteint l'écran derrière puis le rend ([65b0b70](https://github.com/Cimavia/cimavia/commit/65b0b7013c3566d57cec917d0e39702f1f48033b))
* **web:** le panneau rend le focus une seconde fois quand un dialogue enfant le retenait ([256ecf9](https://github.com/Cimavia/cimavia/commit/256ecf983dabf2b49b95fdf0df57bb2876dcc182))
* **web:** le sondage ne relit que la page la plus récente, urls et effacements compris ([4999345](https://github.com/Cimavia/cimavia/commit/4999345c1b459a12a6a947058ae45dc7aa3c91c3))
* **web:** les boutons à icône seule de la bibliothèque passent au carré de 24 px ([73f9e73](https://github.com/Cimavia/cimavia/commit/73f9e7390af6d6774971487500c65b968adaa384))
* **web:** réessayer relit aussi le résumé, les segments retrouvent leur total ([dd54802](https://github.com/Cimavia/cimavia/commit/dd54802c58c68d6c76763ce47b0081981049579d))
* **web:** report auto-coaché sans athlète ni facture, l'aide dit que le début se reporte ([e64b7b2](https://github.com/Cimavia/cimavia/commit/e64b7b2f4d568124fb001fa8ba4523f2f448acb5))
* **web:** un bouton à icône seule devient un carré de 24 px, comme le veut le wcag 2.5.8 ([ac2e0fa](https://github.com/Cimavia/cimavia/commit/ac2e0fac601bad60eba117ae6455cc5767dbbecd))
* **web:** un lien de séance en panne le dit, un débrief disparu n'offre plus de réessai ([bc1efb9](https://github.com/Cimavia/cimavia/commit/bc1efb983baac49db26a851a385e2ceb033e0032))
* **web:** un média dans une bulle à soi passe au blanc comme le texte, contraste aa ([f719da5](https://github.com/Cimavia/cimavia/commit/f719da535ca5d6626fb55ddb139ed84ae6f9f39a))
* **web:** un refus d'insertion ou de report relit le cycle, le geste ne reste pas ouvert ([9ae399b](https://github.com/Cimavia/cimavia/commit/9ae399b372dc62ffc561f6afa0f549698eb565b8))
* **web:** un suivi terminé pendant la saisie remonte l'en-tête sur le cycle enregistré ([60e6dde](https://github.com/Cimavia/cimavia/commit/60e6ddec87ba364b23b5db846316e293437b3724))
* **web:** une page d'avant annulée par une relecture se redemande seule ([76d6928](https://github.com/Cimavia/cimavia/commit/76d69287d28edf9643fb24cc053538f0c345a9a7))


### Performance

* **api:** la composition copiée s'écrit par lots, une requête par table, revue de [#929](https://github.com/Cimavia/cimavia/issues/929) ([ae9bfca](https://github.com/Cimavia/cimavia/commit/ae9bfca5516303c0884bd90b5152349e636e78f2))
* **api:** ouvrir un fil neuf ne recherche plus deux fois la conversation ([5f5af15](https://github.com/Cimavia/cimavia/commit/5f5af15fd927ff832561ca6cc4ed8a1419b26e70))
* **mobile:** l'encodeur ne remonte l'avancement qu'à chaque point, pas à chaque image ([2140e9c](https://github.com/Cimavia/cimavia/commit/2140e9ca5c41db6c983dcdecaea30cfa97cf7047))
* **web:** la boîte lit la session une fois pour la liste, plus une fois par ligne ([4b9629a](https://github.com/Cimavia/cimavia/commit/4b9629add71d4f5fb43569ebefa779d95d81e0e3))
* **web:** mes coachs ne lit les fils que s'il y a d'anciens coachs à relire ([8c2b001](https://github.com/Cimavia/cimavia/commit/8c2b001f6a4fa773d5ded3941c6ad19cae8fb8ca))


### Technique

* **api:** get /reminders retiré, chaque segment de mes rappels a sa route ([acc9e62](https://github.com/Cimavia/cimavia/commit/acc9e62ae4e1ccfc5a7ba502b7100bb2dcacdf99))
* **api:** la copie des séances sort de la copie de semaine, pour le cycle entier ([7399a19](https://github.com/Cimavia/cimavia/commit/7399a197c3c789e79ce9dd9602b1c91207a93998))
* **api:** la file de retrait prend plusieurs clés en un seul décompte ([cd4f1fb](https://github.com/Cimavia/cimavia/commit/cd4f1fbc9a6164a5aab0213d35658dd23265b3e7))
* **api:** la file des envois détachés sort des notifications pour servir aux e-mails ([482c64c](https://github.com/Cimavia/cimavia/commit/482c64c24425b30a8f211a0115e936f00b6a2b1b))
* **api:** la garde du suivi terminé ne cite plus la réaffectation, déjà une écriture ([5b897a9](https://github.com/Cimavia/cimavia/commit/5b897a9380b01bea295c407080ddda55975de80f))
* **api:** le curseur de page trie sur la colonne voulue, plus seulement la création ([ec90c66](https://github.com/Cimavia/cimavia/commit/ec90c663a09a31a4cbe074e9d22f57cd3cbf5e5a))
* **api:** retire la colonne description, recopiée sans plus être lue ([375971a](https://github.com/Cimavia/cimavia/commit/375971aec81237923034a41e2bf8541d03350aef))
* **builds:** la garde des doublons couvre le web, même quand l'image a échoué ([9dc852b](https://github.com/Cimavia/cimavia/commit/9dc852be61e8d2152e17e61b4022cb997cc50ae6))
* **dependabot:** la majeure de typescript attend @nestjs/cli, plus la sortie de node10 ([ccb2617](https://github.com/Cimavia/cimavia/commit/ccb26179369c579e380ada64f7b2585f724bda52))
* **deploy:** silo et mc en 2026-11-12, contre les failles critiques sn-2026-020 et 022 ([c3061f7](https://github.com/Cimavia/cimavia/commit/c3061f745238cc79fdbb6b276880e9d496fd63f6))
* la pastille exige son dto, pour qu'aucun écran ne l'oublie ([0cde7fe](https://github.com/Cimavia/cimavia/commit/0cde7fef9d3f0037288ec76303f89e987e3167bc))
* le job e2e mobile dit pourquoi sa build reste dans l'étape de l'émulateur ([3172d04](https://github.com/Cimavia/cimavia/commit/3172d04437e0d1c7e243a8ac5b73d604e29df8fe))
* libellé d'envoi sans ternaire imbriqué et assertions précises, issues sonar ([bc89f1b](https://github.com/Cimavia/cimavia/commit/bc89f1bc13fb5dc2f7f62e4a71d35287f43eeac7))
* **lint:** le mobile refuse tout import de @react-navigation/*, qu'expo-router embarque ([fabcf50](https://github.com/Cimavia/cimavia/commit/fabcf5004f5c6e0d06407d117fa7615d661b11d0))
* **lint:** les règles de refus voient aussi refine, length, error et le refus vide ([3abf1d0](https://github.com/Cimavia/cimavia/commit/3abf1d02a3c7fdf162437b947b94675a95ee76df))
* **lint:** un refus ou un message de schéma écrit en dur est refusé ([a980e2d](https://github.com/Cimavia/cimavia/commit/a980e2d99aaa18805ecbf7d43ab0ab7c14ef4ed4))
* **lint:** une règle biome refuse un pressable du mobile sans rôle d'accessibilité ([d8722f3](https://github.com/Cimavia/cimavia/commit/d8722f3c6ea4a79be3e92bcf32bd6510c5599104))
* **mobile:** ajoute react-native-compressor pour réencoder la vidéo sur le téléphone ([65679ed](https://github.com/Cimavia/cimavia/commit/65679ed391b61f9d6a6343c84a5c4c7c940ef153))
* **mobile:** queryclient.query remplace fetchquery, déprécié (sonar s1874) ([fc48faa](https://github.com/Cimavia/cimavia/commit/fc48faacbcd3f69b103718f30077b2da3acd2beb))
* **mobile:** retire @react-navigation/native, que plus rien n'importe ([9f2334f](https://github.com/Cimavia/cimavia/commit/9f2334fc785c45c853cfe529336bf745bf6bf1da))
* paramètres du smoke web-image nommés en variables locales (sonar s7679) ([306ceaa](https://github.com/Cimavia/cimavia/commit/306ceaaa09939d6ac096d8fd077e56e14b10dfc7))
* retire la description d'exercice, la consigne structurée en tient lieu ([09d0dcb](https://github.com/Cimavia/cimavia/commit/09d0dcbda1cacc94e0714093d5a81f44881347c0))
* **shared:** boîte des débriefs générique, pour servir aussi l'historique des rappels ([e6d42c7](https://github.com/Cimavia/cimavia/commit/e6d42c797326063ae6732a2e94581ccdba4d894b))
* **shared:** le dist commonjs sort de node10 pour node20, son js émis inchangé ([571316c](https://github.com/Cimavia/cimavia/commit/571316c4d187ed2508af7f8648388c7bcc268c60))
* **shared:** le mode d'écriture d'un cycle appelle canwrite au lieu de la recopier ([fae8de0](https://github.com/Cimavia/cimavia/commit/fae8de0e8d51955b0945266bb7314158b977ae86))
* **shared:** lectures de mes rappels partagées, web et mobile ne les recopient plus ([ae438fc](https://github.com/Cimavia/cimavia/commit/ae438fcd80c63ca095f0fc980947b9af23619b7f))
* **shared:** les messages des schémas se nomment, pour se traduire ([1954686](https://github.com/Cimavia/cimavia/commit/195468604c2dd26b0b1062fff36ca2bdab459672))
* **shared:** plus de couture de la page la plus récente côté client, l'api la relit ([568b784](https://github.com/Cimavia/cimavia/commit/568b7843a4c3cb68668e405be4cd8d6593bf43de))
* **shared:** segments de la boîte en une table partagée, clé to_process et non todo ([e201f4c](https://github.com/Cimavia/cimavia/commit/e201f4cc0f43ab7e51b9ec198bd0de52bc9b1c67))
* **shared:** une seule garde de langue, que le catalogue des e-mails reprend ([a19d99c](https://github.com/Cimavia/cimavia/commit/a19d99c55046a6c482ff4e64a0391e6ddb095362))
* **sonar:** les catalogues de refus sortent du calcul de duplication ([d8801e8](https://github.com/Cimavia/cimavia/commit/d8801e813caa63ce37e69dcbbbb0be9c8dd6e1e3))
* **tsconfig:** la cible nest passe en node20, qui sait nest 12 esm chargé par require ([bf386a2](https://github.com/Cimavia/cimavia/commit/bf386a23def02ce34d361cafce737239e01c312c))
* **web:** la descente par sentinelle sort des débriefs, pour servir aussi les rappels ([36f8ca8](https://github.com/Cimavia/cimavia/commit/36f8ca80768e22bacb94d8a137b7c4ff99fd5738))
* **web:** plus de branche hors d'atteinte des tests dans le panneau et modal-layer ([047bc36](https://github.com/Cimavia/cimavia/commit/047bc3683dbad23c33fd8ff2a25d7fdcee7d8ce0))
* **web:** queryclient.query remplace fetchquery, déprécié (sonar s1874) ([fb54f38](https://github.com/Cimavia/cimavia/commit/fb54f381f924293b15bd3ee4cdac045ea91f737c))

## [1.19.1](https://github.com/Cimavia/cimavia/compare/v1.19.0...v1.19.1) (2026-11-23)


### Corrections

* **mobile:** 24 promesses de requête marquées void, sonar s9383 bloquait la 1.19.0 ([c8ef7d5](https://github.com/Cimavia/cimavia/commit/c8ef7d5aca7e00f8f35315083ce3e931514fb263))
* **web:** 30 promesses de requête et de navigation marquées void, s9383 bloquait la 1.19.0 ([655cf23](https://github.com/Cimavia/cimavia/commit/655cf2331bf8d185558d8b8b45f1a27cfc134df5))

## [1.19.0](https://github.com/Cimavia/cimavia/compare/v1.18.0...v1.19.0) (2026-11-23)


### Fonctionnalités

* **api:** au démarrage, chaque groupe de config optionnel dit ce qui ne marchera pas ([06993b5](https://github.com/Cimavia/cimavia/commit/06993b54ba99319d3bf7488cfaf8da2076d0f167))
* **api:** au démarrage, les migrations en attente ou en échec sont journalisées ([90e3953](https://github.com/Cimavia/cimavia/commit/90e3953ac1c0e5eba8b616493d4fa101c7282a5a))
* **api:** bornes serrées sur les url d'upload, l'envoi de message et les invitations ([6d2c379](https://github.com/Cimavia/cimavia/commit/6d2c3790895c96ec48bef214031eb7dcd3d2cf35))
* **api:** plafond de débit par acteur sur toute route, hors sonde et tick, et hors sentry ([4fbce73](https://github.com/Cimavia/cimavia/commit/4fbce73e7e81d011c56d4f85d4d559b875ca91fc))
* **mobile:** compteurs de la carte d'athlète colorés selon leur palier, comme le web ([bb12bc5](https://github.com/Cimavia/cimavia/commit/bb12bc5cb4109cdbe8f3d3150208cb25734b44c3))
* **mobile:** confirmation du débrief en vert, qu'on ne lit plus comme une erreur ([08a0d36](https://github.com/Cimavia/cimavia/commit/08a0d36b4bbbea6e2d540ee30b2b835a6a8a5008))
* **mobile:** la messagerie dit d'attendre sur un 429 au lieu d'accuser la connexion ([96a320e](https://github.com/Cimavia/cimavia/commit/96a320ed9b179a32094d336d358f94ed05f6785f))
* **mobile:** statut de séance en pastille, fait en vert et non plus en terracotta ([7cec74a](https://github.com/Cimavia/cimavia/commit/7cec74aa77b29e267759416ab3e548788c06d26a))
* **mobile:** une lecture vidéo lente remonte à sentry, avec le réseau et le débit ([5aeb859](https://github.com/Cimavia/cimavia/commit/5aeb8596f2485161d83804e904a6769fcda8c001))
* **mobile:** une lecture vidéo perdue remonte à sentry, avec ce que le natif a répondu ([e581952](https://github.com/Cimavia/cimavia/commit/e58195252925b3c59bb4610a9d4b3ed3e1a62833))
* **mobile:** variante de build e2e, sous son propre id, sans ota ni firebase, http permis ([361c677](https://github.com/Cimavia/cimavia/commit/361c677f0c8fc8d0ae7f787e4e57d44eca16392e))
* **shared:** compter les entrants arrivés après le dernier message vu au bas du fil ([4d54cdb](https://github.com/Cimavia/cimavia/commit/4d54cdb891621c0bca30d37e599629c820f848a9))
* **shared:** la raison d'un refus de réinitialisation, mot de passe trop court compris ([8fa36d1](https://github.com/Cimavia/cimavia/commit/8fa36d16208b6207c6463a44b10c86e380452f2f))
* **shared:** le 429 se traduit côté client et une lecture refusée ne se relance pas ([76882da](https://github.com/Cimavia/cimavia/commit/76882da3cec8be2e5ec05a810d6a0f19f09ec73c))
* **shared:** palier de couleur d'un compteur de non-lus, du vert au violet ([869c4f5](https://github.com/Cimavia/cimavia/commit/869c4f528359c2b7da915ad7d362f41d512a2bdd))
* **shared:** pastille du statut de séance décidée une fois pour les deux apps ([41f0f92](https://github.com/Cimavia/cimavia/commit/41f0f92967b61e9422f51b642b7b0b73d35db021))
* **shared:** un poids refusé s'arrondit au dixième supérieur, jamais égal à sa limite ([d931c72](https://github.com/Cimavia/cimavia/commit/d931c721f360800a8de9449ba7f1d230e1208ea0))
* **shared:** une lecture vidéo lente se décide dans une fonction pure, pas dans l'écran ([21d321b](https://github.com/Cimavia/cimavia/commit/21d321bb64e4c5ebf4dd76e750c7d2dde812e844))
* **shared:** une notification s'ouvre sous le titre de son type, pas sous le titre exercé ([9fd4350](https://github.com/Cimavia/cimavia/commit/9fd43506a6a7556167720c4fd8ccb823974f404e))
* **tokens:** famille violet, palier au-delà du rouge, tenue par le lint d'état ([b244310](https://github.com/Cimavia/cimavia/commit/b244310c09e3792423ba9713b226d3363258caf1))
* **web:** compteurs du tableau de suivi colorés selon leur palier, zéro compris ([56130c5](https://github.com/Cimavia/cimavia/commit/56130c59c3303192137380ea66f49526b59a093f))
* **web:** confirmation du débrief en toast, comme les autres enregistrements ([ae268cf](https://github.com/Cimavia/cimavia/commit/ae268cfd20d725f8799da7297d3327e5cd3b6dc0))
* **web:** en-têtes de sécurité, csp observée vers sentry et frame-ancestors bloquant ([e07d356](https://github.com/Cimavia/cimavia/commit/e07d356ff9eedbce6bb469b8424c58e3c46992f8))
* **web:** la racine repère un nouveau bundle en relisant le script d'entrée d'index.html ([6cbc58c](https://github.com/Cimavia/cimavia/commit/6cbc58c32a3fd66c64f89de1cfcab52de298baca))
* **web:** statut de séance en pastille, fait en vert et non plus en terracotta ([14737aa](https://github.com/Cimavia/cimavia/commit/14737aad813063a306972627401d3cb2d59291b5))
* **web:** un fil qui reste collé au bas tant que le lecteur y est, médias chargés compris ([8507b5e](https://github.com/Cimavia/cimavia/commit/8507b5e84013be1b58c4bb886e33b9d5dbc3195b))
* **web:** un geste composé refusé par la limite de débit dit d'attendre ([dcd863f](https://github.com/Cimavia/cimavia/commit/dcd863fbc0a918b762b6d4919a6196ac2ef0c265))
* **web:** une invite persistante dans la barre latérale propose de recharger ([ab7b1d6](https://github.com/Cimavia/cimavia/commit/ab7b1d67e5d25ad855f3c55b257f78d209b518a7))


### Corrections

* **api:** better auth suit la politique sentry de nest, ses lignes liées à leur requête ([521dc2a](https://github.com/Cimavia/cimavia/commit/521dc2ad93f01d1a693702f8179d2d1a4482838c))
* **api:** borne serrée par acteur sur toutes ses routes, et nulle sur une route exemptée ([5ba359f](https://github.com/Cimavia/cimavia/commit/5ba359f7706269a17ddc8478462b79118b505f20))
* **api:** compter les connexions par client, pas en compteur commun derrière cloudflare ([d80e9d0](https://github.com/Cimavia/cimavia/commit/d80e9d0838805ba805509ae18373cb1ca83916ce))
* **api:** compter une route publique par ip du client, pas par l'adresse du tunnel ([ede74d9](https://github.com/Cimavia/cimavia/commit/ede74d95041e516217a309c8b2b64f1d33bc58af))
* **api:** confronter le justificatif de facture à l'objet reçu avant de l'écrire ([9651b78](https://github.com/Cimavia/cimavia/commit/9651b78a01ea4d87e48564f6e9289029c2d8435f))
* **api:** confronter le média de débrief au type et à la taille de l'objet reçu ([616a176](https://github.com/Cimavia/cimavia/commit/616a1765da0113eb32e3d8a2b2e1246b4e35262b))
* **api:** confronter tout média de message à l'objet reçu, pas seulement le fichier ([73cb5e4](https://github.com/Cimavia/cimavia/commit/73cb5e4942e152494902f9d521ebc6fb02530ce1))
* **api:** exiger sur un tier déployé l'en-tête qui porte l'ip du client ([f8788a7](https://github.com/Cimavia/cimavia/commit/f8788a700608c9b93dee0e4b544a79dedc308269))
* **api:** journaliser les routes d'auth et les erreurs de better auth, servies avant nest ([101f5a5](https://github.com/Cimavia/cimavia/commit/101f5a5f878017917b804bc50fb3e76906741537))
* **api:** la diffusion compte les semaines sous son verrou, un cycle supprimé répond 404 ([193b91e](https://github.com/Cimavia/cimavia/commit/193b91e63a43688e816c128ecc12c81c1f07ca68))
* **api:** la reprise replie aussi les ligatures majuscules, faute de connaître la locale ([9d267db](https://github.com/Cimavia/cimavia/commit/9d267dbcc0933b25529554731ca522c085bc04df))
* **api:** le module de démarrage manquait au commit du rapport, le typecheck tombait ([3fe1a3d](https://github.com/Cimavia/cimavia/commit/3fe1a3df833b04c1f0dbd82ab7367de9a352231e))
* **api:** les tags de la copie triés par un comparateur explicite, que réclame sonar ([c39bbd2](https://github.com/Cimavia/cimavia/commit/c39bbd262e9583bc83df49355897e2574aea6573))
* **api:** ligne de journal des routes d'auth, sur la racine pino et sa liste blanche ([3cf4f52](https://github.com/Cimavia/cimavia/commit/3cf4f52409df4170f2ae4e9bb8c1134318ee4e53))
* **api:** lire un client_ip_header vide comme absent, sans quoi aucun… ([d2ee7bc](https://github.com/Cimavia/cimavia/commit/d2ee7bc9d8407c198bf64b4d6de118d163524914))
* **api:** lire un client_ip_header vide comme absent, sans quoi aucune connexion ne passe ([6ac0e2d](https://github.com/Cimavia/cimavia/commit/6ac0e2dabe50fd4d878b77bf6ddf4e1ba436d820))
* **api:** lire un client_ip_header vide comme absent, sans quoi aucune connexion ne passe ([fb22077](https://github.com/Cimavia/cimavia/commit/fb2207770705929e5ae5942245529634e1817bdd))
* **api:** ne pas envoyer deux fois à sentry une panne déjà partie par sa ligne de journal ([45e12d1](https://github.com/Cimavia/cimavia/commit/45e12d1bb05d5c036a8b02d55161ee613d643db7))
* **api:** ne plus recopier en séance ni en copie figée une image non citée ([851146f](https://github.com/Cimavia/cimavia/commit/851146f66e70d9922087fc0cab81f3a1e7b5f296))
* **api:** retirer le filtre athleteid des cycles, qu'aucun client n'appelle ([f92dbb8](https://github.com/Cimavia/cimavia/commit/f92dbb8b28cabe62dcb7bfa45a04e8320bb1acf5))
* **api:** signer le content-type de l'url d'envoi, le storage refuse un autre type ([b0d52cd](https://github.com/Cimavia/cimavia/commit/b0d52cdc1513650ade7459e8e69466be44c86d26))
* **api:** supprimer les images que la consigne réécrite ne cite plus, ligne et objet ([197bef5](https://github.com/Cimavia/cimavia/commit/197bef50eaa5043456c1f37b825becb068ec87d2))
* **api:** un message n'est plus daté avant le dernier de son fil quand l'horloge recule ([d68f53e](https://github.com/Cimavia/cimavia/commit/d68f53e3f57676de9ebf39227b2dc3f385b51fdb))
* **api:** valider toute la requête de la liste d'exercices, une clé répétée rendait 500 ([9651666](https://github.com/Cimavia/cimavia/commit/965166663f548afe09d725571721751b9fdc987d))
* **deploy:** un silo-setup non nul fait échouer la promotion, une clé sans policy passait ([08e6d8f](https://github.com/Cimavia/cimavia/commit/08e6d8f9649ff7ab3b83d2ca8a12f0dc250e0f74))
* **e2e:** le lundi du cycle déduit de la séance, plus recalculé après minuit le dimanche ([121097c](https://github.com/Cimavia/cimavia/commit/121097cdf8e16cf07f47b6e532acc963c79b0d20))
* l'inscription nomme la saisie hors bornes, l'adresse invalide et l'excès d'essais ([d30deb9](https://github.com/Cimavia/cimavia/commit/d30deb9ac19e84cf4b518d846fa04522a28463da))
* **message:** l'ouverture d'une conversation créée marquée void, dernière s9383 de l'écran ([6b4ea52](https://github.com/Cimavia/cimavia/commit/6b4ea5243d72e2d13eb152261bd2ebc6b3e6517e))
* **message:** le lien et le badge de non-lus passent en text-hi, accent-fg n'existe pas ([9c6cf13](https://github.com/Cimavia/cimavia/commit/9c6cf13ac11647146f20e04347b77846b4f94c51))
* **message:** les refetch de la messagerie marqués void, comme tranché en 504 pour s9383 ([533103e](https://github.com/Cimavia/cimavia/commit/533103e0bba8934bfaaf2bead4b8b5cfc07f447f))
* **mobile:** au débrief, une note relayée ne tait plus l'échec de la précédente ([8d6a0c1](https://github.com/Cimavia/cimavia/commit/8d6a0c12504df79d879de19a0bf519591a999389))
* **mobile:** au plafond, la note part et l'enregistrement continue dans une note neuve ([1d8d5ab](https://github.com/Cimavia/cimavia/commit/1d8d5ab2ede56b8e8767e63c1bb7a1d405aec0e0))
* **mobile:** champ relié à son libellé et bouton d'envoi nommé, pour talkback et voiceover ([18a478a](https://github.com/Cimavia/cimavia/commit/18a478a7010240a6bdada44739aff5452e8db95f))
* **mobile:** chaque étape du teardown e2e défaite seule, l'apk retirée même sans reverse ([ecbc28b](https://github.com/Cimavia/cimavia/commit/ecbc28bfdfd0954236834fff7c1a61f8aaee2272))
* **mobile:** cloche et push ouvrent une notification de son côté et y basculent le titre ([fae8b9b](https://github.com/Cimavia/cimavia/commit/fae8b9b15fd6e6c62d4ebe6b5757893073c59435))
* **mobile:** cmvbutton et cmvconfirmbutton annoncés comme boutons aux lecteurs d'écran ([f7641f5](https://github.com/Cimavia/cimavia/commit/f7641f5391a3a9899f7acbf9c63d3ab64613cc36))
* **mobile:** dans le fil, une note relayée ne tait plus l'échec de la précédente ([64f4434](https://github.com/Cimavia/cimavia/commit/64f443406e9ef0dd77d88a2574aaa78e4c7720c4))
* **mobile:** icônes d'état et onglet actif à la nuance -on, comme le texte et le web ([c19d3b7](https://github.com/Cimavia/cimavia/commit/c19d3b72c46467792f214ce920eeaca7f494ad1a))
* **mobile:** la build e2e met de côté l'android du dev client, puis le lui rend ([6064115](https://github.com/Cimavia/cimavia/commit/6064115a9716e6603d6dde95ded98976ee2147f8))
* **mobile:** la file des vignettes se met en pause pendant qu'une vidéo est lue ([33e5111](https://github.com/Cimavia/cimavia/commit/33e511198535ba31f3754bd8469c90c0b2712878))
* **mobile:** la réponse à un débrief part au titre de son écran, que l'api refusait sinon ([2628f6b](https://github.com/Cimavia/cimavia/commit/2628f6be030cd8a8c65a96ee556f9e19bf5fee1a))
* **mobile:** le cache persisté n'écrit plus les mutations en pause, comme promis ([b5b3e2a](https://github.com/Cimavia/cimavia/commit/b5b3e2a5fd532e9978bd6680bffc03748200c599))
* **mobile:** le canal android des minuteurs est nommé par le catalogue, plus en dur ([c8ba756](https://github.com/Cimavia/cimavia/commit/c8ba756f9f9caf4a20846c6d9b521cb8ce8552a5))
* **mobile:** le chrono n'avertit que d'un refus, ni en pause ni pendant la programmation ([73cba85](https://github.com/Cimavia/cimavia/commit/73cba858e764575d02bc385d8d28d286e1ff0b5f))
* **mobile:** le fond plein écran de la photo sort aussi de l'arbre talkback sur android ([aa97dcd](https://github.com/Cimavia/cimavia/commit/aa97dcd223abbbffa251305b4ce6a400169fef3f))
* **mobile:** le natif arrête la note vocale au plafond et elle part au lieu de se perdre ([2378ea8](https://github.com/Cimavia/cimavia/commit/2378ea889077dc2dd5c15069c28ca0adc13971e1))
* **mobile:** le relais vocal prend un fichier neuf par note et libère le service à temps ([24ad1e1](https://github.com/Cimavia/cimavia/commit/24ad1e1b847ec07001a0341e8ae01f774f02edac))
* **mobile:** le retrait de média a sa ligne d'erreur, muette sur 401, recalée sur 404 ([f5812b5](https://github.com/Cimavia/cimavia/commit/f5812b53a71253f415c836d4de8461be4da8f33e))
* **mobile:** le tableau de bord lit et ouvre les factures en coach, pas au sélecteur ([5966a85](https://github.com/Cimavia/cimavia/commit/5966a85df9c33fbdfac9e6881fc58c861949c31f))
* **mobile:** le teardown e2e mobile nomme les étapes qu'il n'a pas pu défaire ([694b30d](https://github.com/Cimavia/cimavia/commit/694b30de7363d062e02a45702510b7ee12390a5e))
* **mobile:** lecteurs et enregistreur de médias nommés et annoncés comme boutons ([d924a2b](https://github.com/Cimavia/cimavia/commit/d924a2be9d18baff8570fc3983d9351a774cfc83))
* **mobile:** les notes vocales partent en file, et l'échec de chacune reste retenu ([61dee06](https://github.com/Cimavia/cimavia/commit/61dee06935c5e70583ed43686e06d512b2c9ae70))
* **mobile:** lien adb reverse reposé avant chaque flux e2e, pour survivre à une coupure ([814bf8d](https://github.com/Cimavia/cimavia/commit/814bf8dc3556b7008966318dde19dd39eded8c16))
* **mobile:** maestro arrêté avec son test, sinon il pilote l'appareil pendant la relance ([36dc37c](https://github.com/Cimavia/cimavia/commit/36dc37c82a44884cf3bf06db941d96d70329420f))
* **mobile:** note vocale sans durée rendue —, vignette vidéo nommée avec sa durée ([58dd4c2](https://github.com/Cimavia/cimavia/commit/58dd4c25086c3f22a1e4a36bf014e7b243a40fcf))
* **mobile:** payer ou annuler une facture rafraîchit aussi le rappel clos et la pastille ([c976acd](https://github.com/Cimavia/cimavia/commit/c976acd96e5b7fdc1c9dc97271766076b500a9f7))
* **mobile:** texte blanc sur l'aplat foncé, pastille d'onglet peinte sans le thème ([45a106b](https://github.com/Cimavia/cimavia/commit/45a106b358143a110205d6add8530caadc115ff6))
* **mobile:** texte sombre sur les aplats d'état, badge d'onglet compris ([d58e474](https://github.com/Cimavia/cimavia/commit/d58e474990b5ff0d37006e5ddf2370ac537ffc40))
* **mobile:** textes en couleur d'état passés à la nuance -on, lisible en aa sur une carte ([3caf9e7](https://github.com/Cimavia/cimavia/commit/3caf9e772fd1caf435cf2f5d85962d3793f43ef4))
* **mobile:** un écran quitté retire ses vignettes de la file au lieu de les télécharger ([8387ff3](https://github.com/Cimavia/cimavia/commit/8387ff385a823b9f46a7d0a94be1313afe587c30))
* **mobile:** une image de consigne en échec repart du chargement quand son url change ([72fe91b](https://github.com/Cimavia/cimavia/commit/72fe91b57b1b7cb680f0b32b26e8ce1993febb14))
* refus de l'api et 429 passent par un seul message, dont la clé vit dans shared ([628d729](https://github.com/Cimavia/cimavia/commit/628d7291aa00488157f381c75d65fa256e7e7537))
* **shared:** la recherche replie œ et æ, et une migration reprend les titres déjà en base ([6b277f2](https://github.com/Cimavia/cimavia/commit/6b277f29243eac8422ac2ae9e5ae43b9a3cd2af8))
* **shared:** sentry n'enregistre aucun contenu mcp, la clé arrivée en 11.11 ([45cad67](https://github.com/Cimavia/cimavia/commit/45cad6731593ae816ce5ae4b3fbbfac85b0192f5))
* **shared:** un retard d'horloge jusqu'à 2 min se lit « à l'instant », pas en date absolue ([b76dd21](https://github.com/Cimavia/cimavia/commit/b76dd21939d772d0ae7ec63ca6e2b3cf996a8528))
* **shared:** zod ne compile plus ses schémas, sinon la csp report-only noie sentry ([37d2b0a](https://github.com/Cimavia/cimavia/commit/37d2b0a1d601db09a95d3f7b8677692c7243ec0f))
* **web:** ?as= ne vaut plus que sur factures et messages, le chemin passe avant ([c092d74](https://github.com/Cimavia/cimavia/commit/c092d741c0d7c2901652e3d5c9a70c863af5cf04))
* **web:** « débrief reçu » ouvre ce débrief côté coach, plus la boîte de réception vide ([0721397](https://github.com/Cimavia/cimavia/commit/0721397f32bf23fe390c07942e2df999741a23d5))
* **web:** borner aux capacités du compte pour que la nav ne montre plus l'espace d'un autre titre ([42631bd](https://github.com/Cimavia/cimavia/commit/42631bde1441c30673215fb084e1a9096ed8bedc))
* **web:** borner la recherche de la bibliothèque à ce que l'api accepte ([a2ebebb](https://github.com/Cimavia/cimavia/commit/a2ebebb2656a11d5aa6f55a6adc66357ec16feef))
* **web:** boutons ghost et danger bordés, qu'on ne lit plus comme un libellé ([79edd8f](https://github.com/Cimavia/cimavia/commit/79edd8fdf402af1f83b7b9aea9043725b35e726b))
* **web:** chaque toast porte sa propre échéance, le minuteur survivait au démontage en ci ([72e2682](https://github.com/Cimavia/cimavia/commit/72e2682f3c737b29baada9a08b4d05501e3d7106))
* **web:** chaque toast porte sa propre échéance, le minuteur survivait au démontage en ci ([6e0247f](https://github.com/Cimavia/cimavia/commit/6e0247f2d3066fc925319ee33d661cad68a6c210))
* **web:** l'éditeur de consigne ne crée seul que des liens http(s), visibles à la saisie ([36e9d4e](https://github.com/Cimavia/cimavia/commit/36e9d4eba044c78add935cb0270da3bbba1bb40d))
* **web:** la cloche et la cellule de dosage s'ouvrent en dialog natif non modal ([e99cc69](https://github.com/Cimavia/cimavia/commit/e99cc69afa451b9c497d5f3990257dcbffc4463b))
* **web:** la cloche ouvre une notification de son côté et pose son titre dans as ([5847830](https://github.com/Cimavia/cimavia/commit/58478303fb944e0c2846b6123c1bca9d7a3cdfaf))
* **web:** la consigne n'offre plus sous-liste ni saut de ligne, perdus à l'enregistrement ([f1a8f60](https://github.com/Cimavia/cimavia/commit/f1a8f60232724c0e238cba83a81c50e17a240f3c))
* **web:** la conversion jette un lien hors http(s), un mailto ne bloque plus l'exercice ([616f010](https://github.com/Cimavia/cimavia/commit/616f010c71acabe80bc57464993419c714715190))
* **web:** la note vocale demande l'aac, chromium sans encodeur met de l'opus dans le mp4 ([cc31c45](https://github.com/Cimavia/cimavia/commit/cc31c45ee4c8ca665a49cbe45312aae0223e9e35))
* **web:** la réinitialisation annonce d'emblée un lien expiré, déjà servi ou absent ([53723d0](https://github.com/Cimavia/cimavia/commit/53723d066161aef7f2bb5e16402e03734877da05))
* **web:** la réinitialisation lit la raison partagée, bouton inactif sur lien mort ([62c5b68](https://github.com/Cimavia/cimavia/commit/62c5b68c1e136634991759fd5198db79f3ad6d53))
* **web:** la séance du constructeur ouvre son panneau dès le clic et dit qu'elle charge ([eba4995](https://github.com/Cimavia/cimavia/commit/eba49957a51abdd823a71d22c766b3f0521c4138))
* **web:** la séance du constructeur ouvre son panneau dès le clic et dit qu'elle charge ([0e1cb45](https://github.com/Cimavia/cimavia/commit/0e1cb457d2a0366947dd0fb58b2d622a197ba4f1))
* **web:** le fil ne recolle plus un lecteur qui remonte et signale les messages arrivés ([c66c026](https://github.com/Cimavia/cimavia/commit/c66c0268a205d7fecb198aa22dda7b6990745b4b))
* **web:** le mot de passe changé reste affiché au rechargement, le succès vit dans l'url ([89c81f6](https://github.com/Cimavia/cimavia/commit/89c81f6e6440b5719c17a5c0dfd113fb2c3ae1e5))
* **web:** le panneau qui charge la séance garde de quoi se fermer quand il couvre le fond ([33b6c89](https://github.com/Cimavia/cimavia/commit/33b6c898abc9b6032cdbb160519b40bf468e0dae))
* **web:** le plafond du justificatif vient de shared, le catalogue ne dit plus 10 mo ([44c80b3](https://github.com/Cimavia/cimavia/commit/44c80b360908138b87f49ff25e4e4ac703fc3c54))
* **web:** le refus d'image formate poids et limite par intl, plus de « 20,0 mo » ([805b095](https://github.com/Cimavia/cimavia/commit/805b095f4e2be0d7e2a89e46b79bd903630347a7))
* **web:** le sélecteur segmenté nomme son groupe, et son type refuse un sélecteur anonyme ([5118a65](https://github.com/Cimavia/cimavia/commit/5118a657dd5e3d46bae36e707b55428bed00a08c))
* **web:** le titre de bloc prend la taille subtitle, text-cmv-h3 n'existait pas ([f8c1648](https://github.com/Cimavia/cimavia/commit/f8c164809dc81fbb376507870226d36dc2012e79))
* **web:** les annonces d'état passent en output natif, lu partout comme un statut ([62639ae](https://github.com/Cimavia/cimavia/commit/62639aebd5b4ae0d49354af0f40434e7fa67104b))
* **web:** les hachures du dosage visaient des tokens absents, tailwind ne les générait pas ([0bf4e30](https://github.com/Cimavia/cimavia/commit/0bf4e3043cb21a0893e20787f190aa16dc94f65d))
* **web:** les logs nginx coupent query et referer, le jeton de reset ne s'y écrit plus ([aa2d073](https://github.com/Cimavia/cimavia/commit/aa2d073f72b5f001c76de604c4cf51094883fe0d))
* **web:** les pièces jointes interpolent leur plafond au lieu d'écrire 20 mo en dur ([0e34436](https://github.com/Cimavia/cimavia/commit/0e34436c161c25cd5e3ade4ae1e780d9baf6e14a))
* **web:** les trois navigate de opencreate marqués void, oubliés au commit précédent ([9824fdb](https://github.com/Cimavia/cimavia/commit/9824fdb64b6c62fe47e38a4d626804a82717d714))
* **web:** libellé et unité de métrique maison bornés par maxlength, plus de refus de l'api ([3156a77](https://github.com/Cimavia/cimavia/commit/3156a776cc352516230d75afebd3f59c0e1dc63c))
* **web:** n'envoyer que les images citées, et renvoyer celle qu'un ctrl+z remet ([f2c0246](https://github.com/Cimavia/cimavia/commit/f2c0246101e70c4bd1ede8dad8838936ab1dfac8))
* **web:** ne plus envoyer la capture quittée en route, et l'arrêter au plafond de durée ([dbf17f3](https://github.com/Cimavia/cimavia/commit/dbf17f3c3f92ae7ead97be2c6160d7b18875c5ce))
* **web:** passer le plafond du profil à l'enregistreur et dire son arrêt à l'écran ([9763716](https://github.com/Cimavia/cimavia/commit/9763716b9460d605e8b8a56b972894d1ab46f2c6))
* **web:** payer ou annuler une facture rafraîchit aussi le rappel clos et le badge ([008d646](https://github.com/Cimavia/cimavia/commit/008d646ebcddf6842e4eb4fe6230178d24253385))
* **web:** promesse de navigation marquée void, la règle sonar s9383 la refusait nue ([ea48272](https://github.com/Cimavia/cimavia/commit/ea482726e61d983f1b73575449cb17bb814c42da))
* **web:** recharger invalide avant de relire, un recul d'horloge faisait rendre le cache ([ea2bf25](https://github.com/Cimavia/cimavia/commit/ea2bf25c7d13ee26d81a44458a3a9436c8d0666b))
* **web:** supprimer un cycle rafraîchit aussi ses rappels purgés et le badge ([9b41aa7](https://github.com/Cimavia/cimavia/commit/9b41aa77b1d1dc9965912955f00b62c6a2f514dc))
* **web:** texte blanc sur un aplat foncé de 5 %, le sombre éteignait les boutons pleins ([647cabf](https://github.com/Cimavia/cimavia/commit/647cabf69ac59a72298b1cb83391ce7f5ccc17f6))
* **web:** texte sombre sur les aplats d'état, le clair y tombait sous aa ([a484f33](https://github.com/Cimavia/cimavia/commit/a484f332dbf680c68ee8b771ffc7da3065c59bb1))
* **web:** textes en couleur d'état passés à la nuance -on, lisible en aa sur une carte ([5a37a4c](https://github.com/Cimavia/cimavia/commit/5a37a4c7f22112dcd8adb5c4f2812a77751faa23))
* **web:** un panneau absorbe le second clic du double-clic qui l'a ouvert ([f8ce44f](https://github.com/Cimavia/cimavia/commit/f8ce44f69939373c3bbae3b0c7fe08ed838aa488))
* **web:** un refus de l'api à la réinitialisation ne passe plus pour un lien mort ([9600b2d](https://github.com/Cimavia/cimavia/commit/9600b2d9af996b4e524221ce40c56da6f7865882))
* **web:** un retrait de média refusé le dit par un toast et relit le débrief ([7bbc8fe](https://github.com/Cimavia/cimavia/commit/7bbc8fe0a89b995375c92d5e16e6025f6df4c026))
* **web:** un seul cache-control sur les assets, expires en posait un second ([b7e8bf9](https://github.com/Cimavia/cimavia/commit/b7e8bf920cefe8e6f313ee00e86cad8dcb016321))
* **web:** une séance mal relue ne s'ouvre plus sur son cache, un refus n'est pas relancé ([2768e4c](https://github.com/Cimavia/cimavia/commit/2768e4cb000e3cbfb11673456a59a2c6af04b02c))


### Performance

* **mobile:** la consigne ne lit sur le disque que les images qu'elle cite ([31bfc34](https://github.com/Cimavia/cimavia/commit/31bfc34a52a65e82b1dec9097fdbc369ef60d785))


### Technique

* **api:** emit déduit l'entité et la charge du push du type, plus de divergence ([4913212](https://github.com/Cimavia/cimavia/commit/491321287086ee7c3951fe07383efa3a2ce8b856))
* **api:** filtre tenant toujours sous and, prisma ne regroupe plus les findunique ([b96b23f](https://github.com/Cimavia/cimavia/commit/b96b23ff5d93ba5078459f5b62bd494941fe7f06))
* **api:** la copie de la séance-type sort du service des séances planifiées ([2d51bd1](https://github.com/Cimavia/cimavia/commit/2d51bd11fa0593cd7e859c0042e895811a557eb1))
* **api:** la diffusion d'un cycle a son service, seul geste qui émet sa facture ([262a6fa](https://github.com/Cimavia/cimavia/commit/262a6faee641f638926e362f5c38797ac29298cb))
* **api:** la propagation du destinataire rejoint plan.recipient ([62e15ea](https://github.com/Cimavia/cimavia/commit/62e15eabaa026993368f6923e09395f8465868e9))
* **api:** le contenu d'une journée a son service, la séance planifiée garde le sien ([7eb178a](https://github.com/Cimavia/cimavia/commit/7eb178a0a4fd51c7ac11109fe643899bc801bc9b))
* **api:** les écritures du calendrier d'un cycle en fonctions, pour deux services ([a10f9cd](https://github.com/Cimavia/cimavia/commit/a10f9cd821e35f2fda1e3b358f9dde733929ed8d))
* **api:** les gardes d'une journée planifiée à part, testées sans base ([0e75c93](https://github.com/Cimavia/cimavia/commit/0e75c93b59b2f27b5b49a798aaeb1b6eade13a0e))
* **api:** les semaines d'un cycle ont leur service, à côté de leur collage ([db0351c](https://github.com/Cimavia/cimavia/commit/db0351c1764708d39d74687741e18c05b672c4d7))
* **api:** membershipfrozenorthrow ne reçoit que le data qu'un update lui passe ([4163236](https://github.com/Cimavia/cimavia/commit/4163236e3c35ecbf82f08c050a528c3e432bb5e3))
* **api:** muter la tenancy sur trois workers, avec des logs qui survivent au timeout ([bd34765](https://github.com/Cimavia/cimavia/commit/bd3476550abfc423125cfd074ba35483c33f8437))
* **api:** parent lu toujours par requesttransaction, équivalents restants déclarés ([4e62f33](https://github.com/Cimavia/cimavia/commit/4e62f336750659d897534c7b7f37deabf71076fc))
* **api:** un seul appel pour la clé et l'objet reçu, la facture lit son brouillon avant ([40a730a](https://github.com/Cimavia/cimavia/commit/40a730ad4c5b67248c36bf091acbfe124c66ad0d))
* **api:** un tri sans ternaire imbriqué, et des candidats triés sans muter le tableau ([0c732c0](https://github.com/Cimavia/cimavia/commit/0c732c097f787af1207146c458dbf07f62d0c5f2))
* **builds:** l'export mobile passe par check:bundle, un doublon dans le bundle bloque la pr ([2811c75](https://github.com/Cimavia/cimavia/commit/2811c7576fdddecee4f89fce04a8e3607549834c))
* bump the actions group across 1 directory with 3 updates ([39cdae0](https://github.com/Cimavia/cimavia/commit/39cdae06e54a3c50d002bc9cbc6af5d8131d2db3))
* bump the actions group across 1 directory with 3 updates ([c963d82](https://github.com/Cimavia/cimavia/commit/c963d8203a18645a16082ed2f58bf39445c33701))
* cache gradle écrit par la pr, pour que ses pushs suivants ne repartent pas à froid ([dece297](https://github.com/Cimavia/cimavia/commit/dece297f0ea7edbf16087f088413a604a278d07f))
* check:tokens dans le job lint, une classe vers un token absent ne passe plus ([63afb32](https://github.com/Cimavia/cimavia/commit/63afb32b2244e0c17b3e31249ed053531116bc09))
* check() et flag() ([1b51c69](https://github.com/Cimavia/cimavia/commit/1b51c69de5e8612055e515dd0d4bfba924731b61))
* check() et flag() nomment leurs paramètres positionnels, que sonar signale sur [#825](https://github.com/Cimavia/cimavia/issues/825) ([5ea28ff](https://github.com/Cimavia/cimavia/commit/5ea28ff06918cafdc6bd057de7a72ec8c177b7eb))
* **dependabot:** majeures de typescript et tailwindcss ignorées, migrations en [#851](https://github.com/Cimavia/cimavia/issues/851) et [#852](https://github.com/Cimavia/cimavia/issues/852) ([5d29954](https://github.com/Cimavia/cimavia/commit/5d29954b38aae3abdd09522487f5c0fa94724069))
* **deps-dev:** bump the vitest group across 1 directory with 2 updates ([0173d33](https://github.com/Cimavia/cimavia/commit/0173d332a7f19e6d37433d3075487fee4f960da5))
* **deps-dev:** bump the vitest group across 1 directory with 2 updates ([ce0978d](https://github.com/Cimavia/cimavia/commit/ce0978d562ba9175848f4ccefced729dc0627aca))
* **deps:** [#838](https://github.com/Cimavia/cimavia/issues/838) et [#803](https://github.com/Cimavia/cimavia/issues/803), sentry au complet, node-forge 1.4.3, biome sans markdown ([90f3491](https://github.com/Cimavia/cimavia/commit/90f3491a00c8131d558c1f950f16f3c977ee9093))
* **deps:** bump the docker-compose group across 1 directory with 2 updates ([e852a61](https://github.com/Cimavia/cimavia/commit/e852a61216e0865c24a538dc36bcb982367e113a))
* **deps:** bump the docker-compose group across 1 directory with 2 updates ([c036e61](https://github.com/Cimavia/cimavia/commit/c036e615f8e1cdf6e4ec829de350127148c05a97))
* **e2e:** catalogue de libellés partagé et strict, seed.message repris par le web ([374a3ad](https://github.com/Cimavia/cimavia/commit/374a3adb909dee0fe265dc56ec52e93034fd8522))
* **e2e:** seed et api de test déplacés dans @cmv/e2e, pour les parcours mobiles ([a23d680](https://github.com/Cimavia/cimavia/commit/a23d680580140322fd8214f265956d25ab2cec10))
* ignorer les pages générées par archify, biome ci y relevait un millier d'erreurs ([015655c](https://github.com/Cimavia/cimavia/commit/015655ccb6d8468c66639ffdfae0ee49d4363787))
* lancer sur demande les builds mobiles eas après la promotion, une fois le nas confirmé ([1a10e22](https://github.com/Cimavia/cimavia/commit/1a10e2228bc328bc3609d968990c3f596b90c37a))
* le hook biome saute les fichiers hors du dépôt, sur lesquels biome 2.6 plante ([19b9eda](https://github.com/Cimavia/cimavia/commit/19b9eda38fb514781bda1be9850d67142ca38574))
* **lint:** la règle des couleurs d'état lit aussi clés d'objet, types ts et placeholder ([4ab564d](https://github.com/Cimavia/cimavia/commit/4ab564d99f2714a0563295d02e19c70f2de37520))
* **lint:** seule la nuance -on écrit un texte d'état, couleur native des icônes comprise ([508d3ea](https://github.com/Cimavia/cimavia/commit/508d3eac3d02f4de2b7a29edbf0ba44b8a208833))
* **lint:** shared ne dépend d'aucune feature, une règle biome le tient sur web et mobile ([3a43d9e](https://github.com/Cimavia/cimavia/commit/3a43d9e73c569a127d0a874b213aa27c6e4a4808))
* **lint:** une règle biome refuse le défaut d'une couleur d'état écrit en texte ([96383f7](https://github.com/Cimavia/cimavia/commit/96383f75e9d9221a01b4d8c51cc06b79966a3b55))
* maestro téléchargé en https jusqu'au bout des redirections, que sonar refusait ([30a5773](https://github.com/Cimavia/cimavia/commit/30a577303fff6f10a661457f6e97ac3877a310ca))
* **mobile:** basculer puis naviguer ne vit plus qu'en openunder, mes coachs compris ([491036f](https://github.com/Cimavia/cimavia/commit/491036f56ab5833559a0d7cb9ee03bde1d335620))
* **mobile:** l'onglet séances découpe ses segments par @cmv/shared, comme le web ([66a28c2](https://github.com/Cimavia/cimavia/commit/66a28c2b25497e9dbb92850e703552601a9ae993))
* **mobile:** la cible routée reprend pushtarget au lieu d'en redéclarer la forme ([f5ec4a8](https://github.com/Cimavia/cimavia/commit/f5ec4a8b00fea937c3a58f5eea535c7bbc881c48))
* **mobile:** la consigne ne lit plus le disque, feature/plan lui passe resolveimage ([dcfbcce](https://github.com/Cimavia/cimavia/commit/dcfbcce90e30976335a717d83c2a0c13004e92c6))
* **mobile:** le push se relit par la table partagée et suit le chemin de la cloche ([cd3cd1b](https://github.com/Cimavia/cimavia/commit/cd3cd1b35cd7dbd618cb7157faa3e7332a94c3ec))
* **mobile:** plus d'async sans await pour préparer un fichier ou rouvrir une séance ([d99d2d1](https://github.com/Cimavia/cimavia/commit/d99d2d10cffc5cecada9e4fa708cd93e2519dc19))
* **mobile:** poser l'ascappid testflight, sans lequel l'envoi depuis la ci échoue ([3d60a24](https://github.com/Cimavia/cimavia/commit/3d60a24250b7b416b9a2e4af874da563bf24db17))
* **mobile:** resolveimage devient obligatoire, un écran sans images écrit null ([3383573](https://github.com/Cimavia/cimavia/commit/33835734983dbeaa7c35b1f8b6e52f9b7f35bc15))
* **mobile:** titre et pièce jointe d'un envoi passent par un même objet d'options ([346765c](https://github.com/Cimavia/cimavia/commit/346765cc0940636f563f7e4b012e3cabbc8734d4))
* parcours athlete sur émulateur, job non requis, sur les pr qui touchent mobile ou api ([9714425](https://github.com/Cimavia/cimavia/commit/9714425f4c4f7fe32a37234710b2ab7363e37db3))
* **scripts:** check:bundle refuse un paquet chargé en deux copies dans le bundle mobile ([80ce0d3](https://github.com/Cimavia/cimavia/commit/80ce0d3287169e1876f54c0590352f4124d278c2))
* **scripts:** échappement des annotations github en commun, pour check:bundle ([65178cf](https://github.com/Cimavia/cimavia/commit/65178cf3c11ff81f5cb691955f18ecc8fd2cd1c5))
* **scripts:** le serveur adb de windows relayé vers wsl seulement, pas vers le lan ([961bc38](https://github.com/Cimavia/cimavia/commit/961bc3836e4b0123298208e446ae59045c5d48b8))
* **shared:** à venir / passées découpées une seule fois, pour le web et le mobile ([5db0d56](https://github.com/Cimavia/cimavia/commit/5db0d56119acd5dea59a86d8ce00c555e9756e1d))
* **shared:** entité et clé d'id du push déduites du type, pour l'api et les apps ([4a14555](https://github.com/Cimavia/cimavia/commit/4a14555ba22b7f4e4da903b1513ac9be6e8d3ced))
* **shared:** findlast pour le dernier envoi, un set pour les en-têtes à liste ([643583a](https://github.com/Cimavia/cimavia/commit/643583aee5d130ca6a0c1aa5881ec260c9467fdc))
* **shared:** le titre d'une notification vient d'une table, un oubli ne compile plus ([e8b0f04](https://github.com/Cimavia/cimavia/commit/e8b0f0484d821f5f04a727260df09a751713a8a3))
* **shared:** moveditem part dans list.util et rend null quand rien ne bouge ([6ea2d54](https://github.com/Cimavia/cimavia/commit/6ea2d54d01570e3212401dc164f1b72ed82269fa))
* **shared:** renomme le code du lien refusé, pris par sonar pour un mot de passe ([d3ac849](https://github.com/Cimavia/cimavia/commit/d3ac84933b446b7f635cb3be82d043ba0fe3b2b1))
* **shared:** usemathminmax écartée sur les dates iso, où math.max rendrait nan ([3057b7f](https://github.com/Cimavia/cimavia/commit/3057b7fd4f7a12fd504c252679498f58a37ba831))
* **tokens:** check:tokens refuse une classe cmv que tailwind ne génère pas ([8882fc9](https://github.com/Cimavia/cimavia/commit/8882fc9beb8e9e46dbe84b04db51d0a39aad86a6))
* un paramètre positionnel par local, pour que sonar voie chaque affectation ([2fd58f3](https://github.com/Cimavia/cimavia/commit/2fd58f39bf93ce0aa1aa7d5e41e0abd38f2539d1))
* **web:** invalidations du hook de facture marquées void, comme le veut sonar s9383 ([c30de20](https://github.com/Cimavia/cimavia/commit/c30de203a90519b6cd162a1010cdec80b60c6337))
* **web:** l'échelle et les colonnes de métriques déplacent par moveditem ([556eb31](https://github.com/Cimavia/cimavia/commit/556eb31944113b1830c9596e6909dbe7a219915f))
* **web:** l'écran séances de l'athlète découpe ses segments par @cmv/shared ([784cbba](https://github.com/Cimavia/cimavia/commit/784cbba175b42cd89a8e4b3e2654df8fb2a1c62e))
* **web:** la section médias du débrief athlète devient un composant ([b0ea99e](https://github.com/Cimavia/cimavia/commit/b0ea99e0e1f2174b28ce082d1fd5ff82d35a6d45))
* **web:** le cadre devient feature/shell, le design system n'importe plus la cloche ([f49e40a](https://github.com/Cimavia/cimavia/commit/f49e40a132c99bf6753ce009dd6cae37173def9e))
* **web:** le minuteur de note vocale compte avec formatmmss de @cmv/shared ([fd483ee](https://github.com/Cimavia/cimavia/commit/fd483ee81a26ee28e70abedb6b90e2dd1f591db6))
* **web:** le rail d'envoi du débrief athlète devient un composant ([c77e7e1](https://github.com/Cimavia/cimavia/commit/c77e7e1ce3f8d74c4e02a5401d2531bebe540446))
* **web:** le smoke relance la connexion que docker coupe au démarrage, rouge sur main ([4c8f23a](https://github.com/Cimavia/cimavia/commit/4c8f23a47220a1b45f874888fb75164487538d14))
* **web:** le smoke test cherche le jeton de reset dans docker logs ([6a4d285](https://github.com/Cimavia/cimavia/commit/6a4d2852fc071f1e4305dc7a80069a595918a73b))
* **web:** le smoke vérifie les en-têtes de sécurité et chaque variable obligatoire ([ea68d35](https://github.com/Cimavia/cimavia/commit/ea68d35f9e8b075b00ac3ca049171d1574262416))
* **web:** le type du justificatif vient de shared, le hook ne suppose plus un pdf ([b3b3de8](https://github.com/Cimavia/cimavia/commit/b3b3de809fbf1292caec13128027109ef9336389))
* **web:** les bandeaux lecture et conflit des constructeurs en un seul composant ([f956161](https://github.com/Cimavia/cimavia/commit/f956161ead47f9e7442edfdb1d2eda6ee7b9b2cf))
* **web:** les bornes du mot de passe passent sous auth.errors, l'inscription les dira ([7ab9526](https://github.com/Cimavia/cimavia/commit/7ab952686c33ed917bb7a749db189dc7d7f90f05))
* **web:** message et lien d'auth en commun, rôle aria selon le moment d'apparition ([9624e0c](https://github.com/Cimavia/cimavia/commit/9624e0c08264d799bd1021e1aded64137cf96542))
* **web:** ni gabarit imbriqué à l'inscription, ni import doublé au planning ([ddfa9d9](https://github.com/Cimavia/cimavia/commit/ddfa9d9a8d960a708e5c6f57c244b2e6807a2d99))
* **web:** une séance déplacée dans sa journée passe par moveditem, sans garde à elle ([08abedb](https://github.com/Cimavia/cimavia/commit/08abedb963db46e028ff9c8dac4e376cc266cd8f))
* **web:** une seule définition de route partagée, barre oblique finale comprise ([0afde43](https://github.com/Cimavia/cimavia/commit/0afde43b92fed5f712a2128c301f671627da874d))

## [1.18.0](https://github.com/Cimavia/cimavia/compare/v1.17.0...v1.18.0) (2026-11-11)


### Fonctionnalités

* **api:** accepter un pdf dans un message et le confronter au fichier déposé ([84aee8e](https://github.com/Cimavia/cimavia/commit/84aee8e38ccfe5448af1ecd91dc93935bed8dc7a))
* **api:** commande serveur pour supprimer un compte ou rejouer après restauration ([0e93f3c](https://github.com/Cimavia/cimavia/commit/0e93f3cdb4ec5b19b7c85bfae2a5b80597aa165e))
* **api:** e-mail de confirmation après la suppression d'un compte ([e9e3373](https://github.com/Cimavia/cimavia/commit/e9e33733ff0ee1e2dc14da271fe631ad0c40f985))
* **api:** e-mails de vérification d'adresse et d'inscription sur une adresse déjà prise ([b5a2192](https://github.com/Cimavia/cimavia/commit/b5a21922f7ac7268f86e2db256061edb6eef6190))
* **api:** le tick vide la file des objets à retirer, sans perdre une clé en panne ([7edb626](https://github.com/Cimavia/cimavia/commit/7edb62654297b21ed0d8fb4bd722609bb4382c3f))
* **api:** marque vérifiés les comptes existants avant d'exiger la vérification d'adresse ([4065237](https://github.com/Cimavia/cimavia/commit/40652370b92dd813d7729d19c70b7f5a555f674a))
* **api:** pas de session sans adresse vérifiée, mot de passe contesté effacé ([ee680a8](https://github.com/Cimavia/cimavia/commit/ee680a87b32333b86bb41d0c75b4a60cbde7b11d))
* **api:** supprimer son compte, mot de passe exigé, en une transaction ([6ccd8e7](https://github.com/Cimavia/cimavia/commit/6ccd8e7199ae3f9ab3e6cd5f0692f3e03faf853c))
* **api:** une facture émise survit au compte de l'athlète, file des objets à retirer ([c931bd2](https://github.com/Cimavia/cimavia/commit/c931bd270de05ac1445e6f58ebbad58cb0429a2b))
* **mobile:** après l'inscription, un e-mail à ouvrir et l'adresse à confirmer ([5e6aece](https://github.com/Cimavia/cimavia/commit/5e6aece3fb444903f7e05fef4e9e57c80f03e6d7))
* **mobile:** bouton danger et avertissement pour les gestes sans retour ([2b56f5f](https://github.com/Cimavia/cimavia/commit/2b56f5f4b2cfe16b8397b4d0767ee4a910fa0923))
* **mobile:** documents légaux à l'inscription et depuis l'app, comme l'app store l'exige ([422ccb8](https://github.com/Cimavia/cimavia/commit/422ccb8f1a26c66f53770ba6375e3837dfe2d3a1))
* **mobile:** entrée suppression du compte depuis le profil et l'écran entreprise ([eb7be36](https://github.com/Cimavia/cimavia/commit/eb7be36fddc511618b9ab3e4567752afe11bf798))
* **mobile:** joindre un pdf depuis la barre d'envoi, au choix avec la galerie ([65c6cf7](https://github.com/Cimavia/cimavia/commit/65c6cf723de95f118db549c9a59f0cf46ef4de0c))
* **mobile:** la garde ouvre le voile sur une session perdue, pas sur un départ voulu ([c6e7f62](https://github.com/Cimavia/cimavia/commit/c6e7f62f8dd698537c8b7feec3c2ec04792b3e90))
* **mobile:** la suppression purge l'appareil et vide la pile d'un seul geste ([5fe9699](https://github.com/Cimavia/cimavia/commit/5fe96991941dbf342ddb33d6347b02252900d18b))
* **mobile:** ouvrir le pdf reçu depuis sa bulle, copie purgée au changement de compte ([fff5a58](https://github.com/Cimavia/cimavia/commit/fff5a5863d3e4574f87a66ba838afbbb47a62127))
* **mobile:** supprimer son compte avec son mot de passe, confirmation à la connexion ([44cfed3](https://github.com/Cimavia/cimavia/commit/44cfed3c3ae58290b565cb39f3fb136c0ab15f42))
* **mobile:** voile de reconnexion qui garde l'écran monté et fige l'e-mail du compte ([2de8709](https://github.com/Cimavia/cimavia/commit/2de8709dbd2178b8b895d49ed312863f1bf113da))
* **shared:** chemins publiés des documents légaux, une table pour le web et le mobile ([56724c5](https://github.com/Cimavia/cimavia/commit/56724c59b4a33bae2ea61d01dca8e4ce4b0ca0a3))
* **shared:** client et messages de suppression de compte, repris par le mobile en [#796](https://github.com/Cimavia/cimavia/issues/796) ([a0f24d2](https://github.com/Cimavia/cimavia/commit/a0f24d29e4e19196d87f40ac5c5848fce08b13f3))
* **shared:** contrat de la suppression de compte et compteur d'objets purgés au tick ([45f8157](https://github.com/Cimavia/cimavia/commit/45f8157208233c9ae041f4eeccc4b0b408afd3b0))
* **shared:** durée du lien de vérification, erreurs de connexion et issue du renvoi ([139aaa9](https://github.com/Cimavia/cimavia/commit/139aaa927144348d576e4e0ec223a38c73a96281))
* **shared:** type de message fichier pour joindre un pdf, avec sa taille et ses gardes ([0b3e9ab](https://github.com/Cimavia/cimavia/commit/0b3e9ab4442f90e42e6610e554c996b2af62c181))
* **web:** après l'inscription, un e-mail à ouvrir et une page de retour du lien ([6e6e9f5](https://github.com/Cimavia/cimavia/commit/6e6e9f5790002882a7108b1694e97c24ea289993))
* **web:** documents légaux joignables avant, pendant et après l'inscription ([d65b7d3](https://github.com/Cimavia/cimavia/commit/d65b7d3bb665d96a33a6fa68b6ed5f808b50f2d1))
* **web:** joindre un pdf au fil et l'ouvrir dans un onglet sur une url re-signée ([8f5918b](https://github.com/Cimavia/cimavia/commit/8f5918b24a28129af2d8ebe87134e4319cb779f7))
* **web:** l'entreprise accède au compte, sans capacités ni notifications ([3937108](https://github.com/Cimavia/cimavia/commit/39371081094fc283e8b9087f66f965820439f925))
* **web:** page de suppression du compte et confirmation, ouvertes à toute capacité ([3d28ad1](https://github.com/Cimavia/cimavia/commit/3d28ad1620b8c03595c97d0dc751270549695a16))
* **web:** page publique de suppression sous /legal pour google play, sans nouveau bypass ([28164e5](https://github.com/Cimavia/cimavia/commit/28164e5fb5796bbb5a674c0923d40f31acc01d97))
* **web:** pages légales statiques hors de la spa, seules exemptables de cloudflare access ([4604394](https://github.com/Cimavia/cimavia/commit/460439482d450b9c7035c76cb7a6d03b7d84f9a1))
* **web:** politique de confidentialité, mentions légales et conditions d'utilisation ([a559928](https://github.com/Cimavia/cimavia/commit/a5599285291d2ef0c5c5224e9a7c4503d854531e))


### Corrections

* **api:** lien d'avant l'effacement refusé sans mot de passe, porte rejouée à la création ([6c1ffc6](https://github.com/Cimavia/cimavia/commit/6c1ffc623915436082618afdf9008622aceb1285))
* **api:** plus de nom résiduel à l'effacement, la commande attend la purge ([441a8c8](https://github.com/Cimavia/cimavia/commit/441a8c8aac8be03926774dfbbdc897558d242558))
* **api:** un compte non vérifié ne prive plus l'invité de l'e-mail d'invitation ([49891db](https://github.com/Cimavia/cimavia/commit/49891dbec8b190b9dad7779d34427b11da961b2e))
* **api:** un rappel en échec ne bloque plus la purge, ni la purge le tick ([d38d29c](https://github.com/Cimavia/cimavia/commit/d38d29caee59c890a075bd58b72b5bfd139cebe3))
* **api:** un seul avis de compte existant par heure et par adresse, contre l'inondation ([885750e](https://github.com/Cimavia/cimavia/commit/885750eab366898c1b51260c98a48354b9b67947))
* **api:** une facture d'athlète parti garde son nom figé et ne se relance plus ([958cda2](https://github.com/Cimavia/cimavia/commit/958cda29d0c7038a8c7f46b2ebc4fd66f25ec3a8))
* la politique de confidentialité se lit à l'inscription, elle ne s'accepte pas ([107e092](https://github.com/Cimavia/cimavia/commit/107e09219fa5421407dce8363f2f86049681b875))
* **mobile:** le login purge l'appareil quand le serveur confirme l'absence de session ([b111949](https://github.com/Cimavia/cimavia/commit/b1119493dafccb0c8023155befc3365a98b7be95))
* **mobile:** pdf signé au poids de sa copie, copie du sélecteur effacée après le lot ([5279183](https://github.com/Cimavia/cimavia/commit/5279183b4aa4cb360ac12be553afceaecff89044))
* **mobile:** suppression bornée à 30 s, retour bloqué et double appui neutralisé ([089adb9](https://github.com/Cimavia/cimavia/commit/089adb9b7e6cad37a11dc111e8561d9e2a1b208a))
* **mobile:** un 401 fait relire la session au lieu de laisser des écrans en erreur ([905bfff](https://github.com/Cimavia/cimavia/commit/905bfffbd83087fceeed0334e93578f39db6ba40))
* **mobile:** un document légal que le système refuse d'ouvrir est signalé à sentry ([3592e5e](https://github.com/Cimavia/cimavia/commit/3592e5e8867afd87714e89b2098363b4f766c577))
* **mobile:** un envoi qui démarre referme le choix photo ou pdf de la barre d'envoi ([f9951ab](https://github.com/Cimavia/cimavia/commit/f9951ab8926ec3dc3a13e8cd4d379611740cd162))
* **mobile:** un refetch refusé ne démonte plus la saisie d'un écran déjà chargé ([1a7ff81](https://github.com/Cimavia/cimavia/commit/1a7ff8174ea2dbea8fbe695b36bc021cd692725a))
* **mobile:** un second tap sur le micro en préparation ne casse plus l'enregistrement ([7647a8d](https://github.com/Cimavia/cimavia/commit/7647a8d26fd760a79b591fed80402f8982b4d733))
* **mobile:** une note vocale qui charge encore garde son url quand le fil se recharge ([ee5f421](https://github.com/Cimavia/cimavia/commit/ee5f42196013660770cf602073d25b70faa38750))
* **mobile:** voile verrouillé pendant le départ, purge du login jouée une seule fois ([0f849fc](https://github.com/Cimavia/cimavia/commit/0f849fc776a54ce3964291b021d129d43be1a054))
* **shared:** arrêter une progression de durée au plafond de 24 h que l'api impose ([d91f78a](https://github.com/Cimavia/cimavia/commit/d91f78a4fe57b6ae3e9a693e62d68ab4fd8aed9c))
* **shared:** borner à l'entrée le texte et la durée d'une cellule, orpheline comprise ([8267e34](https://github.com/Cimavia/cimavia/commit/8267e349682e108d767cd123d934168716497367))
* **shared:** clé retirée, remplacée ou dosée non bornée, elle désigne un exercice stocké ([d043675](https://github.com/Cimavia/cimavia/commit/d043675b5cd366324f7043f4c693d6ac0d947598))
* **shared:** fiche athlète bornée à 10 000 caractères, compteur sur le champ web et mobile ([3431f55](https://github.com/Cimavia/cimavia/commit/3431f558e31fc7364acc063ee7b20136a994a1dc))
* **shared:** identifiants tirés par le client bornés à 64, la grille relue sans borne ([98755ca](https://github.com/Cimavia/cimavia/commit/98755ca31842728d3562ef20f528d682b72aaab3))
* **shared:** lien d'exercice en http(s) et sous 2 048 caractères, comme celui de consigne ([90537e6](https://github.com/Cimavia/cimavia/commit/90537e6e88e0d1b6963e30ba0d1698204f9129d6))
* **shared:** nom de fichier raccourci à 255 caractères en gardant l'extension, sans refus ([361741f](https://github.com/Cimavia/cimavia/commit/361741faf7166ceed303f058e2881d50ba8ab2fe))
* **shared:** un lien joint n'accepte plus que http et https, comme celui de la consigne ([45dd633](https://github.com/Cimavia/cimavia/commit/45dd633d3a14914b2ccaaae5cfa755bc5c7d6063))
* **shared:** un lien légal sans langue i18next retombe sur le français ([910b899](https://github.com/Cimavia/cimavia/commit/910b899c7d8ecea4acb89316df2db3c3c869a404))
* **shared:** un refus écrit par l'api efface l'issue inconnue de la suppression ([7ad79a1](https://github.com/Cimavia/cimavia/commit/7ad79a1578c1df3e204edcb761f57bc05c3a31ec))
* **shared:** une adresse mal formée dit identifiants incorrects, le 429 a son message ([fefc6db](https://github.com/Cimavia/cimavia/commit/fefc6db9210586a4324c40a2820805b486f8391f))
* **shared:** une réponse illisible de get-session suit le chemin d'une panne ([4bcf7ef](https://github.com/Cimavia/cimavia/commit/4bcf7efc3b21f13e4f94fc33039de8307c713c6a))
* **web:** /legal juge le chemin brut, celui qu'access voit, et non le chemin normalisé ([4cb1a74](https://github.com/Cimavia/cimavia/commit/4cb1a74bb0fc2f57004f3e09fc5abf8e74c0882c))
* **web:** boutons et pastilles bornés à leur conteneur, un nom d'un seul tenant s'y coupe ([4003bcb](https://github.com/Cimavia/cimavia/commit/4003bcb00faaf3444403e5823eeff952b2c6f423))
* **web:** conditions, mentions légales et suppression alignées sur le service réel ([28cd14f](https://github.com/Cimavia/cimavia/commit/28cd14fc0ecbbd9e0b2e0add0d092ee1e56a76aa))
* **web:** l'en-tête de bloc renvoie ses pastilles à la ligne au lieu de couper le libellé ([88dbbfa](https://github.com/Cimavia/cimavia/commit/88dbbfab0d3bdc8f245a37d9e7dd3066b6ee29af))
* **web:** l'entreprise garde son écran de compte quand la session tombe dessous ([7127930](https://github.com/Cimavia/cimavia/commit/71279300ffe605c4d51284140352900a5b3baafe))
* **web:** la consigne de séance du rail athlète passe à la ligne, la page ne défile plus ([0ac7fd0](https://github.com/Cimavia/cimavia/commit/0ac7fd090150fe17f8c1ce99eafa2bc4aa7a052f))
* **web:** la politique nomme tous les lecteurs d'un débrief ou d'un message ([2dc2b83](https://github.com/Cimavia/cimavia/commit/2dc2b834bf4a764617b1822a21df3b4ab5d12ee1))
* **web:** le lien ouvert sur un compte sans mot de passe mène à en choisir un ([684e49e](https://github.com/Cimavia/cimavia/commit/684e49e7e5b1763039436e65a561c533497c320d))
* **web:** le titre de l'aperçu d'exercice passe à la ligne, sa colonne ne s'élargit plus ([959ad02](https://github.com/Cimavia/cimavia/commit/959ad02c96d0e913adc0f7918c76a8b4a26449a0))
* **web:** politique de confidentialité alignée sur ce que l'application fait réellement ([ebc4dfd](https://github.com/Cimavia/cimavia/commit/ebc4dfd918f612b4e5424be8cc1fb5bc6ca4eb74))
* **web:** réponse perdue après le commit, confirmation sans reconnexion ni attente réseau ([58b243b](https://github.com/Cimavia/cimavia/commit/58b243bbe6b8836561b1f62960982381478da538))
* **web:** textes légaux alignés sur la suppression en ligne et ses durées de conservation ([9fb2833](https://github.com/Cimavia/cimavia/commit/9fb283378a0bb21230b8c6b3fa7fdb0f6a490171))
* **web:** titre et note de la séance planifiée passent à la ligne dans le cycle ([96b6f16](https://github.com/Cimavia/cimavia/commit/96b6f169006e6b5252067e9f937d693c4b9acd16))
* **web:** titre, note et consigne de bloc passent à la ligne, aperçu et séance athlète ([463b632](https://github.com/Cimavia/cimavia/commit/463b63251c8e7cacdc7948e42a18d14b3a3d729a))
* **web:** titres de séance et de cycle passent à la ligne sur le planning athlète ([4562051](https://github.com/Cimavia/cimavia/commit/45620512c44274dac092fd6e1e4ba0e7c2efec65))
* **web:** un lien trop long le dit, au lieu de demander un https:// qu'il porte déjà ([edc4409](https://github.com/Cimavia/cimavia/commit/edc4409373b15d850526e893e79a5e49aaf94ff0))
* **web:** un seul onglet par clic sur un pdf, l'onglet bloqué distingué de l'échec ([f179f52](https://github.com/Cimavia/cimavia/commit/f179f52ab7eb2f6aa4326dc2aa600b1a4e294d9f))
* **web:** un titre d'un seul tenant ne fait plus défiler la composition de séance ([b678d9d](https://github.com/Cimavia/cimavia/commit/b678d9d198a04dcc1b565396f9fb89b0c1960279))
* **web:** une url collée dans la consigne passe à la ligne au lieu de sortir de la carte ([746a315](https://github.com/Cimavia/cimavia/commit/746a315e9739d00909f5942ceb474146caa30d29))


### Performance

* **mobile:** connectivité lue au tap, plus d'abonnement réseau par bulle de fichier ([110a273](https://github.com/Cimavia/cimavia/commit/110a273708c45bd2a2b58b68d7fc306e0d053c55))
* **shared:** nom de fichier court rendu sans découpe, limites de la borne écrites ([020e24d](https://github.com/Cimavia/cimavia/commit/020e24d019f0c008e68d93515c874776aa42952a))


### Technique

* **api:** une seule lecture de web_url, vide compris, pour la page et les origines ([a33f14c](https://github.com/Cimavia/cimavia/commit/a33f14c91f88774e3761dc381629bfdce6df02b5))
* **api:** une seule règle décide si un objet stocké est encore cité, par lots bornés ([721b9d2](https://github.com/Cimavia/cimavia/commit/721b9d26234c36110f9268087d1ca835873cdb44))
* **mobile:** la garde de session rejoint la feature auth, shared n'en dépend plus ([690cc74](https://github.com/Cimavia/cimavia/commit/690cc74e92759410f2b9ce2cfafe778b66a7f6dc))
* **mobile:** promouvoir le geste d'ouverture d'un fichier local dans shared/lib ([42bc9cf](https://github.com/Cimavia/cimavia/commit/42bc9cf1715a08a7f4d4e3c99665c8e3dfd54454))
* **mobile:** une seule mécanique retire les clés du stockage local ([35a2cbe](https://github.com/Cimavia/cimavia/commit/35a2cbec24fe61c8b59caa4df706e095b834728c))
* **shared:** la règle de session perdue devient commune au web et au mobile ([83a99fa](https://github.com/Cimavia/cimavia/commit/83a99fa081600d713f61defc21721f7a7813329b))
* **shared:** un descripteur d'envoi de message pour le web et le mobile ([0a79e68](https://github.com/Cimavia/cimavia/commit/0a79e6855117f647edd9549f0eb038256bfb6271))
* **shared:** une réponse perdue se relit pareil sur le web et le mobile ([9c4916b](https://github.com/Cimavia/cimavia/commit/9c4916b4c74b7955474fc187c983dca06d192056))
* **web:** attente plein écran partagée et confirmation annoncée par un output ([5dc7c35](https://github.com/Cimavia/cimavia/commit/5dc7c3556006e3c0a7a1395a8ffaed36750b33bf))

## [1.17.0](https://github.com/Cimavia/cimavia/compare/v1.16.1...v1.17.0) (2026-11-03)


### Fonctionnalités

* **api:** le centre filtre par catégorie avant la borne, tout marquer lu suit le filtre ([393c587](https://github.com/Cimavia/cimavia/commit/393c587ef68830612e4ac3e3f9e77b0c5602fb11))
* **mobile:** chercher dans la liste de messagerie, terme propre à l'espace, champ fixe ([5fc594b](https://github.com/Cimavia/cimavia/commit/5fc594b50813f00a714845ca944d098ae907c1fb))
* **mobile:** le centre filtre par catégorie en ruban, remis à toutes à chaque retour ([053b1f7](https://github.com/Cimavia/cimavia/commit/053b1f7ee311e8b5dc7d62d7e42af89de5c64de2))
* **shared:** filtrer les conversations par le nom d'un participant, sans casse ni accent ([42806d9](https://github.com/Cimavia/cimavia/commit/42806d95ab65fd750492d89f06bc39738584001b))
* **shared:** le client des notifications passe la catégorie, un cache par filtre ([dfc611f](https://github.com/Cimavia/cimavia/commit/dfc611f3a4889238c3f88ed7b1af7460b0e6e97e))
* **shared:** le lien débriefs ouvre le non-lu qui attend depuis le plus longtemps ([1367816](https://github.com/Cimavia/cimavia/commit/13678162142758e76dd2b76794dd3fadef48b856))
* **shared:** les notifications se rangent en six catégories, offertes selon le compte ([12dd112](https://github.com/Cimavia/cimavia/commit/12dd1123ccee39499a3a64a8bd7d0abdeb97586e))
* **web:** chercher dans la liste de messagerie, terme dans l'url, fil ouvert gardé ([f9a9e91](https://github.com/Cimavia/cimavia/commit/f9a9e9126fc405ae301593f86356295be35bd56c))
* **web:** cmvpanel gagne une largeur réglable et un corps sans marge, ses usages intacts ([ee6be87](https://github.com/Cimavia/cimavia/commit/ee6be87a47b4391364207b19de14cc9e6fc697e4))
* **web:** cycle et dosage reviennent par le bandeau, fermer doublait le retour ([c0f1b17](https://github.com/Cimavia/cimavia/commit/c0f1b177f31d14130d35b61bb40f8ba0104c4c09))
* **web:** la cloche filtre par catégorie et revient à toutes à chaque ouverture ([125fc3b](https://github.com/Cimavia/cimavia/commit/125fc3b977e9e8517784804d77020498919ea0e3))
* **web:** la cloche s'agrandit par son coin ou s'ouvre en panneau latéral, contenu commun ([3de9826](https://github.com/Cimavia/cimavia/commit/3de982623c728b55376969c2585888d68f790685))
* **web:** le mode et la taille du panneau de la cloche se retiennent dans ce navigateur ([7167828](https://github.com/Cimavia/cimavia/commit/7167828fba9e0cce14d512435c4fb150035d1b94))
* **web:** le retour d'écran passe dans le bandeau, visible au défilement ([40796bf](https://github.com/Cimavia/cimavia/commit/40796bf0515a35aac70e088e6b58ab05133d069a))
* **web:** séance et débrief reviennent par le bandeau, même en chargement ([3963d21](https://github.com/Cimavia/cimavia/commit/3963d21e1b1deef8355d60cd802dfb823d19eb00))
* **web:** une poignée de taille au clavier et au pointeur, bornée à la fenêtre ([be93865](https://github.com/Cimavia/cimavia/commit/be93865b1aa66b3309afaeedad813c31c708460f))


### Corrections

* **deploy:** la sauvegarde du nas prend le mc du compose déployé, jamais un tag figé ([76af19b](https://github.com/Cimavia/cimavia/commit/76af19bf76a46ef8e5b4fd357c383547dff59853))
* **deploy:** la sauvegarde du nas prend le mc du conteneur silo-setup, plus un tag figé ([e691190](https://github.com/Cimavia/cimavia/commit/e691190f209ebe5756bcf3d59c78a5fece747fc9))
* **deploy:** silo et mc en 2026-10-26 contre sn-2026-017, refus de policy plus avalé ([0aac5b3](https://github.com/Cimavia/cimavia/commit/0aac5b378f5b6e24e496b489a1dd3dec5e334443))
* **mobile:** le chip de filtre se lit comme un bouton radio, à choix unique ([724aba3](https://github.com/Cimavia/cimavia/commit/724aba3b61238d44c9f33184e1c88560a9ebc153))
* **mobile:** le focus périme chaque filtre, sans relire la liste au retour de l'app ([2d12eb7](https://github.com/Cimavia/cimavia/commit/2d12eb79f748c2bb57aa6ff97a563847e48ca2ab))
* **web:** cmvpanel suit le glisser seul, oublie un brouillon interrompu et garde le fond ([775ba1a](https://github.com/Cimavia/cimavia/commit/775ba1a41b83c0dd6881305bd608b680ae95fdaf))
* **web:** cycle et dosage gardent leur retour pendant le chargement, plus de page nue ([bf3151a](https://github.com/Cimavia/cimavia/commit/bf3151acdc1041eca38145a583dcf29f2d1d9d7f))
* **web:** la poignée ne retient qu'un geste qui a bougé, et finit le glisser hors capture ([81d11d5](https://github.com/Cimavia/cimavia/commit/81d11d5e490d007547e0c85d5c23da4053183af2))
* **web:** le panneau compact sort du bandeau par un portail, focus pris puis rendu ([7ac1b2c](https://github.com/Cimavia/cimavia/commit/7ac1b2c36bdfd3971048980efc722895e37060c4))
* **web:** un nom sans espace passe à la ligne dans le bandeau, sans couvrir les actions ([bf1cb91](https://github.com/Cimavia/cimavia/commit/bf1cb91419449083ac5dcae115a9e661d7dddb8d))


### Technique

* **api:** la liste et le marquage valident le filtre par le même dto ([c370252](https://github.com/Cimavia/cimavia/commit/c370252833c839f9b7f46e53493f20824a306862))
* **deploy:** silo et mc en 2026-10-26, qui corrige l'élargissement de droits sn-2026-017 ([50ef47c](https://github.com/Cimavia/cimavia/commit/50ef47cd3d8d3ce3e052b7c2d6030040aa0fff9f))
* **mobile:** le chip du filtre des factures devient cmvtogglechip, testable ([5084a52](https://github.com/Cimavia/cimavia/commit/5084a521ef8ac6a447d3d82633c29b2724a4ad5e))
* **shared:** les pastilles du filtre se décident dans shared, pour les deux apps ([4b11318](https://github.com/Cimavia/cimavia/commit/4b113181bba5ce3b8d99b2bd4419ab9f44c2e933))
* **sonar:** le séparateur focusable de la poignée est un widget, s6847 écarté là seul ([2f283f7](https://github.com/Cimavia/cimavia/commit/2f283f7bbd22a60d58317b4b7c45963b04ed44c7))
* **web:** un seul accès tolérant au stockage local, pour le suivi et la cloche ([dd756d0](https://github.com/Cimavia/cimavia/commit/dd756d0635f18c28d7be9874e673403ab60aa2a8))

## [1.16.1](https://github.com/Cimavia/cimavia/compare/v1.16.0...v1.16.1) (2026-11-02)


### Corrections

* **mobile:** css-interop en 0.2.7 comme nativewind, une copie, les classes reviennent ([d4b33f4](https://github.com/Cimavia/cimavia/commit/d4b33f495ef7c758db8395192251b51ea77669c3))


### Technique

* **dependabot:** nativewind ignoré, il avance avec le react-native-css-interop qu'il fige ([e5a3a8b](https://github.com/Cimavia/cimavia/commit/e5a3a8b0e40168203a97e65a9bff496990e87cd4))

## [1.16.0](https://github.com/Cimavia/cimavia/compare/v1.15.1...v1.16.0) (2026-11-02)


### Fonctionnalités

* **api:** cacher le bloc retiré à l'athlète, à la grille et au débrief ([3f18aa9](https://github.com/Cimavia/cimavia/commit/3f18aa9c527d95a82b057876d20511dd3305a6ba))
* **api:** composer une séance planifiée sur les semaines choisies, sous version ([f638a7c](https://github.com/Cimavia/cimavia/commit/f638a7c12e11e051e842d088210614c8547ca1a5))
* **api:** composer une séance-type par blocs, chaque cellule contrôlée par sa colonne ([666f4fb](https://github.com/Cimavia/cimavia/commit/666f4fbb23d08559414b68c4b4e840fb10e3358c))
* **api:** copier les métriques suggérées en variante et en copie figée, maison adoptées ([49a9a00](https://github.com/Cimavia/cimavia/commit/49a9a00b2cbcbcdabcf4e6fc6801620d38855448))
* **api:** créer les tables des structures et des blocs de séance, scopées par la tenancy ([0009177](https://github.com/Cimavia/cimavia/commit/0009177badc02b7a8358ba7fe88ae717769590e0))
* **api:** désigner par un pointeur l'exercice dont la grille est refusée ([a068ecc](https://github.com/Cimavia/cimavia/commit/a068eccd0a1af9b2a4fed72eb4d94cbd5dc25527))
* **api:** doser les semaines d'une séance en un envoi, sans changer leur composition ([70ab226](https://github.com/Cimavia/cimavia/commit/70ab226b7d0fa300e8443a933b2229d1906139ff))
* **api:** écrire le retrait d'un bloc avec ses réglages reçus, et refuser de le doser ([19352ec](https://github.com/Cimavia/cimavia/commit/19352ec5bceaa8334ee2f7598d6d86bd305d6d4a))
* **api:** écrire les métriques suggérées, contre le catalogue du propriétaire ([7feb319](https://github.com/Cimavia/cimavia/commit/7feb319a0aa47738eec9ba6d3e701922c20ebbb9))
* **api:** emporter les blocs à la diffusion, à la copie de semaine et à la copie figée ([445a322](https://github.com/Cimavia/cimavia/commit/445a322c6da713a4618cdab31bb5c2176adff174))
* **api:** le débrief rend le suivi bloc par bloc, sans recompter les exercices d'un bloc ([9603939](https://github.com/Cimavia/cimavia/commit/9603939ef064ccb24f3aadf273b498fd8b8a6379))
* **api:** ouvrir la bibliothèque des structures, avec le compteur de séances de chacune ([2499b11](https://github.com/Cimavia/cimavia/commit/2499b1147cc70df87224d779031e6cdcdaa7e5ca))
* **api:** refuser à un coach un second nom de structure, à la casse près ([01a863c](https://github.com/Cimavia/cimavia/commit/01a863cb3e724a564ce2ef03b41626a89f9e9dc1))
* **api:** remonter le suivi par bloc avec le débrief, refusé hors des cases du bloc ([fcc6e82](https://github.com/Cimavia/cimavia/commit/fcc6e828f988351e8a28e240ca99f758d8f4d2f9))
* **api:** reprendre l'ancien modèle dans les blocs, par une migration rejouable ([48a9ba6](https://github.com/Cimavia/cimavia/commit/48a9ba624a31b1ad13faee59f3ef003200b23d75))
* **mobile:** la tuile du dashboard qui ouvre un écran porte un chevron et un rôle bouton ([b6e6bc7](https://github.com/Cimavia/cimavia/commit/b6e6bc7c4d6eb8494f150845d7f79f5dec7db080))
* **mobile:** le débrief rappelle et envoie le suivi par bloc, le coach le lit ([326eb99](https://github.com/Cimavia/cimavia/commit/326eb99551b98415a088aa2cfbfd7a44853e4ffd))
* **mobile:** lire sa séance par blocs, cocher le suivi d'un bloc et lancer son chrono ([911fa10](https://github.com/Cimavia/cimavia/commit/911fa10497d8aadb4758b5c54da1861f448c385b))
* **shared:** calculer la progression d'une ligne de dosage semaine après semaine ([25fdee7](https://github.com/Cimavia/cimavia/commit/25fdee78c4c831066ab46906647308a0b2b604bd))
* **shared:** compter composition et valeurs du planifié chacune de son côté ([6eb9b52](https://github.com/Cimavia/cimavia/commit/6eb9b52b251b29fcbde0e373fc4c19ac43e9f45a))
* **shared:** dater une semaine de dosage sans séance à son lundi ([b602420](https://github.com/Cimavia/cimavia/commit/b602420d9fb724254e4a1b199ad04b3f27661bef))
* **shared:** décrire les structures, les blocs et leur suivi qui transitent par l'api ([60549c9](https://github.com/Cimavia/cimavia/commit/60549c90e8662ab994034ca3ed62540eb54fd410))
* **shared:** dire un jour en toutes lettres pour les en-têtes qui ont la place ([3e2f4d8](https://github.com/Cimavia/cimavia/commit/3e2f4d85b938f468645ce3dbf2e4891b09e9174e))
* **shared:** doser chaque semaine contre la séance-type reçue, en fonctions pures ([0699d95](https://github.com/Cimavia/cimavia/commit/0699d957809e6e08d8931b727246d6ab54d5ff64))
* **shared:** écrire une fois les réglages, le déroulé et le nom unique d'une structure ([a3f23ea](https://github.com/Cimavia/cimavia/commit/a3f23ea5bce851c46374a047148746a8617ce937))
* **shared:** exporter la structure et le bloc de séance depuis le paquet ([203288b](https://github.com/Cimavia/cimavia/commit/203288b86bf0f4d03db625e2c2d90598704521e4))
* **shared:** exposer les métriques suggérées d'un exercice et les métriques maison citées ([77878fc](https://github.com/Cimavia/cimavia/commit/77878fc5e90fc05922fcff34ff51d79d615a6379))
* **shared:** fermer au dosage les cases d'un bloc retiré, qu'un bloc planifié vide valide ([c8e1b7a](https://github.com/Cimavia/cimavia/commit/c8e1b7a4b68cb4541a41ef69c348bbf5fd7297e0))
* **shared:** juger un changement de composition semaine par semaine, en fonctions pures ([33cc374](https://github.com/Cimavia/cimavia/commit/33cc374d1d25845d7f346c2d7427819e54560df1))
* **shared:** lire un bloc : lettre, codes, grille et chrono déduits des réglages ([1a1f39e](https://github.com/Cimavia/cimavia/commit/1a1f39ee2053af2e016ec29f83ddb7eb83baf7d0))
* **shared:** lire, dérouler et suivre une séance par blocs, même règle sur web et mobile ([0fbe1cf](https://github.com/Cimavia/cimavia/commit/0fbe1cfa17bf4887ab5c652a74d3dabb47fcdd4e))
* **shared:** numéroter les blocs, borner la composition, remplacer par les métriques ([b2bd644](https://github.com/Cimavia/cimavia/commit/b2bd6440d7c885badb4e8a5dc31fd83fcb8550f3))
* **shared:** poser la structure, ses réglages et leurs phrases en clés i18n ([77a3e93](https://github.com/Cimavia/cimavia/commit/77a3e9322551e87ab5107cf91b9dfe2af2a27361))
* **shared:** poser le bloc de séance, sa grille et l'origine de ses exercices ([058f0c7](https://github.com/Cimavia/cimavia/commit/058f0c7f3c5c901286132de6f9ed7f88e5ef29b1))
* **shared:** poser les gestes de composition d'une séance par blocs, purs et testés ([5358982](https://github.com/Cimavia/cimavia/commit/5358982ec6e2c23e3d3d88435e69f23ec8b3b030))
* **shared:** retirer un bloc pour les semaines choisies, vide à son rang, sauf le dernier ([3362fae](https://github.com/Cimavia/cimavia/commit/3362fae54d94597d668832a761e6bd9860e24bd8))
* **shared:** séances-types du cycle, tours refusés et référence de bloc pour dosage ([dd7ca61](https://github.com/Cimavia/cimavia/commit/dd7ca61ad5d8b843c77006e3179f08f428d7baf0))
* **shared:** suivre un bloc par cases cochées, sans confondre non suivi et zéro ([b23a8ec](https://github.com/Cimavia/cimavia/commit/b23a8ec78e5e257ad0dc3415bc3f8089d6165b4d))
* **shared:** verrouiller le niveau planifié et réserver les clés de la séance-type ([30dcd76](https://github.com/Cimavia/cimavia/commit/30dcd76c685d6449101ac196149f42bb998d59d3))
* **template:** add document templates and project generation ([cb994c3](https://github.com/Cimavia/cimavia/commit/cb994c30686ee53381e4950e7aa414e27fec2ddb))
* **template:** add document templates and project generation ([4c8ee72](https://github.com/Cimavia/cimavia/commit/4c8ee7225eb89ae426327f063beca41bca43325c))
* **web:** ajouter cmvmenu, le menu d'actions d'une carte, aligné à droite de son bouton ([01cf0e5](https://github.com/Cimavia/cimavia/commit/01cf0e518f7d8410822b1b4b8c8e8f9aed9b34ec))
* **web:** blocs numérotés et repliables, refus désigné, création depuis un bloc vide ([892d6b8](https://github.com/Cimavia/cimavia/commit/892d6b89e9fe27a12230fecca2a56c31aaa4c9e0))
* **web:** choisir l'unité d'une métrique suggérée et signaler une maison supprimée depuis ([91855ff](https://github.com/Cimavia/cimavia/commit/91855ffdaa6861674078843871ed409a11d1ec38))
* **web:** choisir les métriques suggérées de l'exercice à la place de sa structure ([649a334](https://github.com/Cimavia/cimavia/commit/649a334ac74c9fedae1c42afbfa424354c017d54))
* **web:** composer la séance d'un athlète par blocs, pour les semaines cochées ([0cce244](https://github.com/Cimavia/cimavia/commit/0cce244a68a4d278e353b58b3f8285748556e90e))
* **web:** composer un bloc de séance, sa grille par tours, ses réglages et sa structure ([96d9eb1](https://github.com/Cimavia/cimavia/commit/96d9eb157f7ba76013880dcb4a8650eb419265db))
* **web:** construire la séance-type par blocs, retirer l'ancien constructeur ([5fba84a](https://github.com/Cimavia/cimavia/commit/5fba84a30ae46a4034ce039766e240a35728c0bf))
* **web:** créer, copier ou modifier une structure, et garder l'onglet dans l'url ([ada12f0](https://github.com/Cimavia/cimavia/commit/ada12f02c76fd8133c5a223ca5d36b7007d0abfd))
* **web:** dosage ouvert du cycle, une séance-type à la fois, retour et tours vérifiés ([9e15b49](https://github.com/Cimavia/cimavia/commit/9e15b4977f3ba085383354f30771c810fe11634a))
* **web:** faire progresser ou réinitialiser une ligne de dosage depuis son menu ([8c1bd8d](https://github.com/Cimavia/cimavia/commit/8c1bd8db47603085cbec3c9b2205b4ef27bea423))
* **web:** la confirmation armée se place où l'appelant veut, pour les cartes étroites ([b874f41](https://github.com/Cimavia/cimavia/commit/b874f4103819a4e16684464606d94237a3c6ce16))
* **web:** la grille et la bibliothèque comptent les blocs puis les exercices ([cc17af0](https://github.com/Cimavia/cimavia/commit/cc17af0557d88a07f6fdf28ccaf660c4443c9222))
* **web:** le débrief rappelle et envoie le suivi par bloc, le coach le lit ([7c03ea1](https://github.com/Cimavia/cimavia/commit/7c03ea18207daeedb4e0854d274c3529465e3cb4))
* **web:** lire sa séance par blocs et cocher le suivi d'un bloc dans le rail ([ed7551e](https://github.com/Cimavia/cimavia/commit/ed7551e2d13451c58762be0a27b9874aa5a724a5))
* **web:** lister les structures prêtes et celles du coach, avec recherche et tags ([3268083](https://github.com/Cimavia/cimavia/commit/32680839fc4e85ca12b970bff04d2ca570caba95))
* **web:** montrer les métriques suggérées en puces dans l'aperçu de l'exercice ([7ca081e](https://github.com/Cimavia/cimavia/commit/7ca081e3fa7694628aa3bb2cdf8ff1c3ee4724b3))
* **web:** page dosage semaine par semaine, ouverte du panneau d'une séance par blocs ([05392c7](https://github.com/Cimavia/cimavia/commit/05392c7a09f22dacff3bf58d63d76b54e84df47f))
* **web:** partager des champs de durée et de nombre bornés, refusés à la saisie ([1011acb](https://github.com/Cimavia/cimavia/commit/1011acbb618c9bb3666bbd30c1187f7210cb4d53))
* **web:** retirer un bloc depuis le panneau, le montrer barré, et le fermer dans dosage ([fae072e](https://github.com/Cimavia/cimavia/commit/fae072e0274468eef4952c899c815013b4c77a49))
* **web:** une carte cliquable porte un chevron pour se distinguer d'une carte statique ([229273b](https://github.com/Cimavia/cimavia/commit/229273bfc430fbfb855cd13007090d0282233e9e))
* **web:** une poubelle sur chaque carte de la grille, dont tout refus relit le cycle ([d973a54](https://github.com/Cimavia/cimavia/commit/d973a54a9106da68af73d4838f899eea810d12b7))
* **web:** une tuile d'ajout pointillée, commune aux ajouts de la composition ([bdf400d](https://github.com/Cimavia/cimavia/commit/bdf400dc92ddadcefa525754a60f648864019f47))


### Corrections

* **api:** contrôler les métriques suggérées contre celles d'avant, et non les blocs ([eb6321e](https://github.com/Cimavia/cimavia/commit/eb6321ea42fee6e6c3c70030c041d4062e2cf3c3))
* **api:** juger une structure avant son nom, pour répondre 404 ou version dépassée d'abord ([bcbb093](https://github.com/Cimavia/cimavia/commit/bcbb093cec8b10069e756f06cd74963186d6dba7))
* **api:** ni semaine débriefée, ni nouvel exercice que seule la séance-type ouvre ([12535ac](https://github.com/Cimavia/cimavia/commit/12535ac17fc20322b94e0f2097e7d712ad1e84fb))
* **api:** refuser le suivi par exercice d'un exercice de bloc, qui ne se relirait jamais ([2812bc1](https://github.com/Cimavia/cimavia/commit/2812bc1a5ad2a161c245fe0d23e2f52506a2e8b6))
* **api:** tenir les blocs à l'affectation, au panneau par exercices et sans leur structure ([70f270a](https://github.com/Cimavia/cimavia/commit/70f270a07a6692b26d19f94cf959ea5ed1900df7))
* **api:** une colonne orpheline accepte une série recopiée ou retirée, pas de valeur neuve ([bc4f6c8](https://github.com/Cimavia/cimavia/commit/bc4f6c88ee241898e56e35e2cbaa8650c83a212f))
* **deps:** postcss-selector-parser passe en 6.1.5, corrigé dans la majeure de tailwind 3 ([72773fc](https://github.com/Cimavia/cimavia/commit/72773fcc02f355aa3a263fc7111a6395c78c1edc))
* **mobile:** attendre le cookie de session, que better auth 1.7 lit en asynchrone ([78a1377](https://github.com/Cimavia/cimavia/commit/78a13774de184fca5a22bd3f6aca0b23d1f825ad))
* **mobile:** centrer le numéro d'un bloc et sa structure sur la même ligne ([4aba873](https://github.com/Cimavia/cimavia/commit/4aba873cca63341d5dbf4c724a060ae3445dc48d))
* **mobile:** libérer l'enregistreur après un démarrage raté pour que le tap suivant reparte ([9cf0b63](https://github.com/Cimavia/cimavia/commit/9cf0b63d9d042ca50693e82477fc4c99cc7f09b1))
* **mobile:** libérer l'enregistreur après un démarrage raté pour que le tap suivant reparte ([df1de4b](https://github.com/Cimavia/cimavia/commit/df1de4b05c8d980f8ce3111e8d8214be0b73bf7b))
* **mobile:** ouvrir un bloc par un vrai bouton et carrer la marque de son numéro ([fe008c7](https://github.com/Cimavia/cimavia/commit/fe008c792d57e5edc5c9db340dfc3ec3cab168fd))
* **mobile:** purger au démarrage le suivi local de l'ancien modèle ([01072f2](https://github.com/Cimavia/cimavia/commit/01072f2a2136a8c69bc1e2d6b5e28b8e7721dd52))
* **mobile:** remonter à sentry l'erreur de lecture d'une note vocale, sans l'url signée ([7dfb772](https://github.com/Cimavia/cimavia/commit/7dfb7722498887bd6d3d152676f129218e2e8899))
* **mobile:** remonter à sentry l'erreur de lecture d'une note vocale,… ([5959710](https://github.com/Cimavia/cimavia/commit/59597106e1c5a4144c75987f2ae620573df405c3))
* **mobile:** taire dans le tableau l'unité qui redit l'en-tête de sa colonne ([eb05335](https://github.com/Cimavia/cimavia/commit/eb0533542ceac95d216c181b35c2ff57db8f0c57))
* **plan:** le chrono d'un bloc à son rythme joue le repos et l'effort posés dans la grille ([63a0b1b](https://github.com/Cimavia/cimavia/commit/63a0b1bc7162d651cb62eb129e8040116d6ce536))
* **plan:** le suivi par bloc ne se dit modifié que sur ce qui partirait avec le débrief ([4b53577](https://github.com/Cimavia/cimavia/commit/4b5357704ccefb28c15b0db7beacb4159a60df65))
* **plan:** nommer chaque bloc par son titre et partager le libellé de ses exercices ([a66828e](https://github.com/Cimavia/cimavia/commit/a66828eea9582b6e1734e9df5b6ddeeb6316f506))
* **shared:** accepter au dosage le bloc retiré qu'une copie renvoie vide ([e3b157e](https://github.com/Cimavia/cimavia/commit/e3b157e26c1a28fc1350373ff5c9530d8b98dd6d))
* **shared:** accorder les répétitions par côté et écrire chaque cellule avec son unité ([1ab4f75](https://github.com/Cimavia/cimavia/commit/1ab4f75bcd3a0e6ce0659735080741ad4fd10283))
* **shared:** borner et comparer chaque grille sur les tours ou passages de son exercice ([8655fbc](https://github.com/Cimavia/cimavia/commit/8655fbc76844ee2913be2d694f0c98c87627188d))
* **shared:** comparer chaque tour d'une grille planifiée, sans recompter un tour retiré ([60dac24](https://github.com/Cimavia/cimavia/commit/60dac24a10a8d68346e230378514a82889553ccb))
* **shared:** désigner l'exercice seul d'un bloc à chaque bip et à chaque intervalle ([ac90e0d](https://github.com/Cimavia/cimavia/commit/ac90e0d63c390c288205a844732e838bf5cb4391))
* **shared:** désigner une case cochée par son exercice pour qu'elle ne glisse pas ([4fdb170](https://github.com/Cimavia/cimavia/commit/4fdb170264bb02d8da84816edd15c98ef3ae2610))
* **shared:** donner son rang à chaque segment de la frise, que l'aperçu prend pour clé ([b6fa950](https://github.com/Cimavia/cimavia/commit/b6fa950f9e5ee263398880a6b70042fbe5ef8fd5))
* **shared:** laisser un doublon hérité garder son nom, et graduer la frise qu'on dessine ([8b6291f](https://github.com/Cimavia/cimavia/commit/8b6291fe1a7df428b6d4dd79149ad4a34f180ae3))
* **shared:** ne rien réinitialiser vers une valeur que la séance-type ne portait pas ([334d103](https://github.com/Cimavia/cimavia/commit/334d10315bd5a8930ff965910faf5d0e8667df41))
* **shared:** refuser une valeur sans colonne à sa cellule pour que l'éditeur la montre ([76a9542](https://github.com/Cimavia/cimavia/commit/76a9542bbb4132b230518741eedec3b83cda05e5))
* **shared:** relire un suivi de bloc en ignorant un champ ajouté après coup ([d819a1b](https://github.com/Cimavia/cimavia/commit/d819a1b286c7f0c8c93cd9e39847119875d20627))
* **shared:** remettre les exports de playback-error dans l'ordre que biome exige ([fcfd3a0](https://github.com/Cimavia/cimavia/commit/fcfd3a052f0c39185aa968f182c57257250265ee))
* **shared:** rendre un bloc retiré sans l'exercice sorti de la bibliothèque ([c2cc4e7](https://github.com/Cimavia/cimavia/commit/c2cc4e74b0e3682d616d9f2322e25b12a22cd3b5))
* **shared:** une semaine débriefée refuse tout changement de composition ([#313](https://github.com/Cimavia/cimavia/issues/313)) ([591c730](https://github.com/Cimavia/cimavia/commit/591c7302f013bae8a2fa789066d4146cc12b065d))
* **web:** ajouts en boutons ordinaires, chevrons de repli à droite de l'en-tête ([10aa780](https://github.com/Cimavia/cimavia/commit/10aa780b34d8ef0935dea895927b6a7849460c89))
* **web:** amener mon suivi à l'écran quand le rail passe sous les blocs ([37244a8](https://github.com/Cimavia/cimavia/commit/37244a89c0622ac1fac91e2f460c7a70a8f1fada))
* **web:** assembler les listes d'une phrase comme le mobile, sans intl.listformat ([16dc393](https://github.com/Cimavia/cimavia/commit/16dc39315689016fab4b148be5e5e1b824b32117))
* **web:** boutons d'ajout et de retour pleins, changement en orange, métriques préfixées ([64a9a25](https://github.com/Cimavia/cimavia/commit/64a9a2528f6e2dfa56c8741f479459e16712f04a))
* **web:** confirmer revenir quand il retire le bloc, et barrer le numéro d'un bloc retiré ([bc38659](https://github.com/Cimavia/cimavia/commit/bc386596e68e570650cf6c0854120bca1f6fd887))
* **web:** dire où composer une séance planifiée tirée d'une séance-type vide ([5c161b0](https://github.com/Cimavia/cimavia/commit/5c161b0c3fc0e3bfb67c60b5a267b363107fe98a))
* **web:** dosage resserré, phrase par semaine, séries nommées, saisie bordée et refermable ([79e6cc9](https://github.com/Cimavia/cimavia/commit/79e6cc99565b063ad60b606cded546d1aaf8d40c))
* **web:** fenêtre figée, version gardée si un autre coach a écrit, étiquette en bouton ([19dfba4](https://github.com/Cimavia/cimavia/commit/19dfba4598b7b4eead310ade4ec1e1131b3c0296))
* **web:** la liste des exercices à ajouter prend toute la hauteur du panneau ([0f85d4f](https://github.com/Cimavia/cimavia/commit/0f85d4f146d8f4ec92f3c1bd351fd7b8109c7c3d))
* **web:** la recherche garde chaque frappe, un filtre cliqué ensuite ne la rembobine plus ([13d5063](https://github.com/Cimavia/cimavia/commit/13d5063431a882c5ad8ff28b509d4d0f6b156a17))
* **web:** même en-tête pour toute semaine de dosage, débriefée en badge accent à droite ([18211a9](https://github.com/Cimavia/cimavia/commit/18211a9c90ad95f5b78c599873dba92706772432))
* **web:** menu au clavier depuis son fond, aligné sans la barre de défilement ([b95ca2f](https://github.com/Cimavia/cimavia/commit/b95ca2fe608919ebfceb2c7d8aa47cbade85a709))
* **web:** montrer une réponse grisée en pointillés, sa raison lisible, comme la maquette ([3b95e21](https://github.com/Cimavia/cimavia/commit/3b95e21caac4204cd2a14c740bc6c2cabf472850))
* **web:** nommer « kg de lest » l'unité de lest, que « +kg » ne disait pas ([108053e](https://github.com/Cimavia/cimavia/commit/108053e3e6e32efaed7fa538b34e0ea77a105548))
* **web:** progression de dosage alignée sur les valeurs, réglages sur une seule ligne ([ee7bd71](https://github.com/Cimavia/cimavia/commit/ee7bd7182b2ab82d052099a741ebc4e13ff21ac3))
* **web:** progression de dosage teintée sous les semaines, première colonne élargie ([e35f204](https://github.com/Cimavia/cimavia/commit/e35f204293795094806e0bb7cd27505ba4489fba))
* **web:** purger au montage le suivi local de l'ancien modèle ([c69041c](https://github.com/Cimavia/cimavia/commit/c69041cf34cffc763d14be1ec2e478b8c90c045a))
* **web:** rapprocher le texte d'une réponse de son libellé, et figer ses props ([5b09ad0](https://github.com/Cimavia/cimavia/commit/5b09ad02f1f725f4b419e9c483ced07c7f28c3bf))
* **web:** reformuler les aides des structures, et garder un seul bouton pour en créer ([3ef469e](https://github.com/Cimavia/cimavia/commit/3ef469e4a55b9c891822292de4eb66d4505cf54e))
* **web:** relire la liste avant de dire un nom refusé, qui reste seule juge du nom pris ([dbb0e5b](https://github.com/Cimavia/cimavia/commit/dbb0e5bec218274025efd263b544c72d72977677))
* **web:** rendre le focus au menu de ligne en refermant la progression de dosage ([ea4aa57](https://github.com/Cimavia/cimavia/commit/ea4aa57ebb5ec64c4e0782f156f32023b409377e))
* **web:** repérer les graduations de la frise par leur place, pas par leur valeur ([70bca6d](https://github.com/Cimavia/cimavia/commit/70bca6dc16dbdec33ba189787c038e2d927d6747))
* **web:** retirer une seule des deux colonnes d'un bloc qui citent la même métrique ([5b814f4](https://github.com/Cimavia/cimavia/commit/5b814f493018c4d8dd272fe5645d24fd37b9bade))
* **web:** teinter la progression de dosage, aligner semaine et date en tête de colonne ([721db79](https://github.com/Cimavia/cimavia/commit/721db796e75470a1830dc20e1d40a3b47a8d7e3b))
* **web:** typer en lecture seule les props de l'en-tête de colonne du dosage ([e70f2d7](https://github.com/Cimavia/cimavia/commit/e70f2d7bfeb5c2c1bdd57607535c021b2bd3adbb))
* **web:** un double clic referme la ligne, réinitialiser vide la saisie pas encore rendue ([bb1884c](https://github.com/Cimavia/cimavia/commit/bb1884c9af472640c268ff4383285cf1e4388623))


### Performance

* **api:** compter les séances d'une seule structure par la base, sans relire les autres ([b08696d](https://github.com/Cimavia/cimavia/commit/b08696de004567baf9924f81d70619d6a5fded54))
* **api:** ne lire que les colonnes éditées au put d'une séance planifiée ([7d25c2b](https://github.com/Cimavia/cimavia/commit/7d25c2b1feed3636f794b039b46af25b816268df))
* **api:** passer une seule fois la garde de séance quand l'athlète envoie son débrief ([63c42f9](https://github.com/Cimavia/cimavia/commit/63c42f9b888646584369eb3bac6e00d6f28e9987))
* **mobile:** ne re-rendre la séance que quand le bloc en cours change, le dernier compris ([cb761f8](https://github.com/Cimavia/cimavia/commit/cb761f88ee06ca4fa1f038d2923aec1a7ebf5018))


### Technique

* **api:** ne plus masquer la fonction written dans l'écriture d'une composition ([a1c9590](https://github.com/Cimavia/cimavia/commit/a1c9590e8bf157c75d40c51f900711079ea9f40d))
* **api:** retirer les colonnes de l'ancien modèle et le rechargement d'un exercice ([d83ce44](https://github.com/Cimavia/cimavia/commit/d83ce44d52b4b195145f3bd7dd672e7277c6a2e7))
* **api:** un seul endroit pour le contenu d'un bloc, et le bloc reçu lu une fois ([4cd0959](https://github.com/Cimavia/cimavia/commit/4cd095974fb035ed29b2aa6582eb597ff5d925ec))
* bump the actions group across 2 directories with 2 updates ([319bd73](https://github.com/Cimavia/cimavia/commit/319bd730b864fcb2ba536c414f42f341413dada4))
* bump the actions group across 2 directories with 2 updates ([965999f](https://github.com/Cimavia/cimavia/commit/965999fccad98265753c2ed42e23b1211ce7566a))
* bump the actions group across 2 directories with 3 updates ([be1d262](https://github.com/Cimavia/cimavia/commit/be1d2625c17024e952fcdede3f0e509f43ab9826))
* bump the actions group across 2 directories with 3 updates ([cbf1223](https://github.com/Cimavia/cimavia/commit/cbf1223ff0e65b8af13b76e45061a2224e439702))
* **dependabot:** vitest et stryker groupés majeures comprises, babel suit la chaîne expo ([568040a](https://github.com/Cimavia/cimavia/commit/568040a2aa194099025ce9de5c4cf8673882689b))
* **deps:** bump nginxinc/nginx-unprivileged from `4714e0b` to `f5116ed` in /apps/web ([58fe09d](https://github.com/Cimavia/cimavia/commit/58fe09d6f859e5acdc92c8fbdd324f702fa4db45))
* **deps:** bump nginxinc/nginx-unprivileged in /apps/web ([9283df3](https://github.com/Cimavia/cimavia/commit/9283df33d6d8fbefb800409402754dabb5df4121))
* **deps:** bump the docker-compose group across 2 directories with 3 updates ([8883337](https://github.com/Cimavia/cimavia/commit/888333760f82c6a26a177f9917398c9169fd112c))
* **deps:** bump the docker-compose group across 2 directories with 3 updates ([83e370f](https://github.com/Cimavia/cimavia/commit/83e370ffe90cd09d8f25d4ed82a03200bb96f2a2))
* **deps:** pnpm 10.34.9 et les montées dependabot, vitest 5 et stryker 10 compris ([04560ad](https://github.com/Cimavia/cimavia/commit/04560ad0149cc6672b46f0f9d91a55a685d54317))
* **docker:** pnpm et turbo lus dans package.json, une release ne vide plus le cache ([777164f](https://github.com/Cimavia/cimavia/commit/777164fce6d9da9da974142f6872d7d06b27c7bb))
* **lint:** biome 2.5.15, ses reformatages et son banc de règles hors du dépôt ([45052ea](https://github.com/Cimavia/cimavia/commit/45052ea065a5199e4bf979a9be12109c08ae3d42))
* **mobile:** expo 56.0.24 et les sept patchs du sdk que réclame expo install --check ([ba6419c](https://github.com/Cimavia/cimavia/commit/ba6419c62462cc36c43d849cbc948108124ddfc8))
* **mobile:** retirer la lecture par exercice, son chrono et son suivi local ([33c3e3f](https://github.com/Cimavia/cimavia/commit/33c3e3f5d82a4500efa35a78cd58193df9ba3b2f))
* **shared:** arrondir aux décimales tapées par un seul helper réutilisable ([e69432e](https://github.com/Cimavia/cimavia/commit/e69432e44c471411211e52737862fe2004770c59))
* **shared:** partager forme et bornes de métrique entre grille et bloc d'exercice ([6183d7b](https://github.com/Cimavia/cimavia/commit/6183d7b02054d35d4e1e7abe2d7b5aa467684f2f))
* **shared:** retirer l'ancien modèle d'exercice structuré et le suivi par exercice ([1daf21b](https://github.com/Cimavia/cimavia/commit/1daf21b636bd020f9ff1f2f8867ed6e43dbd77f1))
* **shared:** retirer les aides de l'ancienne structure, que plus rien n'appelle ([c076587](https://github.com/Cimavia/cimavia/commit/c0765876598fc4b6781d0f12156930410799f138))
* **shared:** sortir avance, répétition et ordre de la structure pour casser un cycle ([72b4bbd](https://github.com/Cimavia/cimavia/commit/72b4bbd1d38d20f2b5337b3b960e0ef7b9755813))
* **shared:** un seul refus d'unicité de grille, une référence de métrique déduite ([64b7823](https://github.com/Cimavia/cimavia/commit/64b7823e2f9812cc2a3cd040460ee4ebafcf71ef))
* **web:** clés du menu tirées des libellés, imports et garde lisibles pour sonar ([ac324f1](https://github.com/Cimavia/cimavia/commit/ac324f19f4d431057a89f1d5604dbda9a2ce97dc))
* **web:** le picker choisit une liste de métriques et plus un bloc, pour la séance ([dd3435a](https://github.com/Cimavia/cimavia/commit/dd3435a1bd1a1f5cc7b1c5892638caf9d6eee026))
* **web:** les règles de suppression d'une séance planifiée sortent du pied de panneau ([8145c23](https://github.com/Cimavia/cimavia/commit/8145c237f6cf47def82b01b4725257d8af104f21))
* **web:** ouvrir le menu d'une colonne sur toute grille, celle des blocs comprise ([eecac78](https://github.com/Cimavia/cimavia/commit/eecac78ab4a2dd2ed048581f06e2bd59ea989f98))
* **web:** relever le budget du bundle, que le constructeur par blocs fait grossir de 6 % ([04d230d](https://github.com/Cimavia/cimavia/commit/04d230dfc8c62ee22ae5d56096af7891f97a7be1))
* **web:** reprendre l'état vide commun, et passer en clair l'absence d'entreprise ([574c313](https://github.com/Cimavia/cimavia/commit/574c3138d943dd59d46fc38d389899589b53f812))
* **web:** retirer l'ancien constructeur d'exercice et le suivi par exercice ([c85f3e7](https://github.com/Cimavia/cimavia/commit/c85f3e72f42e2898965773388dd1e6f2864848da))
* **web:** routes régénérées par le plugin du routeur 1.168.47, qui les trie autrement ([3bb2d7c](https://github.com/Cimavia/cimavia/commit/3bb2d7c506c2938000c54bc4a6b3585e141650ef))
* **web:** sortir champs et phrase d'une structure, pour les reprendre dans la séance ([5303307](https://github.com/Cimavia/cimavia/commit/5303307254fc99fcf65b55efc70dae0412f01179))
* **web:** un seul tirage d'identifiant, le remplissage reprend les lignes réservées ([0a51b0d](https://github.com/Cimavia/cimavia/commit/0a51b0de163c432ebf31f2b6dfc7125c2f4ea269))

## [1.15.1](https://github.com/Cimavia/cimavia/compare/v1.15.0...v1.15.1) (2026-10-25)


### Corrections

* **mobile:** lecteur natif créé à l'engagement d'une note vocale, and… ([864e1b8](https://github.com/Cimavia/cimavia/commit/864e1b82474ed674adaf37d4e804803fafa5a708))
* **mobile:** lecteur natif créé à l'engagement d'une note vocale, android plafonne à 100 ([e2ddd8a](https://github.com/Cimavia/cimavia/commit/e2ddd8a225bc166518778e618084408c1aab5caa))

## [1.15.0](https://github.com/Cimavia/cimavia/compare/v1.14.0...v1.15.0) (2026-10-25)


### Fonctionnalités

* **api:** toute erreur est rendue en application/problem+json, son type va au journal ([2b4e2c1](https://github.com/Cimavia/cimavia/commit/2b4e2c1cd08fb90ecf8c87e33d341f390de4d9b5))
* **shared:** env file and 699 ([8e19d43](https://github.com/Cimavia/cimavia/commit/8e19d4320d50658eb07af65e028e3080268dbedd))
* **shared:** le client lit les erreurs rfc 9457 et les codes de refus passent par type ([a595569](https://github.com/Cimavia/cimavia/commit/a595569cda64700c002a7a68c4b871ab86d368d6))


### Corrections

* **api:** journaux de requête en warn (4xx) et error (5xx), avec la vraie exception ([25a9a3c](https://github.com/Cimavia/cimavia/commit/25a9a3cb381706db8593645c7f37cf4dfad7738b))
* **api:** passer le domaine edge à axiom pour un dataset régional ([c8a66d7](https://github.com/Cimavia/cimavia/commit/c8a66d75294668a4db31983a97b6ab03b42fe802))
* **api:** passer le domaine edge à axiom pour un dataset régional ([06b018a](https://github.com/Cimavia/cimavia/commit/06b018a4a3692035744463d81188e8695afd99eb))
* **api:** sentry reçoit les 5xx, les refus en warning et les erreurs avalées par un catch ([8747d25](https://github.com/Cimavia/cimavia/commit/8747d25f5aef154e12fff8b6a69d161f4a68a17b))
* **mobile:** le refus de capacité se lit dans le type du problème rfc 9457 ([3dc4af0](https://github.com/Cimavia/cimavia/commit/3dc4af03a7d61e1e899bd636b6c09249c3b1910e))
* **web:** refus de capacité et conflit d'édition se lisent dans le type du problème ([028eadb](https://github.com/Cimavia/cimavia/commit/028eadbe21d1186844515070e5e98204ae89aedc))

## [1.14.0](https://github.com/Cimavia/cimavia/compare/v1.13.0...v1.14.0) (2026-10-21)


### Fonctionnalités

* **api:** la liste d'exercices filtre sur plusieurs tags, et refuse un tag invalide ([c37dc9b](https://github.com/Cimavia/cimavia/commit/c37dc9ba83095f5ac63e31eacabb0685a2632e49))
* **api:** une séance change de semaine dans son cycle, semaines verrouillées par numéro ([2bbef6f](https://github.com/Cimavia/cimavia/commit/2bbef6f3f347dc640709020598eac7f7d74f0d72))
* **shared:** le filtre de tags en prend plusieurs, et passe ce qui porte l'un d'eux ([5550bbc](https://github.com/Cimavia/cimavia/commit/5550bbc23f8585d77438f919cc9fea9fe286839d))
* **shared:** les jours du cycle groupés par semaine, pour le sélecteur jour du panneau ([a6f62c5](https://github.com/Cimavia/cimavia/commit/a6f62c55a2f8430900ccd326d9c36c9e0a04f0d8))
* **web:** glisser et sélecteur jour couvrent le cycle, la séance change de semaine ([e0532c9](https://github.com/Cimavia/cimavia/commit/e0532c9a10c285a21691b882352ebaed8c647bc2))
* **web:** la bibliothèque filtre par plusieurs tags, et un tag choisi garde sa pastille ([e97250a](https://github.com/Cimavia/cimavia/commit/e97250a296757434bc05189cf3a318ae7b979fec))
* **web:** le sélecteur aligne recherche et filtres sur une ligne, comme la bibliothèque ([8fbe785](https://github.com/Cimavia/cimavia/commit/8fbe78529da37ff24ba34b5ea9c2d9d31e3b7d2b))
* **web:** le sélecteur de séance en tableau comme la bibliothèque, dosage en colonne ([cee67e3](https://github.com/Cimavia/cimavia/commit/cee67e3ae30b0374bc5d1bdf255e5c9a5326eaee))
* **web:** quitter une saisie non enregistrée propose de l'enregistrer avant de partir ([8f33029](https://github.com/Cimavia/cimavia/commit/8f3302943a529903e668321a49cc66074ac1b89a))
* **web:** un second enregistrement lancé pendant l'envoi rejoint celui en vol ([a0daa5f](https://github.com/Cimavia/cimavia/commit/a0daa5f21235795c3a183ab28bfd44f05a0e19fb))


### Corrections

* **api:** l'api joint silo hors cloudflare, un refus du storage répond 502 avec sa cause ([72712fb](https://github.com/Cimavia/cimavia/commit/72712fb7d9c584ee7da762afc23ed54a183979fe))
* **deps:** les six transitives alertées montent au correctif de leur majeure ([0030ab0](https://github.com/Cimavia/cimavia/commit/0030ab0e3d8b223cf592229cb48cedda7703edb6))
* **shared:** apierrormessage tait les 5xx, écrits pour les logs et pas pour le coach ([eac99c3](https://github.com/Cimavia/cimavia/commit/eac99c3874b032e0c283c36585b59264ad33349c))
* **web:** changer de compte oublie l'enregistrement annulé et dit quand il échoue ([bce8519](https://github.com/Cimavia/cimavia/commit/bce8519149d5c4860108e56135e67703921556f4))
* **web:** un document qui ne se joint pas est nommé, et l'exercice se dit enregistré ([4582ba4](https://github.com/Cimavia/cimavia/commit/4582ba4a1c89890603008e94807c6c22db3ea39a))
* **web:** un geste lancé pendant l'envoi l'attend puis reste, sans perdre la saisie ([53bce9d](https://github.com/Cimavia/cimavia/commit/53bce9dcce69aeea16b51f4df049fe09684f6b59))


### Technique

* chaque suite de tests a son runner, un agrégateur garde le check requis sous son nom ([6a8a6fb](https://github.com/Cimavia/cimavia/commit/6a8a6fb47516d94b8f659c18da81bd39377ee2d8))
* les délais maximaux des jobs suivent leur durée mesurée, et le web n'est pas découpé ([1af2615](https://github.com/Cimavia/cimavia/commit/1af2615b21601e4e6a6e0adc5a4106b5ecc10662))
* **mutation:** main mesure shared à chaque merge, et les pr ne relisent plus que son cache ([39e86fd](https://github.com/Cimavia/cimavia/commit/39e86fd3b4226360ee7c0c18a0e68779f7291ddd))
* pnpm 10.34.7 partout, rattrape la majeure 10 sans faille à corriger ([e17f7f8](https://github.com/Cimavia/cimavia/commit/e17f7f8fa5b914e0cdc61dd784a17f02e5fed738))
* **web:** la garde de sortie se réarme dans un effet, plus pendant le rendu ([b385bcd](https://github.com/Cimavia/cimavia/commit/b385bcddeef47d35c54aaad2afcfd230211b2ce8))
* **web:** les cellules communes de la bibliothèque extraites, pour un second tableau ([07ec192](https://github.com/Cimavia/cimavia/commit/07ec192ceb7631698efe03c5d55b41063bd4190f))
* **web:** les pastilles à choix unique retirées, plus aucun écran ne s'en sert ([561f861](https://github.com/Cimavia/cimavia/commit/561f8612d08d9bcd34e1d03583434f944e0c0be9))

## [1.13.0](https://github.com/Cimavia/cimavia/compare/v1.12.1...v1.13.0) (2026-10-19)


### Fonctionnalités

* **api:** conversations à participants, candidats à réunir et lecture par participant ([3130f31](https://github.com/Cimavia/cimavia/commit/3130f31da2aa43b4dafe874790716020660ba4bf))
* **api:** cycles et séances nomment leur coach, pour l'athlète suivi par plusieurs ([95d8717](https://github.com/Cimavia/cimavia/commit/95d87178f1341f34e2890519e7254f6af8eb9bff))
* **api:** débrief partagé lu par chaque coach et annoncé à tous ceux qui le lisent ([9d7285a](https://github.com/Cimavia/cimavia/commit/9d7285a1b63fc618f9d5daedcb14be1afd3977d8))
* **api:** droits d'accès en base, lus par la couche d'isolation sur exercices et séances ([9ce9680](https://github.com/Cimavia/cimavia/commit/9ce96800059dcb3aa3d390936164dc3c8da767fd))
* **api:** get /me/coaches rend tous les coachs de l'athlète, vide s'il est autonome ([d9008ab](https://github.com/Cimavia/cimavia/commit/d9008ab4b362aa0b4677c7e61bbd8813585971c5))
* **api:** l'athlète désigne son coach pour ouvrir un fil, fin de la route du coach unique ([a537644](https://github.com/Cimavia/cimavia/commit/a537644377f96457551ecd9ef69f78ed58f91dc2))
* **api:** l'athlète ouvre le fil du coach qu'il désigne parmi les siens ([922c912](https://github.com/Cimavia/cimavia/commit/922c912e32d49468166d5576e8b4f7ca0ce0c9f3))
* **api:** l'e-mail qui invite une adresse sans compte dans l'équipe d'une entreprise ([7d7dd1a](https://github.com/Cimavia/cimavia/commit/7d7dd1aa009c2c1686388d6e31dfbe5212dcad37))
* **api:** l'entreprise invite des athlètes, que l'acceptation lie à chacun de ses coachs ([48834b3](https://github.com/Cimavia/cimavia/commit/48834b3aa297b4b4bbdf013fd77ac5b3c077e1f5))
* **api:** l'isolation ouvre les planifications aux coachs de l'athlète, facture comprise ([4dee5c7](https://github.com/Cimavia/cimavia/commit/4dee5c706f5197c577bfb736e138374585a1d670))
* **api:** la facture suit sa planification partagée, ses rappels restent au propriétaire ([830e7c8](https://github.com/Cimavia/cimavia/commit/830e7c893ae82175c27a97723c4c6bd5865cd64a))
* **api:** la fiche athlète refuse en 409 une écriture fondée sur une version périmée ([b79665b](https://github.com/Cimavia/cimavia/commit/b79665ba91578534942d1ef76c3dc170311cac93))
* **api:** la séance d'un autre coach garde une copie figée de l'exercice qu'elle perd ([a395a6d](https://github.com/Cimavia/cimavia/commit/a395a6d1045db13ad9f786ad6fe43379dc1427ab))
* **api:** le coach qui rejoint une entreprise suit ses athlètes, qui en sont prévenus ([67e1b71](https://github.com/Cimavia/cimavia/commit/67e1b71341eb4cba56dd6f92df8a8fb7c44fdf09))
* **api:** le filtre et l'octroi lisent la ligne d'un coach avant celle de ses entreprises ([06ebc4a](https://github.com/Cimavia/cimavia/commit/06ebc4a3413e2b303165f02306c3fd9a64bbf03b))
* **api:** le propriétaire gère les accès d'un cycle, ouvert d'office via l'entreprise ([70c8efb](https://github.com/Cimavia/cimavia/commit/70c8efb0a4885f80581d49e1cd091881688f15ce))
* **api:** les athlètes d'une entreprise et la provenance de chaque lien, en base ([2f1a3d0](https://github.com/Cimavia/cimavia/commit/2f1a3d0188c6d8e09b8ef3c57f6b27892f53e488))
* **api:** scope tenancy par participation, participants figés après création ([29f9782](https://github.com/Cimavia/cimavia/commit/29f978271143f7651f777746dacf559f2db7639c))
* **api:** un coach édite la planification ouverte, son propriétaire seul la supprime ([915d564](https://github.com/Cimavia/cimavia/commit/915d56421d24092126912383cad10e18d58abd9c))
* **api:** un compte entreprise s'inscrit seul avec son entreprise, fermé à l'entraînement ([2d3bcb9](https://github.com/Cimavia/cimavia/commit/2d3bcb9fb54c089416c8b434a1e3a55d5aea89fa))
* **api:** un enfant créé prend le propriétaire de son parent, lu en écriture ([d5d326d](https://github.com/Cimavia/cimavia/commit/d5d326d1226d44e9146b0bbf58d33a5792375633))
* **api:** un fil cite ce que son coach lit, la boîte des débriefs reste au propriétaire ([ceb70bd](https://github.com/Cimavia/cimavia/commit/ceb70bd5b7e5cde814bcb2bc0d171e1caccbb496))
* **api:** un lien par couple coach-athlète, la détection de boucle tolère le losange ([341d600](https://github.com/Cimavia/cimavia/commit/341d6000204127f189520a6fbdc28a580881bc28))
* **api:** une entreprise fermée exprès sur une planification, que le défaut ne rouvre pas ([eec56b6](https://github.com/Cimavia/cimavia/commit/eec56b6ab92f01404ecd7c51eed391461e7da745))
* **api:** une entreprise invite des coachs, qui rejoignent son équipe en acceptant ([d618c98](https://github.com/Cimavia/cimavia/commit/d618c98604df4591374fe3b6b77f02d9fac4347e))
* diffuser ou supprimer un cycle cite sa version, rien ne part sur un écran périmé ([f0c3684](https://github.com/Cimavia/cimavia/commit/f0c36848ba52d444666837f4253c5de71175efd6))
* exercices et séances s'ouvrent aux coachs d'une entreprise, en lecture ou écriture ([f0a76a6](https://github.com/Cimavia/cimavia/commit/f0a76a6e9e6a7c3a7b5911d9a8441b5131d8ce74))
* l'en-tête du cycle refuse une version périmée, le formulaire garde la saisie ([0a4ad2d](https://github.com/Cimavia/cimavia/commit/0a4ad2dad4bc9886daff4a80ec4d016a4727c85c))
* l'exercice refuse une écriture sur version périmée, le builder garde la saisie ([6e0fa4e](https://github.com/Cimavia/cimavia/commit/6e0fa4e59f95a064d38520d53f3912fe5cdb36bd))
* la séance planifiée refuse une version périmée, son panneau garde la saisie ([63d0ae6](https://github.com/Cimavia/cimavia/commit/63d0ae6b4f0e588042fffb1c42ba7559c7eac0bb))
* la séance-type refuse une écriture sur version périmée, le builder garde la saisie ([eb698ad](https://github.com/Cimavia/cimavia/commit/eb698ad8e1be776dd06b8575706579fa6c263da2))
* le débrief ne compte pas comme une retouche, le mobile relit aussi le statut ([03711f4](https://github.com/Cimavia/cimavia/commit/03711f4647d727ae376614caeeeaacf5dd6cfa7d))
* les gestes sur une semaine refusent une grille périmée, le builder relit et le dit ([11b1a62](https://github.com/Cimavia/cimavia/commit/11b1a62c95b4cb9e88caebcc13a63d417bb16ab3))
* **mobile:** badge répondu par l'autre coach dans la liste des débriefs ([03d7076](https://github.com/Cimavia/cimavia/commit/03d7076fd3bb63b33667d434e3eaa7cae8802c8a))
* **mobile:** fil ouvert par son id, auteur des bulles reçues et lu par à plusieurs ([901613a](https://github.com/Cimavia/cimavia/commit/901613a5098953bc534510196efe7062b0dc14d8))
* **mobile:** fils ouverts par participants, marque de lecture lue dans la liste ([b1455de](https://github.com/Cimavia/cimavia/commit/b1455de62e1ceec20782131a5e6bd774dbd00abf))
* **mobile:** l'athlète voit les coachs qu'une entreprise lui amène, et d'où vient chacun ([2db59f8](https://github.com/Cimavia/cimavia/commit/2db59f8de55658bdef2495fff4679711492044bc))
* **mobile:** l'inscription s'ouvre sur le type de compte, entreprise comprise ([6693f06](https://github.com/Cimavia/cimavia/commit/6693f064f46f46ccac188fbf73bb40e69e551ffd))
* **mobile:** la facture d'un cycle partagé nomme son propriétaire et suit son droit ([d4ca8e4](https://github.com/Cimavia/cimavia/commit/d4ca8e40ab44791a7e0b169939aee89fd190ffc1))
* **mobile:** le coach répond à l'invitation d'une entreprise depuis son tableau de bord ([28b2183](https://github.com/Cimavia/cimavia/commit/28b21831613f866890ed4b22b355c908f17415ef))
* **mobile:** liste par conversation et nouvelle conversation, le coach compris ([beda7a8](https://github.com/Cimavia/cimavia/commit/beda7a8dd9ceb047ac0a12974b5c67498ca1e2cd))
* **mobile:** mes coachs depuis le profil, chaque coach avec son fil, un second possible ([58cee1d](https://github.com/Cimavia/cimavia/commit/58cee1d420f28236ee786d0ed4a8c137ff7f8ee1))
* **mobile:** sur un conflit, la note garde la saisie et propose de recharger ([dfe0bf4](https://github.com/Cimavia/cimavia/commit/dfe0bf4a52e1700450b70f30d019c0b0e5ec39b8))
* **mobile:** un compte entreprise ne voit aucun onglet, un écran le renvoie vers le web ([a45dd98](https://github.com/Cimavia/cimavia/commit/a45dd984c85dfe45a41b66402c6f76eb00af1a52))
* **mobile:** un fil par coach pour l'athlète, la notification ouvre le fil de son auteur ([13f5410](https://github.com/Cimavia/cimavia/commit/13f5410021365e614d4f4dc33fba9d33346deb66))
* **shared:** chaque cycle de la semaine athlète porte le nom de son coach ([a7d0ac9](https://github.com/Cimavia/cimavia/commit/a7d0ac97b1e1ffdc0887583ff5597a09c0e2ce5f))
* **shared:** conversations à participants, création à plusieurs, lecture par participant ([b4fbae5](https://github.com/Cimavia/cimavia/commit/b4fbae59213dfed5f18e6af7477a77b76eb545e2))
* **shared:** entreprises éligibles et droit par défaut d'une planification partagée ([d886d9b](https://github.com/Cimavia/cimavia/commit/d886d9b5700caed3846008421a53b7ce4eafcb55))
* **shared:** fils et présence de coachs en fonctions pures, communes au web et au mobile ([6435e72](https://github.com/Cimavia/cimavia/commit/6435e72ce8dddb1462506da78e841ba9b2fdc4a6))
* **shared:** la capacité entreprise arrive, le titre ?as= se restreint à coach ou athlète ([3db4d39](https://github.com/Cimavia/cimavia/commit/3db4d3915d942ca34f90dd1c6e014f2b4bc4c97d))
* **shared:** la ligne d'un coach l'emporte sur celles de ses entreprises, aucun compris ([ea7c701](https://github.com/Cimavia/cimavia/commit/ea7c701229716f668fb3af04445e630d0ae33bcd))
* **shared:** la liste datacollection de sentry, écrite une fois pour l'api et le web ([431b0b0](https://github.com/Cimavia/cimavia/commit/431b0b03083b79b61fe055a79bc44301fd45e664))
* **shared:** la provenance d'une copie figée et l'adoption des métriques d'un autre coach ([86cdfd3](https://github.com/Cimavia/cimavia/commit/86cdfd3446039326475c11ffd937955147b7ce2c))
* **shared:** libellé d'accès d'une ligne, tags d'une séance, état du panneau des accès ([931032b](https://github.com/Cimavia/cimavia/commit/931032b8e504017d9b48680b4ceb8a34f8476e08))
* **shared:** niveaux d'accès et droit effectif d'un coach sur un élément partagé ([059b992](https://github.com/Cimavia/cimavia/commit/059b992e47122d98c3fdec4e1895cf3d1167fefc))
* **shared:** règle du propriétaire exportée, pour que les écrans ne la recopient pas ([20751d5](https://github.com/Cimavia/cimavia/commit/20751d52bee3aae9205327e0a6aa1f61bb3d6a84))
* **shared:** résumé d'un débrief avec la lecture du coach courant et la réponse nommée ([66d8e98](https://github.com/Cimavia/cimavia/commit/66d8e98d1860599634bc59ae240da569bc08e25b))
* **shared:** titres, aperçus et sélection des conversations à plusieurs, web et mobile ([d40d3d5](https://github.com/Cimavia/cimavia/commit/d40d3d5526e0efa905b86a98da503913a4ff85e4))
* **web:** badge de copie figée, variante depuis le builder, préavis à la suppression ([b3dc093](https://github.com/Cimavia/cimavia/commit/b3dc0934d52fad4cc369b49ac9f295df0d2d0c7f))
* **web:** badge répondu par l'autre coach dans la boîte des débriefs ([8c3c51e](https://github.com/Cimavia/cimavia/commit/8c3c51e37a7ee7343adcf0b9b3a490e968f48038))
* **web:** builder d'exercice selon le droit, lecture figée et métriques du propriétaire ([b1b1e87](https://github.com/Cimavia/cimavia/commit/b1b1e87bacabba648ab88caf317ac25e2687f44c))
* **web:** en lecture, les commandes d'édition disparaissent au lieu de rester figées ([8a58481](https://github.com/Cimavia/cimavia/commit/8a58481fe043ccfb9c3714ff7771577bd495c766))
* **web:** exercices de la bibliothèque en tableau, avec propriétaire et panneau des accès ([9cf2955](https://github.com/Cimavia/cimavia/commit/9cf295516f03a92fc98bbf18ce4224c5f0b47458))
* **web:** fil à plusieurs, auteur des bulles reçues et lu par sous mon dernier message ([4a2beb5](https://github.com/Cimavia/cimavia/commit/4a2beb580074abef90a9d79c640c2d26a2090a48))
* **web:** fils ouverts par participants, non-lus jugés sur ma marque de lecture ([5b5c146](https://github.com/Cimavia/cimavia/commit/5b5c146b154fe8d819594fab46adc402b9d0844b))
* **web:** inscription par type de compte, entreprise comprise, et panneau de marque ([d0de83f](https://github.com/Cimavia/cimavia/commit/d0de83f2822f17c69619e8dd9ea1c5b1e3d03edc))
* **web:** l'athlète voit les coachs qu'une entreprise lui amène, et d'où vient son lien ([47acc0d](https://github.com/Cimavia/cimavia/commit/47acc0d0c2579429f90ef7fcd2ded1fa36fa71a5))
* **web:** la page athlètes de l'entreprise, sur un gabarit commun avec celle des coachs ([a78b450](https://github.com/Cimavia/cimavia/commit/a78b450647ceb7274051900167e0e3d8bd86143a))
* **web:** la page coachs de l'entreprise, et la carte qui attend le coach sur son accueil ([f7b9da9](https://github.com/Cimavia/cimavia/commit/f7b9da961752612f45f4d353e86f41d62af3c427))
* **web:** le builder ouvre le cycle aux coachs de l'athlète et se fige en lecture ([c80acc1](https://github.com/Cimavia/cimavia/commit/c80acc1cbc2054a5695b03eac8fbdf463632bbe1))
* **web:** les coachs en retrait sous leur entreprise, en hérité ou réglés un par un ([e4dfbe3](https://github.com/Cimavia/cimavia/commit/e4dfbe3b28701aa8aa2b81b06a35c98b26592c01))
* **web:** les listes nomment le propriétaire d'un cycle partagé, la facture suit le droit ([9e73ada](https://github.com/Cimavia/cimavia/commit/9e73ada0137518337780cdfb99d595d3cccf8d8b))
* **web:** liste par conversation et nouvelle conversation, à deux comme à plusieurs ([eeb01a4](https://github.com/Cimavia/cimavia/commit/eeb01a4bbbf7d53e69b7da6cf5795f912f8975fe))
* **web:** mes coachs liste chaque coach avec son fil, et une seconde invitation s'accepte ([e372010](https://github.com/Cimavia/cimavia/commit/e37201036c05d63b64f9a0eee3aed63aa56afaec))
* **web:** pastille à bascule au design system, dessinée comme les pastilles de choix ([dc52d6c](https://github.com/Cimavia/cimavia/commit/dc52d6c0ea219e7f78c617bc4b365c5fa4fbb762))
* **web:** portée, changement d'accès, catalogue du propriétaire et entreprises du coach ([0b90a97](https://github.com/Cimavia/cimavia/commit/0b90a9718c5c247260db05abe6d4bcb4ba411e9b))
* **web:** séance selon le droit, suppression au propriétaire et métriques de chaque ligne ([f712576](https://github.com/Cimavia/cimavia/commit/f7125764fa53878213c93caa4dc982b9bf737bb3))
* **web:** séances de la bibliothèque en tableau, filtres et états communs aux onglets ([a46f4c5](https://github.com/Cimavia/cimavia/commit/a46f4c5e429a52fdbcb87efa02ed131347079f8a))
* **web:** sélecteur d'exercice avec propriétaire, droit et provenance, et ses vides dits ([f20d79f](https://github.com/Cimavia/cimavia/commit/f20d79f6decd697d655bbcba011857deff23c22e))
* **web:** sur un conflit, la fiche garde la saisie et propose de recharger ([0af6c15](https://github.com/Cimavia/cimavia/commit/0af6c151da7fe8d28c93ad54e7018443afcb9c5f))
* **web:** un espace entreprise et ses deux pages vides, sans boucle sur l'accueil ([eb7f974](https://github.com/Cimavia/cimavia/commit/eb7f9749284cd3a0347917a84708ba7de84f31a1))
* **web:** un fil par coach pour l'athlète, et la notification ouvre le fil de son auteur ([d076526](https://github.com/Cimavia/cimavia/commit/d07652602a02ba9def04a4927148cddc63877147))


### Corrections

* **api:** 409 sur suppression concurrente, une connexion par transaction, copie non lue ([6f0e648](https://github.com/Cimavia/cimavia/commit/6f0e648bbea9e00360bcfd392a610b5b5cd8ab2f))
* **api:** changer d'athlète remet à plat les droits ouverts d'un cycle ([2621015](https://github.com/Cimavia/cimavia/commit/262101528623480ec4fbb0daf2f8055ab9c1368a))
* **api:** ferme à l'athlète la fiche, les semaines et les rattachements, lus imbriqués ([8d6ea9f](https://github.com/Cimavia/cimavia/commit/8d6ea9fe1aedde233a4de1281a72d5ada7544cd2))
* **api:** scrubspan échoue fermé, un span illisible part sans attribut plutôt que tel quel ([8e741a6](https://github.com/Cimavia/cimavia/commit/8e741a610ec2d60333efc4b004e822b81eb392e5))
* **api:** séance et exercice relus dans leur transaction, la réponse porte notre version ([abec8d9](https://github.com/Cimavia/cimavia/commit/abec8d9ac2f867837bee89d136412f31a90590a6))
* **api:** une ligne ad hoc cite le catalogue du coach qui la compose, pas du propriétaire ([0db1023](https://github.com/Cimavia/cimavia/commit/0db1023a2fbfbf4ae1e84fba00d0d928cf32573f))
* **i18n:** l'échec d'ouverture du fil de débrief ne nomme plus l'athlète, lu aussi par lui ([8ade3e2](https://github.com/Cimavia/cimavia/commit/8ade3e26cead8bbe2f583abdd7e32c4a67fa8849))
* le module e2e devient le paquet @cmv/e2e, que turbo prune embarque dans l'image web ([423408f](https://github.com/Cimavia/cimavia/commit/423408fdd1c2668c0903bc580c6d83a0cb6da83e))
* le prepare tolère l'absence de scripts/, que turbo prune retire de l'image api ([bb243b8](https://github.com/Cimavia/cimavia/commit/bb243b8614c16b94cfecbf424257715fc35e5f04))
* **mobile:** aucun coach dit une fois les coachs lus, le débrief répond au coach du cycle ([421cafd](https://github.com/Cimavia/cimavia/commit/421cafd7b9331693371c426d83393daebf2ecc96))
* **mobile:** la note vocale survit au verrouillage, écran allumé, repli sans notifications ([ef03b89](https://github.com/Cimavia/cimavia/commit/ef03b895561235e015f8cb5ec7d5ff7a42eff96f))
* **mobile:** le bouton message passe sous le coach, il écrasait son nom dans la ligne ([240d1d2](https://github.com/Cimavia/cimavia/commit/240d1d29cd612c57b0424ce3e97fcce37af8bc4f))
* **mobile:** le plugin audio capture en arrière-plan et retire la lecture inutilisée ([434289c](https://github.com/Cimavia/cimavia/commit/434289c09693bfe7857511462b36c344578cceb6))
* **mobile:** mes coachs se relit au retour sur l'écran, pour montrer le coach arrivé ([ea0dce1](https://github.com/Cimavia/cimavia/commit/ea0dce1375a1c492fcd60e42a3b0652a35ab13e2))
* **sentry:** datacollection typée contre le sdk, une clé renommée casse le typecheck ([f68d18b](https://github.com/Cimavia/cimavia/commit/f68d18bbbcca78483b3f2a76d6b59b4090b467c9))
* **shared:** cycle courant départagé par l'id à lundi égal, un seul tri par date de début ([2a1ec80](https://github.com/Cimavia/cimavia/commit/2a1ec8041f21f61aa5c4b615e90768c1d753d43b))
* **shared:** débrief et facture les plus récents départagés par l'id à date égale ([7320e1e](https://github.com/Cimavia/cimavia/commit/7320e1effaaa0b0fea85400a7e8d64931d0b1646))
* **shared:** un changement d'accès cite au plus 50 entreprises ([d0c141b](https://github.com/Cimavia/cimavia/commit/d0c141bf1998be2d4d531c04ecc5e17c9dafc722))
* **shared:** un règlement illisible ne masque plus le dernier règlement lisible ([87b6c5f](https://github.com/Cimavia/cimavia/commit/87b6c5f4aa5f08d67ab7d84fa9554e3ab904806c))
* **web:** aucun coach dit une fois les coachs lus, la séance écrit à son propre coach ([31177d5](https://github.com/Cimavia/cimavia/commit/31177d51f021c25f76e823f7ff9bdfb970d35f03))
* **web:** conflit de suppression dit par un bandeau dédié, sans relire l'élément supprimé ([2a9f9da](https://github.com/Cimavia/cimavia/commit/2a9f9daa861792cdbedd252c1e8cee45f5610b07))
* **web:** en lecture la consigne ne refuse plus rien, même au-delà du cumul ([d8a462d](https://github.com/Cimavia/cimavia/commit/d8a462d5dc4b0e2945baffd3b23533f6f53e7966))
* **web:** enregistrer des accès retire leurs lignes de la sélection, les autres y restent ([170461e](https://github.com/Cimavia/cimavia/commit/170461e1b1dd21a6999af2777998f89e4ba6a410))
* **web:** la lecture de l'exercice source ferme les autres écritures de la séance ([3715be3](https://github.com/Cimavia/cimavia/commit/3715be39d69e4f62e41f60cae21bde5c9f506e86))
* **web:** la légende des accès en phrases entières, accordées à l'exercice ou à la séance ([68b7720](https://github.com/Cimavia/cimavia/commit/68b77208a463623e5cb4931edf0d9f13b2508885))
* **web:** la liste reste affichée pendant une recherche, sauf vide ou d'une autre portée ([3ff99b8](https://github.com/Cimavia/cimavia/commit/3ff99b8945a4ebf1126c0ae1bf65b340d16a705a))
* **web:** la séance vide invite à piocher juste en dessous, où s'ouvre le sélecteur ([6c3d76c](https://github.com/Cimavia/cimavia/commit/6c3d76c5933cc794316c026c772911b256137422))
* **web:** le fond du panneau se nomme par i18n, dernier aria-label écrit en dur ([61d1057](https://github.com/Cimavia/cimavia/commit/61d1057259eb77366951f6c77a06bfbf7a42fb9d))
* **web:** ligne ajoutée au panneau planifié lue avec les métriques de son propriétaire ([7b7935c](https://github.com/Cimavia/cimavia/commit/7b7935c54ee306d09081ea690300fc3aa287d027))
* **web:** sélecteur de métriques limité au catalogue vivant, indisponible plutôt que vide ([7eb302a](https://github.com/Cimavia/cimavia/commit/7eb302a09c12c0c862c49faabcf74e1f46ad5a27))
* **web:** un droit devenu non éligible se voit et se ferme, la note suit le droit réel ([d7c95a8](https://github.com/Cimavia/cimavia/commit/d7c95a89b76d825e95e2ff76bea180cd53c9dcba))
* **web:** une ligne d'accès partie de mixte peut y revenir, sans annuler tout le panneau ([b50f93e](https://github.com/Cimavia/cimavia/commit/b50f93e93a5999b197b961605aea65c9c18d164d))
* **web:** une relecture ratée garde la liste déjà lue, son tableau et sa sélection ([078545a](https://github.com/Cimavia/cimavia/commit/078545a74be03050ab9623f3a32751475daccc20))
* **web:** variante d'un exercice d'un autre coach refusée avant d'enregistrer la séance ([0cf252b](https://github.com/Cimavia/cimavia/commit/0cf252b50f5dc294d6ff7ae6e382c41325a307ed))


### Performance

* **api:** changer le statut d'une facture réutilise le cycle lu par sa garde ([c2ee2dc](https://github.com/Cimavia/cimavia/commit/c2ee2dcf2dac007f3687a48d3e689306b3a828a1))


### Technique

* **api:** écriture jugée par canwrite, catalogues et appartenances groupés une fois ([1461875](https://github.com/Cimavia/cimavia/commit/1461875b3a8de5b5393bc6336734714c929434bd))
* **api:** findunique scope son where comme update, un e2e tient le lot entre tenants ([651aef3](https://github.com/Cimavia/cimavia/commit/651aef3e71f0dec631b7a9bf399856e71b3d01c6))
* **api:** la garde anti-boucle devient un service, pour les liens d'une entreprise ([c91f51c](https://github.com/Cimavia/cimavia/commit/c91f51ca95590f4c0048b059bfef7f00b3b7883a))
* **api:** la route sans titre se résout comme les autres, les refus de as sont testés ([377b9c4](https://github.com/Cimavia/cimavia/commit/377b9c40da725ac56db648fd6dd5e3798b959361))
* **api:** la tenancy tenue à 100 % de mutants tués, le seuil ne descend plus ([6bbd390](https://github.com/Cimavia/cimavia/commit/6bbd390f9b5b4287e0ff31f02b329c3cde862583))
* **api:** la violation d'unicité se reconnaît en un seul endroit ([f7dbf36](https://github.com/Cimavia/cimavia/commit/f7dbf36caece395144945925b8919670de8406d3))
* **api:** le scope tenant devient un filtre construit par classe d'opération ([5c4af02](https://github.com/Cimavia/cimavia/commit/5c4af02f53c47b746f9546129613d91c6a9f1918))
* **api:** les onze routes sans titre le déclarent, sans changer qui les atteint ([a773ed1](https://github.com/Cimavia/cimavia/commit/a773ed1d986f9180fec2a67d98b392e3dfec03b5))
* **api:** nestjs 12 et ses dépendances d'un bloc, @fastify/cors retiré, jamais importé ([1819391](https://github.com/Cimavia/cimavia/commit/18193912a8a24a3ad6c4f309b089cd66ec8f705c))
* **api:** ownedby nomme les lectures du propriétaire seul, jsdoc de pushdue recollée ([dd63304](https://github.com/Cimavia/cimavia/commit/dd6330462b4befb94e0e545715d9faa5a3993561))
* **api:** relecture sous le filtre d'un autre coach extraite en coach-reads, partagée ([49d6f73](https://github.com/Cimavia/cimavia/commit/49d6f7312369a14edd95ce5ffb10c63a8b5920eb))
* **api:** sentry 11, spans blanchis par beforesendspan et test sur toute l'enveloppe ([c9bdccc](https://github.com/Cimavia/cimavia/commit/c9bdccc7e8d741be488b4f05e334a88b9536d720))
* **api:** une route sans titre se déclare, l'absence de décorateur ne dit plus rien ([b97bd02](https://github.com/Cimavia/cimavia/commit/b97bd02c15c519a8a83242d7c9f3dfdd84179f00))
* biome ci et check:i18n en fin de réponse, quand la session a modifié un fichier ([93dd6fc](https://github.com/Cimavia/cimavia/commit/93dd6fcbdae1fd4fd53963db04172e11bd78a5be))
* bump the actions group across 2 directories with 5 updates ([6225210](https://github.com/Cimavia/cimavia/commit/622521004b1a920d4dc406fb33241fa79109b1f0))
* bump the actions group across 2 directories with 5 updates ([1ca0606](https://github.com/Cimavia/cimavia/commit/1ca06064d415074852bebb936bc90c4c26719736))
* **commitlint:** coupe les bornes de ligne du corps, dependabot en écrit sans url ([#658](https://github.com/Cimavia/cimavia/issues/658)) ([93afd59](https://github.com/Cimavia/cimavia/commit/93afd59b74f8428be4c61e3898f8877c632b0697))
* **dependabot:** @fastify/static rejoint le groupe nest, qui en borne la majeure ([a88dc26](https://github.com/Cimavia/cimavia/commit/a88dc266e9a2afa4be9337004970aa854ee707cb))
* **dependabot:** @sentry/cli ignoré comme react-native, qui fixe sa version ([c0ffe2d](https://github.com/Cimavia/cimavia/commit/c0ffe2df5eed5a3ca7c5be604a4236a2047000fd))
* **dependabot:** la pile nest groupée comme sentry, une pr par paquet ne s'installe pas ([a093a05](https://github.com/Cimavia/cimavia/commit/a093a050453ce43f7ed2281c38056d6748ef51a2))
* **dependabot:** les paquets sentry montent ensemble, majeures comprises ([4540848](https://github.com/Cimavia/cimavia/commit/4540848b3df7a6684062b89ae128abf048e45b02))
* **dependabot:** seules les majeures de nest groupées, pino compris, correctifs dans npm ([a60e632](https://github.com/Cimavia/cimavia/commit/a60e6326fc5d77cfffcded4faaa6c716a34b41c4))
* **deps:** bump @axiomhq/pino from 1.7.0 to 2.0.0 ([275a119](https://github.com/Cimavia/cimavia/commit/275a119e7472c8414cbe2d2f71a97231b5ce4358))
* **deps:** bump @axiomhq/pino from 1.7.0 to 2.0.0 ([39008fe](https://github.com/Cimavia/cimavia/commit/39008fe0ea7fa0f3944aec53ad785f5089e8b9f6))
* **deps:** bump node from `43ac6c6` to `c3de60b` in /apps/api ([f12807d](https://github.com/Cimavia/cimavia/commit/f12807d2da040f7c5ef208a55c4e7f9db83e3593))
* **deps:** bump node from `43ac6c6` to `c3de60b` in /apps/api ([3c8d444](https://github.com/Cimavia/cimavia/commit/3c8d4442100dcfa22f9222cdaafc2662cdd69845))
* **deps:** bump node from `43ac6c6` to `c3de60b` in /apps/web ([b4af2fa](https://github.com/Cimavia/cimavia/commit/b4af2fa2c10c7a75ca66cf96a08326f81cb99de5))
* **deps:** bump node from `43ac6c6` to `c3de60b` in /apps/web ([e291d67](https://github.com/Cimavia/cimavia/commit/e291d67cd37e8ac44c3cfb087dfad0db71a669e6))
* **deps:** bump nodemailer from 9.1.1 to 10.1.0 ([e6fc677](https://github.com/Cimavia/cimavia/commit/e6fc677e120bdd832913f332b1457e23676e2244))
* **deps:** bump nodemailer from 9.1.1 to 10.1.0 ([f81bf8d](https://github.com/Cimavia/cimavia/commit/f81bf8d78f7cfa7e6d1cc435120c5a24fdb95ae2))
* **deps:** bump the docker-compose group across 2 directories with 3 updates ([17ffd72](https://github.com/Cimavia/cimavia/commit/17ffd72b775c3f6b7a7fcec6ea41096112fe5997))
* **deps:** bump the docker-compose group across 2 directories with 3 updates ([9a7fd65](https://github.com/Cimavia/cimavia/commit/9a7fd65890cc62ec8923effa11a0fd2eef789036))
* engines reprend la plage de @nestjs/schematics 12, readme et claude.md alignés ([8f65731](https://github.com/Cimavia/cimavia/commit/8f6573120500aa88e0fe1b1d75baa158c521eebf))
* hooks claude code : biome sur chaque fichier modifié, commit et push refusés ([541c12f](https://github.com/Cimavia/cimavia/commit/541c12f057a8f1dd4771546c964e8011c998febc))
* l'élément d'un autre coach se reconnaît par une seule fonction partagée ([2c279df](https://github.com/Cimavia/cimavia/commit/2c279dfaa5708c168da5661980653c894dc9d71d))
* la règle partagé par vit dans shared, web et mobile ne font que la traduire ([d766930](https://github.com/Cimavia/cimavia/commit/d7669304cbcf118858bfc71e38195e6a5cb0a310))
* le conseil d'une migration non atomique renvoie à la bonne section de contributing ([b377980](https://github.com/Cimavia/cimavia/commit/b377980a154ba5d852ff42597ad5eaec3465227a))
* les .env du dépôt principal recopiés au pnpm install d'un worktree neuf ([3297b76](https://github.com/Cimavia/cimavia/commit/3297b76670fd3aba3aa83e37899325cc5676e95c))
* les issues sonar de la pr, et l'espace entreprise couvert jusqu'au bout ([b217f20](https://github.com/Cimavia/cimavia/commit/b217f20fad7b1c0d50dd2f6a15c72b8ff65014c7))
* les parcours coach dans chromium, filtré sur web, api et shared, job non requis ([8d1c649](https://github.com/Cimavia/cimavia/commit/8d1c64952a89a229b909221561551874ef533a3b))
* les textes de la carte d'invitation en une table partagée, plus en double ([7d68c50](https://github.com/Cimavia/cimavia/commit/7d68c50bbb73f65888431afefc91630a8db3079d))
* **lint:** quatre règles dures tenues par biome, et un banc qui prouve qu'elles mordent ([073aff7](https://github.com/Cimavia/cimavia/commit/073aff7597ce94c138e9ad367bc417113a20341c))
* **mobile:** la déconnexion et l'adresse du web deviennent partagées ([bd14bd4](https://github.com/Cimavia/cimavia/commit/bd14bd490f3e284ea58d3a136fe163bbb349e793))
* **mobile:** la pastille d'onglet sort du layout, app/ ne porte plus de logique ([320f7da](https://github.com/Cimavia/cimavia/commit/320f7da9ae4dac9b632163dc9246e0933abd88e1))
* mutation testing de shared sur ses pr, de la tenancy chaque lundi, sans check requis ([d524279](https://github.com/Cimavia/cimavia/commit/d5242794c8c2f9bac43158bc2eb684c51b1b4f66))
* pnpm check:dette calcule les dettes sans issue, la liste tenue à la main dérivait ([649838b](https://github.com/Cimavia/cimavia/commit/649838b334b2223af2282d127c4cc3e972338fb9))
* **shared:** cliquet de mutation remonté de 89 à 92 ([a6022c8](https://github.com/Cimavia/cimavia/commit/a6022c8b7dcf3c7a8e2858ee489033f2254b556b))
* **shared:** date civile jugée par son aller-retour seul, sans motif redondant ([6cb4eca](https://github.com/Cimavia/cimavia/commit/6cb4eca286a1d5ed307d9f2f190e9efbef996c9d))
* **shared:** durée saisie sans gardes inatteignables, motifs testés à leurs ancres ([a6a066b](https://github.com/Cimavia/cimavia/commit/a6a066b6e5927ef311165a7e29c3f0dce511684a))
* **shared:** mesure complète sur main et au cliquet, un mutant statique survivait à vie ([82fda42](https://github.com/Cimavia/cimavia/commit/82fda4247daac8df332b9c86dc74bbd48c0073ab))
* **shared:** mutants équivalents de plan-row déclarés à leur ligne ([2fdf612](https://github.com/Cimavia/cimavia/commit/2fdf612d391a95c1b092b3f4b91701b4ff60003d))
* **shared:** un seul searchmatcher pour les cinq recherches par nom ou titre ([cbecbaa](https://github.com/Cimavia/cimavia/commit/cbecbaad52de791a25edf084b1f36b4a5a182d03))
* **shared:** une seule source pour le motif de période de facture ([2b9ce22](https://github.com/Cimavia/cimavia/commit/2b9ce2298786091fa514e183b16537d929e43efa))
* squawk relit les migrations neuves : atomiques ou rejouables, le destructif déclaré ([a9ba5fe](https://github.com/Cimavia/cimavia/commit/a9ba5fe5e69190f11c54d8740984bd9712228e24))
* squawk sur les migrations de la pr, une étape du job qualité, donc déjà requise ([95b78bd](https://github.com/Cimavia/cimavia/commit/95b78bda6332332588bef2c582893aa29c6b3dbf))
* stryker mute shared et la tenancy, en 9.6.1 car la 10 tire babel 8 jusqu'au mobile ([9b60996](https://github.com/Cimavia/cimavia/commit/9b609966e2f55da240bd3a3fc2500b9fac935d4e))
* un seul verdict pour les bancs de fixtures, partagé par lint-rules et migrations ([bd74be5](https://github.com/Cimavia/cimavia/commit/bd74be5197cf589e47fc0d09e078929e2bd55bc7))
* **web:** actions des constructeurs mises en commun, avant d'y brancher la séance ([2c87e3d](https://github.com/Cimavia/cimavia/commit/2c87e3db79bc22253c0386c455a43e89865fda61))
* **web:** la raison d'une suppression fermée sort du ternaire imbriqué ([f65f2f0](https://github.com/Cimavia/cimavia/commit/f65f2f0488ddef86c0628698119a355e7833cbed))
* **web:** le budget du bundle compte aussi le css, celui de l'entrée au premier rendu ([f4631da](https://github.com/Cimavia/cimavia/commit/f4631daaa21174080e1f112d87b22205625f0a4b))
* **web:** le filtre sans tag vit avec les constantes de la bibliothèque ([3fe89bf](https://github.com/Cimavia/cimavia/commit/3fe89bfbcc008f5e2707ef69d50d17ab1fab3c0f))
* **web:** playwright sur une api et un bundle de prod dédiés, base vidée au démarrage ([cd2bcf0](https://github.com/Cimavia/cimavia/commit/cd2bcf097096cfa561f908e40510c654882538db))
* **web:** portée du sélecteur passée telle quelle, l'api ignore déjà « toutes » ([7ec8871](https://github.com/Cimavia/cimavia/commit/7ec8871955f3595b330b2405a0214f0d260da4ec))
* **web:** règle du propriétaire lue par la fonction partagée, non recopiée ([7384c8a](https://github.com/Cimavia/cimavia/commit/7384c8a0d33978ef0094e3437cc402e93ce8cb40))
* **web:** sauvegarde de séance dans son hook, catalogues sans mémo inutile ([141765c](https://github.com/Cimavia/cimavia/commit/141765c66e180c2869cd9ffb1e0fe3746d70c235))
* **web:** sentry 11 et son plugin vite, datacollection partagée sans ip ([1443a09](https://github.com/Cimavia/cimavia/commit/1443a093f732612bc4f9100486028929d092d640))
* **web:** un budget de taille du bundle, qui fait échouer vite build au-delà ([d4d7823](https://github.com/Cimavia/cimavia/commit/d4d7823318fb3cf0580a23fb0fce92d7ef3f7e45))
* **web:** un seul état vide pour les listes et le sélecteur de la bibliothèque ([157670a](https://github.com/Cimavia/cimavia/commit/157670a50f3ecfba5dfe0b1dbad17c947ad18222))

## [1.12.1](https://github.com/Cimavia/cimavia/compare/v1.12.0...v1.12.1) (2026-10-06)


### Corrections

* **api:** aujourd'hui et les échéances des rappels se comptent à paris, plus à minuit utc ([f908c58](https://github.com/Cimavia/cimavia/commit/f908c5805dbbb086fd6eab55490c44d700fc1788))
* **mobile:** les dates de paiement et d'arrivée se lisent au jour du lecteur, plus en utc ([e1f66d5](https://github.com/Cimavia/cimavia/commit/e1f66d57f2823814ad646a07f428321948957ad2))
* **shared:** aujourd'hui est le jour de l'appareil, plus le jour utc qui retarde la nuit ([4b8298f](https://github.com/Cimavia/cimavia/commit/4b8298fd21bc1830b5ebdad9f06d65b0f74b4aa2))
* **shared:** la consigne n'a plus de borne par fragment, que le coach ne voit pas ([7ffca67](https://github.com/Cimavia/cimavia/commit/7ffca6748360a079b6f45d497ad0bfdd0b1371bf))
* **shared:** un corps non-json garde son statut d'erreur, et l'écran son message traduit ([40847b8](https://github.com/Cimavia/cimavia/commit/40847b897185bcfccba2e358ff9401aa4520324f))
* **web:** l'éditeur de consigne ne vérifie plus que le cumul, seule borne qui reste ([0da9aa2](https://github.com/Cimavia/cimavia/commit/0da9aa2171464c1390f2c968e6a640a1e3332f75))
* **web:** les dates de paiement et d'arrivée se lisent au jour du lecteur, plus en utc ([e2fe4ac](https://github.com/Cimavia/cimavia/commit/e2fe4acd9a69fd3c09938f5d1527278dfd038d17))

## [1.12.0](https://github.com/Cimavia/cimavia/compare/v1.11.0...v1.12.0) (2026-10-06)


### Fonctionnalités

* **api:** la séance planifiée garde ses marqueurs reçus et verrouille sa structure au put ([b46561d](https://github.com/Cimavia/cimavia/commit/b46561d74a525bc44dec323aff67b9b584b92b37))
* **api:** le coach retire une invitation en attente, et son destinataire le sait ([3da4cdb](https://github.com/Cimavia/cimavia/commit/3da4cdb0cc42b96f80c3b23771635ddbf5eb858d))
* **api:** le storage confronte un objet reçu à ce que le rattachement déclare ([8e965fa](https://github.com/Cimavia/cimavia/commit/8e965fa41b090db8ad308637024f1757d56a3ec1))
* **api:** une invitation se désigne par son id et vise toujours une adresse, sans code ([ab682e5](https://github.com/Cimavia/cimavia/commit/ab682e530c878991ce9351a7b88f4f2908e2cc8e))
* **mobile:** la touche envoyer du clavier émet l'invitation, et seulement une adresse ([4aa90db](https://github.com/Cimavia/cimavia/commit/4aa90dbdaef8b29501db7c35795066511c8ad2b1))
* **mobile:** le coach invite par adresse, et l'athlète sans coach voit où être invité ([43b91dd](https://github.com/Cimavia/cimavia/commit/43b91dd4984875af0703da744aac9e910ed8025d))
* **mobile:** retirer une invitation en attente, l'échec dit sous la ligne faute de toasts ([e2acfba](https://github.com/Cimavia/cimavia/commit/e2acfba2e548d33b805c06e99140be5bcb3a5b9d))
* **shared,web:** gestes de dosage par niveau, revenir rend les marqueurs reçus ([e05b670](https://github.com/Cimavia/cimavia/commit/e05b67025929cbba90a1c5a8c296e624fce9260c))
* **shared:** comparer un brouillon à l'enregistré sous la forme où il partirait ([faf2122](https://github.com/Cimavia/cimavia/commit/faf2122f7f733c246ebf3d7f8f9d940a4dab3ace))
* **shared:** l'adresse d'invitation se valide par le schéma de l'api, côté clients ([1534d10](https://github.com/Cimavia/cimavia/commit/1534d109a5becbcc7762142fed6ac89530b85b61))
* **shared:** la séance résumée porte son updatedat, seul signe d'une retouche du coach ([375834e](https://github.com/Cimavia/cimavia/commit/375834ee12f81ab1bdb9761487e84580f913cfef))
* **shared:** le client retire une invitation en attente par sa route de transition ([1816b50](https://github.com/Cimavia/cimavia/commit/1816b507b7ba93bfd03eb22cc6fff050d4f807e2))
* **shared:** le contrat de dupliquer en variante, titre et dosage seulement ([ed3eee3](https://github.com/Cimavia/cimavia/commit/ed3eee300fa133f7dc3655ec1eaaf40423c5fae6))
* **web:** fermer le panneau ou quitter le cycle demande avant de perdre la séance saisie ([d976817](https://github.com/Cimavia/cimavia/commit/d9768171c5452c75aac353cc332dddea83c48683))
* **web:** garde de sortie qui demande avant de perdre une saisie non enregistrée ([c08b962](https://github.com/Cimavia/cimavia/commit/c08b9625d712f44a2e4a8aa77ce68977c2f4e843))
* **web:** le panneau planifié ajuste le dosage pour l'athlète et rend les marqueurs reçus ([bf67e3d](https://github.com/Cimavia/cimavia/commit/bf67e3dde53adbb7a859e44fdad25371afd9a279))
* **web:** on invite par adresse seulement, et l'athlète sans coach voit où être invité ([b587af2](https://github.com/Cimavia/cimavia/commit/b587af25a8a9db118417a270fdba12d5fc61d6ab))
* **web:** retirer une invitation en attente, armé en deux temps comme le refus ([b9668f5](https://github.com/Cimavia/cimavia/commit/b9668f578d3a2a6c5349dc29d8b3995eb45138b8))


### Corrections

* **api:** 409 sur un cycle diffusé, ni semaine retirée ni cycle supprimé sous l'athlète ([d750dd5](https://github.com/Cimavia/cimavia/commit/d750dd543ed1449a86474eb328fb74af7ec90177))
* **api:** cesser de coacher retire ses invitations en attente, aucune ne lie à un ex-coach ([03b8b5b](https://github.com/Cimavia/cimavia/commit/03b8b5bf1d1fcdaeeb7520bbf328ae83c51f3c54))
* **api:** corps de requête plafonné à 1 mio par écrit, et bornes de [#297](https://github.com/Cimavia/cimavia/issues/297) éprouvées en e2e ([7a5558f](https://github.com/Cimavia/cimavia/commit/7a5558f03716f15c3796bd06c85e1850c40d86b4))
* **api:** le suivi d'un débrief s'écrit en une seule transaction, jamais à moitié ([cac1fc8](https://github.com/Cimavia/cimavia/commit/cac1fc88ca7915ce682b0d3b05d61dee6dad62d1))
* **api:** les invitations en attente d'un compte qui ne coache déjà plus sont retirées ([b4acd8d](https://github.com/Cimavia/cimavia/commit/b4acd8db86f867754fd4c0803267fe5d8b9219a2))
* **api:** plus d'avis de débrief en auto-coaching, qui ouvrait un fil avec soi-même ([993aeee](https://github.com/Cimavia/cimavia/commit/993aeee77e249241b5fa26540017f4c2421f44f8))
* **api:** purger les fils avec soi-même et les interdire par un check, comme coach_athlete ([395e8fb](https://github.com/Cimavia/cimavia/commit/395e8fb4bda94e063be365cea6cb5c20d2b5b647))
* **api:** repousser un rappel déjà poussé le refait partir à sa nouvelle échéance ([40cfe30](https://github.com/Cimavia/cimavia/commit/40cfe3031d23ab035b17d8c5d88624561a7e413c))
* **api:** taille d'un document signée puis confrontée à l'objet reçu, plafond opposable ([5eb4fc5](https://github.com/Cimavia/cimavia/commit/5eb4fc5692fe4389c152a636466352a62b95a256))
* **api:** un avis de débrief ne marque plus le débrief répondu, ce n'est pas une réponse ([944552b](https://github.com/Cimavia/cimavia/commit/944552bccc1611e88fa84ae536b60f06f6c8da23))
* **api:** un report tombé pendant les envois du tick n'est plus estampillé comme poussé ([881b714](https://github.com/Cimavia/cimavia/commit/881b71458ea76561767cf157b3a0083cddda4a85))
* **api:** une consigne ne cite que ses images, et la variante est copiée côté serveur ([1f3bb12](https://github.com/Cimavia/cimavia/commit/1f3bb12f77e7be04e1d7584d3cf717e92c48babd))
* **api:** une image partagée entre exercices n'est purgée qu'avec sa dernière ligne ([1cc7ab6](https://github.com/Cimavia/cimavia/commit/1cc7ab6576a813c0fb6155d69c7d2687a6c7b77b))
* **mobile:** hors-ligne resynchronisé après une retouche de séance ou une passe coupée ([545f5d8](https://github.com/Cimavia/cimavia/commit/545f5d89b309f618925299b6de890e9cccb4d4ce))
* **mobile:** joindre un premier média au débrief ne vide plus le texte en cours d'écriture ([01bcaab](https://github.com/Cimavia/cimavia/commit/01bcaab87d754a874016167273b05dd15dc728d1))
* **mobile:** la carte d'invitation dit l'échec de « rejoindre », sur place faute de toasts ([627006c](https://github.com/Cimavia/cimavia/commit/627006c100bfcb4e6ad1a375aad984b14baddfc0))
* **mobile:** le message ne quitte le champ qu'au succès, et un fil introuvable le dit ([e91701f](https://github.com/Cimavia/cimavia/commit/e91701ff293f660c0f9d6a9ea00ba627aae345ec))
* **mobile:** le texte tapé avant l'arrivée de la séance survit à son chargement ([eca31ac](https://github.com/Cimavia/cimavia/commit/eca31acb23a562554159b1c369720f6c759b9868))
* **mobile:** rejoindre un coach invalide tout le cache, onglet messages compris ([693b7a2](https://github.com/Cimavia/cimavia/commit/693b7a21d29ec430644f87f17b0ddaf70ceffde9))
* **mobile:** séance hors-ligne datée, document rouvert par une url re-signée ([9d08f92](https://github.com/Cimavia/cimavia/commit/9d08f92fc9468992574585a9dc5dff95de4d2622))
* **shared:** 50 exercices par séance, suivi de débrief borné et sans case en double ([f8922a2](https://github.com/Cimavia/cimavia/commit/f8922a2a36d0eb24f2f85e80037f502d12171c76))
* **shared:** au retour d'un envoi, le champ ne perd que le texte parti, pas la suite ([3b11668](https://github.com/Cimavia/cimavia/commit/3b11668cb55ae8e8218d77dc94e200467c9ad957))
* **shared:** la réponse à un débrief rend la promesse de son envoi de texte ([2f8c514](https://github.com/Cimavia/cimavia/commit/2f8c514ef94e1c98a533e27374b558644ae1e7e0))
* **shared:** le brouillon de débrief ne cède au texte rechargé que s'il n'a pas été touché ([b61bebd](https://github.com/Cimavia/cimavia/commit/b61bebdd34fd18c4755f6c3d356bb598b757ea7f))
* **shared:** le suivi envoyé avec un débrief laisse aussi les blocs retirés de l'exercice ([3d3cb0a](https://github.com/Cimavia/cimavia/commit/3d3cb0abebb6adebcec8fe795dcb3bc2f68175f9))
* **shared:** une semaine sur deux mois nomme le mois de son début, l'année si elle change ([44a6c3d](https://github.com/Cimavia/cimavia/commit/44a6c3dd2fbac0e879387661fc8d577953d2ca64))
* **web,mobile:** cesser de coacher prévient que les invitations en attente seront retirées ([2e8aa0f](https://github.com/Cimavia/cimavia/commit/2e8aa0f736625aa1128fc0a4a15ff262814fa92d))
* **web:** « rejoindre » depuis la carte d'invitation dit pourquoi il échoue ([14ee07d](https://github.com/Cimavia/cimavia/commit/14ee07d0edec0c1c5a23d5f99f2fb6d86fdde777))
* **web:** créer l'exercice manquant enregistre d'abord la séance au lieu de la jeter ([1cb8f88](https://github.com/Cimavia/cimavia/commit/1cb8f883d53930cd98dce6c000c950cae1970abe))
* **web:** diffuser fermé sur une saisie d'en-tête ou de facturation non enregistrée ([8b31601](https://github.com/Cimavia/cimavia/commit/8b316017e232d406dfbb424a61920d233fa2d2d9))
* **web:** dupliquer en variante passe par le serveur, qui garde les images de consigne ([ca1da4c](https://github.com/Cimavia/cimavia/commit/ca1da4ca75bbe118cb3fb1a7c2f479d8ab1c50fe))
* **web:** joindre un premier média au débrief ne vide plus le texte en cours d'écriture ([536eb6b](https://github.com/Cimavia/cimavia/commit/536eb6bab947c55ef71916a70705f9c22e165984))
* **web:** l'exercice créé depuis une séance y ramène, enregistré ou annulé ([76385e3](https://github.com/Cimavia/cimavia/commit/76385e3a78d07e902c774f8d551080cb4a591382))
* **web:** l'exercice ne s'enregistre plus sur une saisie refusée, et sa sortie la retient ([87160b2](https://github.com/Cimavia/cimavia/commit/87160b28d08249ab4599681f77970baa796cc7bf))
* **web:** la facturation garde le montant tapé quand un justificatif relit la facture ([cb6f272](https://github.com/Cimavia/cimavia/commit/cb6f2726e3cdaf8e4ceccc8277dab7e66f0fc366))
* **web:** la séance ajoute à son retour l'exercice créé depuis elle ([468da39](https://github.com/Cimavia/cimavia/commit/468da39d2def5cc62e8348033ad6c1c9e442e7e2))
* **web:** la séance ne s'enregistre plus sur une saisie refusée, même avant de la quitter ([4f07004](https://github.com/Cimavia/cimavia/commit/4f070042a60570ed73bd4bddcaa961acd0c78605))
* **web:** le constructeur d'exercice demande avant de perdre une saisie non enregistrée ([10b32ae](https://github.com/Cimavia/cimavia/commit/10b32ae8e00bb95dc8e1fb4c575a4f6577aabb2f))
* **web:** le constructeur de cycle demande avant de perdre un en-tête ou une facturation ([4f1ef66](https://github.com/Cimavia/cimavia/commit/4f1ef66f27395d6d0ba527cecaeba3de5944c338))
* **web:** le constructeur de séance demande avant de perdre une saisie non enregistrée ([9b008f2](https://github.com/Cimavia/cimavia/commit/9b008f2cfd9f23a857c7823bc709996a864e34c2))
* **web:** le message ne quitte le champ qu'au succès, et sans fil la barre reste fermée ([6aab045](https://github.com/Cimavia/cimavia/commit/6aab04543ce569b2225aa6640575046ef59b8b87))
* **web:** se déconnecter ou changer de compte demande avant d'agir, pas une fois parti ([44b4389](https://github.com/Cimavia/cimavia/commit/44b4389206d161ecc9459bc2d59f3898785b680d))
* **web:** suppression de semaine grisée sur un cycle diffusé, avec sa raison ([d3aabd7](https://github.com/Cimavia/cimavia/commit/d3aabd74efc096494bdc9fbfd6281d5b0152448c))
* **web:** une cellule refusée se voit et se dit, et un champ refusé se déclare à l'écran ([f2cd901](https://github.com/Cimavia/cimavia/commit/f2cd90115efb31fc3efd63e4aaaaafafaac7a25f))


### Performance

* **api:** une séance ne parse qu'une fois les blocs de chaque exercice qu'elle cite ([c1530f5](https://github.com/Cimavia/cimavia/commit/c1530f5d80a7173ae0d64c5b243c6676971b0df4))


### Technique

* **api:** chaque exercice du brouillon porte ses marqueurs reçus, sans drapeau ([b11746d](https://github.com/Cimavia/cimavia/commit/b11746d366eeefaaddd88c43da6947d29f9e552f))
* **api:** l'invitation d'une autre adresse se détecte par chaînage optionnel ([7749279](https://github.com/Cimavia/cimavia/commit/774927967440a7521aa7e6269fc777ae16ecc5cc))
* **shared:** l'acceptation d'invitation partagée, ses deux copies avaient divergé ([81f1856](https://github.com/Cimavia/cimavia/commit/81f1856e4d9076a1f571415e3a3ffb26419a5993))
* **shared:** un seul parcours transforme le bloc visé, couvert sur plusieurs blocs ([38c1684](https://github.com/Cimavia/cimavia/commit/38c168443a6e7f121275d4456e551d62ba6528c1))
* **web:** le dosage d'un exercice sort de la carte, ses marqueurs suivent le niveau ([ab3ab70](https://github.com/Cimavia/cimavia/commit/ab3ab702de01bb1b8566095672fefa6ba6fccf52))
* **web:** seul le panneau planifié s'en sert, ses trois modules passent dans plan ([6731269](https://github.com/Cimavia/cimavia/commit/6731269eb83ed4d603a1aa9a7cea32dc36d4798d))

## [1.11.0](https://github.com/Cimavia/cimavia/compare/v1.10.0...v1.11.0) (2026-10-03)


### Fonctionnalités

* **mobile:** déplacer une note vocale garde sa lecture ou sa pause, même après un 403 ([89c72d4](https://github.com/Cimavia/cimavia/commit/89c72d49950b69412611a95b751b9046eba4e766))
* **mobile:** les notes vocales d'un débrief, de ses réponses et d'un fil s'enchaînent ([4eee5f1](https://github.com/Cimavia/cimavia/commit/4eee5f15d6b8b17c1b287fd27621845a5a774b88))
* **mobile:** un curseur audio qu'on tape ou glisse sans voler le défilement de la liste ([1e41166](https://github.com/Cimavia/cimavia/commit/1e41166b3ca1c5586d75cdd7224664ca76bd722e))
* **shared:** fin des cotations à dupliquer, celle du catalogue passe en spécifique ([bec626c](https://github.com/Cimavia/cimavia/commit/bec626cbcf48cc73e28561df582abbffcad13b8c))
* **shared:** note vocale suivante et note unique, une règle pour les deux apps ([aaf5f3e](https://github.com/Cimavia/cimavia/commit/aaf5f3e1d03c769ae0c98ce2c80f474034cc7092))
* **web:** les notes vocales d'un débrief, de ses réponses et d'un fil s'enchaînent ([612ea09](https://github.com/Cimavia/cimavia/commit/612ea0947752fca5aeea1fba3951abe9bada3954))


### Corrections

* **mobile:** une note vocale lancée coupe celle qui joue, et part si la liste le demande ([bce1aa8](https://github.com/Cimavia/cimavia/commit/bce1aa822f4421da1caa262d1f83222e3bcc4e8a))
* **web:** une note vocale lancée coupe celle qui joue, et démarre si la liste le demande ([36a8f3b](https://github.com/Cimavia/cimavia/commit/36a8f3b448d5f429666e277eeb8a3d3522589f2b))


### Technique

* **web:** les familles du sélecteur suivent leur ordre déclaré, plus le catalogue ([b7ef459](https://github.com/Cimavia/cimavia/commit/b7ef459c20f6a21cf9df08f953f5f7a2891de469))

## [1.10.0](https://github.com/Cimavia/cimavia/compare/v1.9.1...v1.10.0) (2026-10-02)


### Fonctionnalités

* **api:** un push à chaque envoi sur un débrief déposé, un média seul le rend à relire ([11464c7](https://github.com/Cimavia/cimavia/commit/11464c7a4b5ad78b848ce6f5da031003e744856e))
* **mobile:** la séance regroupe les séries qui reprennent la même ligne sous une plage ([7d507b3](https://github.com/Cimavia/cimavia/commit/7d507b31f505c1805dc430cb4f3e936533410b62))
* **mobile:** la suite d'un lot de médias ne pousse pas, une sélection fait un seul push ([6f7d0ea](https://github.com/Cimavia/cimavia/commit/6f7d0ea593cccb41e27fe1d8ecccc6dab258cf86))
* **shared:** un drapeau de suite de lot, pour qu'une sélection ne pousse qu'une fois ([d8199b6](https://github.com/Cimavia/cimavia/commit/d8199b6e0956f29ac61c78319ded8dff00c11f50))
* **shared:** une série sans ligne reprend la dernière, fantômes et plages en découlent ([5b226d6](https://github.com/Cimavia/cimavia/commit/5b226d6694a928db8255cd8b74e732449267b759))
* **web:** l'aperçu regroupe les séries qui reprennent la même ligne sous une plage ([2ec3ac3](https://github.com/Cimavia/cimavia/commit/2ec3ac35ceb886d21690d42d4a2806bdaf0d31b8))
* **web:** la grille d'une séries montre une ligne par série, les manquantes en fantômes ([389943a](https://github.com/Cimavia/cimavia/commit/389943ad4b0af023865be6e3c68123456d74c978))
* **web:** la suite d'un lot de médias ne pousse pas, une sélection fait un seul push ([8081761](https://github.com/Cimavia/cimavia/commit/808176121ba98c83abb5eea839f83a019ed3496a))


### Corrections

* **api:** un push par message, et l'avis de débrief non lu n'éteint plus la série ([66208d5](https://github.com/Cimavia/cimavia/commit/66208d57a35b005fb47755ea86c1417737729a45))
* **mobile:** l'emom d'une minute dit chaque minute, le repos du circuit comme en séries ([052af8c](https://github.com/Cimavia/cimavia/commit/052af8c0039adc462157f56e51b4d9945fea621d))
* **mobile:** l'exemple de note de rappel commence par ex., comme sur le web ([7b29c1a](https://github.com/Cimavia/cimavia/commit/7b29c1a3aecab5241c83f83af61097c137689dda))
* **shared:** l'emom d'une minute dit chaque minute, plutôt que toutes les 1' ([f32b61f](https://github.com/Cimavia/cimavia/commit/f32b61f8d9436a749dceb7e207d8e8123256ba0c))
* **web:** le bouton d'en-tête juge le lundi qui sera enregistré, plus le jour encore saisi ([18b7599](https://github.com/Cimavia/cimavia/commit/18b7599fcad0dbe9a0e25edd6fd4ba3fa0f46533))
* **web:** les durées suivent l'écriture 2'30, jusqu'au message d'erreur du champ ([fe8169b](https://github.com/Cimavia/cimavia/commit/fe8169b91dc7bb88abd588eb72b159c599962cc3))
* **web:** un exemple de champ vide commence par ex., le repos des séries dit entre séries ([4c84827](https://github.com/Cimavia/cimavia/commit/4c84827ea3ddc84ddb20e54c0036b5efe9fe6767))


### Technique

* **api:** les gardes déjà tenues en amont cèdent la place au type ou à required ([2f98748](https://github.com/Cimavia/cimavia/commit/2f987483ae289baeb962d2baa43646e280e813bb))
* **api:** nom ou ligne garantis par une fk lus par required, plus par une garde ([c3ca3b9](https://github.com/Cimavia/cimavia/commit/c3ca3b9e6c7eee769e404e83d04e58d4ac426e38))
* **mobile:** gardes mortes retirées, atterrissage garanti, deux branches vivantes ([dea0105](https://github.com/Cimavia/cimavia/commit/dea0105873ce06438addf07d22057e3a80f12280))
* **shared:** dosage, parts d'upload et grille sans les gardes que le type rend mortes ([ad36b9f](https://github.com/Cimavia/cimavia/commit/ad36b9f91e346d318627f8bcdf7469101aea4173))
* **shared:** initiales, médias et suivi sans repli, le web lit ses noms de fichier ([cd241df](https://github.com/Cimavia/cimavia/commit/cd241dfedad549f7209a5c91855a1dfba4b00301))
* **shared:** un cycle élu est toujours situable, et les écrans cessent d'en douter ([493ce1d](https://github.com/Cimavia/cimavia/commit/493ce1de39b3c20bcb9413ea5107f2f8af6ad4c0))
* **shared:** un invariant violé lève par une fonction unique et testée ([fc2e14d](https://github.com/Cimavia/cimavia/commit/fc2e14df4158760e2856029ec5b243e6837afc44))
* **shared:** une durée en nombre se formate toujours, sans repli mort chez l'appelant ([8196553](https://github.com/Cimavia/cimavia/commit/81965532facae8a3fecf7b99aec4d519171e2385))
* **shared:** une ligne de facturation a toujours une facture, sa devise sans repli ([acc9485](https://github.com/Cimavia/cimavia/commit/acc9485a91a871edab370d3ce47521cce4953b1a))
* **web:** hors bibliothèque, gardes mortes retirées, le nom du coach absent testé ([3833275](https://github.com/Cimavia/cimavia/commit/383327564a7f4abd9bd4e3c24b604bd1742c754e))
* **web:** la bibliothèque perd ses gardes de boutons fermés et ses replis morts ([d011ef6](https://github.com/Cimavia/cimavia/commit/d011ef6a5ebce3e98bdfae64bd89ed8016092e84))
* **web:** les exemples de saisie ne supposent plus l'escalade, tout coach s'y retrouve ([fad612c](https://github.com/Cimavia/cimavia/commit/fad612c7b6fa677a5f62b95408e7116b31168de9))

## [1.9.1](https://github.com/Cimavia/cimavia/compare/v1.9.0...v1.9.1) (2026-10-01)


### Corrections

* **mobile:** attendre le déplacement de la vignette vidéo avant d'en … ([cd13687](https://github.com/Cimavia/cimavia/commit/cd13687ecdf1adca751d0e35dbed8d4c0492761e))
* **mobile:** attendre le déplacement de la vignette vidéo avant d'en rendre l'uri ([deb7656](https://github.com/Cimavia/cimavia/commit/deb7656100b7c0bfe24194119d5e719158cc56d6))


### Technique

* **api:** chaînage optionnel, string raw et async inutiles, même comportement ([05cb8da](https://github.com/Cimavia/cimavia/commit/05cb8dacca5706d66f4abb4350ecbcb8b8a6042a))
* **mobile:** icône d'onglet hors de app, props en lecture seule, promesses marquées ([04dc0d7](https://github.com/Cimavia/cimavia/commit/04dc0d75b249e7d53d32a0275d7afa0723ff3463))
* **shared:** barre finale retirée sans regex, une copie pour les mailers et le mobile ([0310e29](https://github.com/Cimavia/cimavia/commit/0310e2945ffa66264b0b9fb522393c577fcc2d36))
* **shared:** bascule optimiste des réglages e-mail commune, le toast reste au web ([35510de](https://github.com/Cimavia/cimavia/commit/35510deaa92f05ecfdfd6f19468a7706d10939a3))
* **shared:** coches, tours et dosage d'une case lus une fois au lieu de quatre ([bf7664f](https://github.com/Cimavia/cimavia/commit/bf7664f943b7c1079afb633f8d7a3960c98bdb65))
* **shared:** hooks (moi) composés dans shared, chaque app injecte sa session ([82062db](https://github.com/Cimavia/cimavia/commit/82062db452ab8f3c1e31e5ab41d7364137d3b677))
* **shared:** la règle du libellé (moi) écrite une fois, chaque app lit sa session ([170059f](https://github.com/Cimavia/cimavia/commit/170059fb46fff41fd098f059a1f00ff4954a044d))
* **shared:** les gestes du pied de facture décidés une fois pour le web et le mobile ([eea9e2c](https://github.com/Cimavia/cimavia/commit/eea9e2c49d9e71bc8451fb108abe71e490b160f8))
* **shared:** set, réexport direct, séparateur et objet vide, alertes sonar levées ([5c2879f](https://github.com/Cimavia/cimavia/commit/5c2879fa2b1dbc068bd524a541ec1e3b60fe2320))
* **sonar:** écarts justifiés pour l'await en boucle, la clé par index et l'autofocus ([cd74f0f](https://github.com/Cimavia/cimavia/commit/cd74f0ff879ebe15587c30b62cdb011b0be697c5))
* **web:** barre de progression en progress natif, peinte sur les tokens partout ([3ffc463](https://github.com/Cimavia/cimavia/commit/3ffc463e3deb36619eb44eac7b411bfaa61e32d7))
* **web:** props en lecture seule, imports fusionnés, ternaire et calcul sortis ([8bff35d](https://github.com/Cimavia/cimavia/commit/8bff35ddd3239d826790bc72e7b7678fcd9cddd9))
* **web:** top-level await au démarrage, un chunk en échec reste sur l'écran de crash ([da65922](https://github.com/Cimavia/cimavia/commit/da65922f19fc32b944147339b4e0d6993fa3c7df))
* **web:** un pied de pagination commun aux historiques, les colonnes restent à chacun ([a33381e](https://github.com/Cimavia/cimavia/commit/a33381eed490d600cb97bb98a8134b12b0e015fa))

## [1.9.0](https://github.com/Cimavia/cimavia/compare/v1.8.3...v1.9.0) (2026-09-30)


### Fonctionnalités

* **mobile:** lire la vidéo en plein écran dans l'app et la reprendre si son url expire ([2f0ce63](https://github.com/Cimavia/cimavia/commit/2f0ce636c4a39e1f29feccc19d4f283afd1011ad))
* **mobile:** montrer la vignette de la vidéo dans la galerie du débrief et dans la bulle ([9346957](https://github.com/Cimavia/cimavia/commit/9346957f8f90d412f9b627c556d1890a9e888474))
* **mobile:** tirer sur l'appareil la vignette d'une vidéo, purgée au changement de compte ([9bc8ea6](https://github.com/Cimavia/cimavia/commit/9bc8ea6f7b3370ff515dc87a85fe9135c2b068ff))
* **mobile:** traduire les permissions ios depuis le catalogue i18next, repli en français ([27abbd4](https://github.com/Cimavia/cimavia/commit/27abbd4c4642933bf1fb09ebff01c0a2f46a7b72))
* **shared:** restreindre le suivi d'un débrief aux exercices encore dans la séance ([39a872a](https://github.com/Cimavia/cimavia/commit/39a872ab90f0b28e20b9558895371b970df5fa23))


### Corrections

* **api:** l'édition d'une séance planifiée garde ses lignes au lieu de les recréer ([8be1653](https://github.com/Cimavia/cimavia/commit/8be16532dfebbb7a99910b450821f8994e4b4c2d))
* **api:** le débrief refuse en 400 un exercice absent de la séance au lieu de l'ignorer ([ca69e54](https://github.com/Cimavia/cimavia/commit/ca69e542f24967787ca9256ca5368807dee209f7))
* **api:** payer ou annuler une facture clôt son rappel en retard, dans la même transaction ([c4f5be5](https://github.com/Cimavia/cimavia/commit/c4f5be57da164210658bb507fea9f92c80e4aef7))
* **mobile:** aligner reanimated et worklets sur le sdk 56, pairs impl… ([c25573e](https://github.com/Cimavia/cimavia/commit/c25573e142d1680e543efb0415b0eaa00e246d09))
* **mobile:** aligner reanimated et worklets sur le sdk 56, pairs implicites non choisis ([570f703](https://github.com/Cimavia/cimavia/commit/570f703460ab18611e4744ddd0b3051c4719c586))
* **mobile:** chaque coche part de la précédente, le rattrapage ne perd plus de séries ([cbf0ca2](https://github.com/Cimavia/cimavia/commit/cbf0ca203af028f16ffc8da2abad4954e9d2fdb6))
* **mobile:** le cache de séance prend le suivi envoyé, l'ancien décompte ne revient plus ([64fb28a](https://github.com/Cimavia/cimavia/commit/64fb28a579adea6db4a720ee007e43e7f34ab7c2))
* **mobile:** le débrief écarte le suivi d'un exercice retiré et relit la séance sur un 400 ([ceab943](https://github.com/Cimavia/cimavia/commit/ceab943f32fd8e4a096c1187bc520c8150c09708))
* **mobile:** retirer la permission face id que l'app ne demande jamais ([de70b4e](https://github.com/Cimavia/cimavia/commit/de70b4ec4147419b80baf3b7dc9ac0516e92c3ef))
* **mobile:** un seul suivi local par séance, partagé par la séance et son débrief ([af84a59](https://github.com/Cimavia/cimavia/commit/af84a593bc8ff1b18fb85516dad552b029fd4470))
* **mobile:** une coche posée pendant l'envoi du débrief reste en local, plus effacée ([f652d27](https://github.com/Cimavia/cimavia/commit/f652d2792046a2f96cefc18dfc84976fa7743c69))
* **web:** la confirmation de rechargement ne promet plus de perte quand rien n'est ajusté ([b7b3adb](https://github.com/Cimavia/cimavia/commit/b7b3adb1ad4170978039ca98aa1c6c46c68c0a77))
* **web:** le cache de séance prend le suivi envoyé, l'ancien décompte ne revient plus ([6acbe03](https://github.com/Cimavia/cimavia/commit/6acbe03bce5d260af7c56e9b450f848aa045ff47))
* **web:** le débrief n'envoie plus le suivi d'un exercice retiré par le coach ([bf24f07](https://github.com/Cimavia/cimavia/commit/bf24f0760406762e4efe101460c6897e0fcb956d))
* **web:** recharger un exercice ne reprend plus que sa ligne, pas les modifs des autres ([2eaa89c](https://github.com/Cimavia/cimavia/commit/2eaa89c94294762fab63e2cdea3f1c88a260d1ac))
* **web:** un échec après la création d'un exercice ne le recrée plus au réessai ([e652adc](https://github.com/Cimavia/cimavia/commit/e652adc157268aaf295d34e1cf079d7db3b3579f))
* **web:** un lien de pièce jointe invalide est refusé dès l'ajout, pas à l'enregistrement ([7180ea4](https://github.com/Cimavia/cimavia/commit/7180ea469c75562b56fda8a79c7b35bb01859077))
* **web:** un refus du débrief relit la séance, l'envoi suivant passe sans attendre ([e227376](https://github.com/Cimavia/cimavia/commit/e2273764e2f56b9a6d0a70c81d5af2c3b9fa59b3))
* **web:** une coche posée pendant l'envoi du débrief reste en local, plus effacée ([51e9f4b](https://github.com/Cimavia/cimavia/commit/51e9f4b1e35674c3a10c11ca25a0077cf8f12010))
* **web:** une image de consigne déjà envoyée n'est plus renvoyée au réessai ([9ed4c17](https://github.com/Cimavia/cimavia/commit/9ed4c177890cddc37d0a5cd10be0a53cb88e5533))


### Technique

* **deps:** bump dbeaver/cloudbeaver ([ac11e54](https://github.com/Cimavia/cimavia/commit/ac11e54fedbd051f44eab80b0a4cda07daf8c27a))
* **deps:** bump dbeaver/cloudbeaver from 26.2.0 to 26.2.1 in /deploy/preview in the docker-compose group across 1 directory ([ace3fc6](https://github.com/Cimavia/cimavia/commit/ace3fc65df493da67787ff889b32a57d15f921c7))
* **mobile:** ajouter expo-video à la version du sdk 56, mocké dans le harnais de test ([3b2811e](https://github.com/Cimavia/cimavia/commit/3b2811ef4bf5378baa0f5559480b92c24ac44ef8))
* **mobile:** aligner expo sur le sdk 56, dom-webview et metro-runtime déclarés ([fbea317](https://github.com/Cimavia/cimavia/commit/fbea3172c7123e0dc770cb3da3459bdd5dca428b))
* **shared:** deux alertes sonar levées dans le suivi de séance, même comportement ([e099115](https://github.com/Cimavia/cimavia/commit/e09911513a10c4844ac2676f402b475f596e9606))
* **shared:** typecheck la config vitest, où all traînait morte, et mesurer type/ ([12aac85](https://github.com/Cimavia/cimavia/commit/12aac85bf248852a561a680b28a6869766723e4c))
* **shared:** un seul enregistrement du débrief pour web et mobile, déjà divergents ([ea725c2](https://github.com/Cimavia/cimavia/commit/ea725c26fc0a6856797791c3e326b4397bb2baec))
* **shared:** une seule fonction écrit le suivi envoyé dans la séance en cache ([719af5d](https://github.com/Cimavia/cimavia/commit/719af5d3ec0840ec693d27f6a833cb96c5a7b061))
* **sonar:** poser la jumelle du baril de @cmv/shared, exclu du seul côté vitest ([6688139](https://github.com/Cimavia/cimavia/commit/66881393d30e6bc8636cf3dc684366c2b45ca3e7))

## [1.8.3](https://github.com/Cimavia/cimavia/compare/v1.8.2...v1.8.3) (2026-09-28)


### Corrections

* **api:** la diffusion refuse un justificatif préparé pour un autre athlète que la facture ([e277a78](https://github.com/Cimavia/cimavia/commit/e277a784323ff552236610bb56a8e0280d709564))
* **api:** un justificatif joint bloque la réaffectation du brouillon, il nomme son athlète ([d366289](https://github.com/Cimavia/cimavia/commit/d3662899792f321038291610d68b2fcf639d70d8))
* **web:** un justificatif joint ferme le sélecteur d'athlète, et la raison s'écrit dessous ([14246d1](https://github.com/Cimavia/cimavia/commit/14246d190f8c41b31892225173f307319296968a))

## [1.8.2](https://github.com/Cimavia/cimavia/compare/v1.8.1...v1.8.2) (2026-09-27)


### Technique

* sonar dit pourquoi le tag et le digest d'une image de base changent toujours ensemble ([31f4bf9](https://github.com/Cimavia/cimavia/commit/31f4bf9e02a8aaedaeed40242521674afbc338f3))

## [1.8.1](https://github.com/Cimavia/cimavia/compare/v1.8.0...v1.8.1) (2026-09-27)


### Corrections

* **api:** une séance débriefée refuse la suppression, la cascade effaçait le débrief ([e9381a1](https://github.com/Cimavia/cimavia/commit/e9381a1fbc0dc328087d99178dda34e016ef6307))
* **web:** l'étage de build installe les certificats racine, sentry-cli joint enfin sentry ([6ba7344](https://github.com/Cimavia/cimavia/commit/6ba73448697f48f8a302800866e57363151a04f5))
* **web:** la raison d'une suppression fermée s'affiche, le bouton désactivé la masquait ([7917d28](https://github.com/Cimavia/cimavia/commit/7917d28fa708ced67e392de27cc6dc852c6e249b))
* **web:** la raison d'une suppression fermée s'affiche, le bouton désactivé la masquait ([b4407b4](https://github.com/Cimavia/cimavia/commit/b4407b4be092bb52cd301b618cc0f13c502b2a86))
* **web:** un cycle diffusé dit au survol pourquoi sa suppression est fermée ([e65f8d0](https://github.com/Cimavia/cimavia/commit/e65f8d0d285019ac7703bbfa236d81ad44ba702f))
* **web:** un téléversement sentry qui échoue fait échouer le build au lieu de passer vert ([545ffce](https://github.com/Cimavia/cimavia/commit/545ffce5e8d97c084a8feec989c59bd296e246e8))
* **web:** une séance débriefée grise sa suppression, et un retrait diffusé s'annonce ([8666c7c](https://github.com/Cimavia/cimavia/commit/8666c7cd15ce144c6a19bf3a9cd730c181475a56))


### Technique

* le miroir pagine sa recherche d'issue, au-delà de 100 ouvertes il en créait un doublon ([749a130](https://github.com/Cimavia/cimavia/commit/749a130812d3163956824649d0f1c25f1b275794))
* pnpm-version.yml signale chaque lundi un pnpm plus récent dans la même majeure ([73872ce](https://github.com/Cimavia/cimavia/commit/73872cecd29a3c7f23b561c8c141e3255dbbf64b))

## [1.8.0](https://github.com/Cimavia/cimavia/compare/v1.7.1...v1.8.0) (2026-09-27)


### Fonctionnalités

* **web:** url de l'api et tier lus dans config.js au démarrage, sans repli sur localhost ([98981b4](https://github.com/Cimavia/cimavia/commit/98981b40f8d8e1cdc0acacd80fc91f5eeecb74d1))


### Corrections

* **mobile:** marquer lu chaque nouvel entrant, un second restait non lu et coupait le push ([cfd407d](https://github.com/Cimavia/cimavia/commit/cfd407d5755b04521e512a682f603387ca6e18c7))
* **shared:** marquer lu par id du dernier entrant non lu, et retenter après un échec ([42fb1b6](https://github.com/Cimavia/cimavia/commit/42fb1b6e58bf2e56eab4654a10d721bacea3a560))
* **web:** marquer lu chaque nouvel entrant, un second restait non lu et coupait le push ([e481bf2](https://github.com/Cimavia/cimavia/commit/e481bf2f9413fc8664d5b8e245154bc2cf2b6def))


### Technique

* **deploy:** le nas passe sa config au web et attend qu'il soit sain, comme l'api ([d4ad7b1](https://github.com/Cimavia/cimavia/commit/d4ad7b11c30364ea9c4ca41b7d03f6f72c4798cd))
* détection du commit de bump extraite en action, pour que l'api et le web la partagent ([bb2b260](https://github.com/Cimavia/cimavia/commit/bb2b26063904ac975c8f928238dd9b5368481d7a))
* l'image web se construit une fois par commit de main, et démarre avant son tag ([a2013df](https://github.com/Cimavia/cimavia/commit/a2013df8071db28320913f5bdb1c24239f647af7))
* la promotion retague l'image web de la version au lieu de la reconstruire pour preview ([325d36f](https://github.com/Cimavia/cimavia/commit/325d36fe2953ba78e1deb5cc5887b7b143102f32))
* **web:** nginx sert config.js depuis l'environnement, l'image ne fige plus le tier ([6c56b26](https://github.com/Cimavia/cimavia/commit/6c56b26ee974cff9c925bfe314c7cbe6e70232fe))

## [1.7.1](https://github.com/Cimavia/cimavia/compare/v1.7.0...v1.7.1) (2026-09-27)


### Corrections

* **shared:** refuser au démarrage les secrets courts, l'auth en http et le push sans jeton ([a565db0](https://github.com/Cimavia/cimavia/commit/a565db00ae6fed1c59553bd74e2a6c0855a26a2f))


### Technique

* donner un jeton expo factice au smoke de l'image, exigé désormais en preview ([0164d80](https://github.com/Cimavia/cimavia/commit/0164d8019caec53e64bd94f9ca5b780440fe7900))
* sonar ignore la règle tag ou digest des dockerfiles, qui contredit l'épinglage de [#379](https://github.com/Cimavia/cimavia/issues/379) ([78a8cd6](https://github.com/Cimavia/cimavia/commit/78a8cd64654ddbf8cba7545b3d945903e6cd8ebb))

## [1.7.0](https://github.com/Cimavia/cimavia/compare/v1.6.2...v1.7.0) (2026-09-27)


### Fonctionnalités

* **shared:** lire un décimal à la virgule ou au point, l'écrire dans la langue du lecteur ([34c0fe6](https://github.com/Cimavia/cimavia/commit/34c0fe6c48fbf01ac3a6e8002a04d0f3b2c9acb3))
* **shared:** une seule liste des secrets d'url, pour le web et bientôt pour l'api ([0618c5e](https://github.com/Cimavia/cimavia/commit/0618c5e9aff0144b95ce5daf265f589b34d1cdad))


### Corrections

* **api:** les journaux ne gardent que id, méthode, url blanchie et statut, aucun en-tête ([70e2014](https://github.com/Cimavia/cimavia/commit/70e201443cc4785a9fb90db3df6986f637e7dfc6))
* **api:** sentry ne lit plus le corps et retire cookies, en-têtes secrets et jetons d'url ([bbb9f1b](https://github.com/Cimavia/cimavia/commit/bbb9f1b3fb98f7e172908dedcc5c7e1d9465ad49))
* écrire les valeurs de dosage dans la langue du lecteur, 12,5 kg et non 12.5 kg ([440a383](https://github.com/Cimavia/cimavia/commit/440a38375b4427112d04e4c26244ce37e2146672))
* saisie décimale dans la grille de dosage ([#298](https://github.com/Cimavia/cimavia/issues/298) · [#299](https://github.com/Cimavia/cimavia/issues/299) · [#332](https://github.com/Cimavia/cimavia/issues/332)) ([1cdbf72](https://github.com/Cimavia/cimavia/commit/1cdbf723aab79a53c023d3832fc59fcd6096c700))
* **shared:** arrondir la progression régulière, un pas de 0,1 donnait 0,30000000000000004 ([743620a](https://github.com/Cimavia/cimavia/commit/743620ac3acb44fdd314bb13eccf037fd9064fd5))
* **web:** accepter un pas décimal dans la progression régulière au lieu de le tronquer ([314bc36](https://github.com/Cimavia/cimavia/commit/314bc36416dd50d19b8fc266013917b8881bce0e))
* **web:** garder la virgule à la frappe, et la valeur tapée quand entrée ajoute une ligne ([8e25a57](https://github.com/Cimavia/cimavia/commit/8e25a5711bb0ade6acda1acd18ba9de8a896f772))


### Technique

* codeql trié, l'alerte du contrôle i18n corrigée et le default setup retenu ([c2880dc](https://github.com/Cimavia/cimavia/commit/c2880dcf3e33ad4d9845757b83256c001a31e49d))
* dependabot ne propose plus les majeures de node, qui avancent à l… ([01557de](https://github.com/Cimavia/cimavia/commit/01557ded82e5e234ec20369301568dd093296997))
* dependabot ne propose plus les majeures de node, qui avancent à la main vers une lts ([cea6488](https://github.com/Cimavia/cimavia/commit/cea64889c522bfc74c1ab2f700cd16fe0d3f0b3d))
* le contrôle i18n liste ses fichiers en node, plus de find lancé par un shell ([7312811](https://github.com/Cimavia/cimavia/commit/7312811ac3a94f738330159ed0ad5142f802ff9e))

## [1.6.2](https://github.com/Cimavia/cimavia/compare/v1.6.1...v1.6.2) (2026-09-27)


### Corrections

* **api:** l'image de l'api n'embarque plus npm, corepack ni yarn, 18 failles de moins ([1f166d9](https://github.com/Cimavia/cimavia/commit/1f166d909b585617b04bfbf547d62cea2158177c))
* **web:** nginx tourne sans root sur le port 8080, image web passée sur nginx-unprivileged ([7f70802](https://github.com/Cimavia/cimavia/commit/7f708027e3c77f605f50854148e39eafe5efe2c7))
* **web:** utilisateur 101 explicite dans le dockerfile, trivy config n'y voit plus de root ([e839f67](https://github.com/Cimavia/cimavia/commit/e839f6720b4d8a2d2d55768ea80eedcd58a21a0c))


### Technique

* bump the actions group across 2 directories with 10 updates ([3e7c4cb](https://github.com/Cimavia/cimavia/commit/3e7c4cbe18a260f9992ee89c2961c00580d2f5c1))
* dependabot suit npm, docker et les composes, majeures à part ; builds bornés à 15 min ([c2bc8ea](https://github.com/Cimavia/cimavia/commit/c2bc8ea62bf2b0ed39d4f29c610427ef6371c889))
* images tirées épinglées par digest, un tag reconstruit ne change plus rien en douce ([8a055c5](https://github.com/Cimavia/cimavia/commit/8a055c59166d3f53bff19e0526436dcb270f9010))
* les derniers restes du nom dev du tier preview partent, repli deploy/dev compris ([c97fe00](https://github.com/Cimavia/cimavia/commit/c97fe00fd9158e4e13316853138b65b798daa894))
* nom fixe pour le job matriciel de trivy, un job sauté affichait l'expression brute ([71d7810](https://github.com/Cimavia/cimavia/commit/71d78107a8932d52af75aea1ef10dda1a781cd83))
* trivy scanne images et dockerfiles sans jamais croiser de jeton, en alerte seulement ([c332b8d](https://github.com/Cimavia/cimavia/commit/c332b8df41eef53f4450b343906ae8b5457c37b5))

## [1.6.1](https://github.com/Cimavia/cimavia/compare/v1.6.0...v1.6.1) (2026-09-26)


### Technique

* l'image de l'api démarre sur une base jetable avant de recevoir son numéro de version ([ab8aff1](https://github.com/Cimavia/cimavia/commit/ab8aff1096a71484f0f6d85c32f3c4270dd7ad7b))
* le smoke lit les identifiants de sa base jetable dans le compose, sans les recopier ([d0506e9](https://github.com/Cimavia/cimavia/commit/d0506e90620c12378ca2b775b7abb5a9ecab034d))
* les builds de production des trois apps tournent sur chaque pr, filtrés par app ([71e9f9c](https://github.com/Cimavia/cimavia/commit/71e9f9c0b7ab29b96bde52ac5bf65f3647fbe60b))
* un scope de cache par image, l'api et le web n'effacent plus l'index l'un de l'autre ([6772531](https://github.com/Cimavia/cimavia/commit/67725317ad17aa8a545709091274f3ea9c2dcc98))

## [1.6.0](https://github.com/Cimavia/cimavia/compare/v1.5.9...v1.6.0) (2026-09-26)


### Fonctionnalités

* **shared:** un helper qui reconnaît le 401 d'une session perdue, commun au web et au mobile ([607874e](https://github.com/Cimavia/cimavia/commit/607874e6a941f5858a730c1f57a56d33632884b7))
* **web:** reconnexion sur place quand la session tombe, sans démonter l'écran ni perdre la saisie ([c60db5b](https://github.com/Cimavia/cimavia/commit/c60db5b5105852d2879cdb54438ac45499e529ab))


### Corrections

* **api:** ouvrir sa propre fiche en auto-coaching, qui répondait 404 faute de relation ([e951396](https://github.com/Cimavia/cimavia/commit/e951396dca862cb1a81f8c0d736eb4bcbce288a7))
* **api:** une fiche par couple coach-athlète, la fiche perso heurtait celle du coach ([73fcda3](https://github.com/Cimavia/cimavia/commit/73fcda37bf03d51d93348565d6c59eec61ee4993))
* **web:** fiche athlète éditable une fois reçue, un échec de lecture ne l'écrase plus ([fe89eba](https://github.com/Cimavia/cimavia/commit/fe89eba57c8b17a640e74d4c88d887c9297e3b08))
* **web:** la garde emporte la page demandée jusqu'à la connexion et ne piège plus le bouton retour ([7c9ecc9](https://github.com/Cimavia/cimavia/commit/7c9ecc915a8853839e701afdc6d4499b118818f9))
* **web:** la reconnexion devient un vrai dialog, et les remarques sonar sont levées ([0c305dc](https://github.com/Cimavia/cimavia/commit/0c305dc9220360d5eebeb34e05b0ddb94b6889b7))
* **web:** les constructeurs se taisent sur un 401, la reconnexion en dit la cause ([5c3203d](https://github.com/Cimavia/cimavia/commit/5c3203d50a6e346438dac8152db026d1f6c5f36f))
* **web:** retirer jetons et signatures s3 des événements sentry, qui emportent l'url de la page ([0616700](https://github.com/Cimavia/cimavia/commit/0616700175585104d35f08eae937169ea964323b))
* **web:** retirer le jeton de réinitialisation de l'url dès sa lecture, sans entrée d'historique ([c77154c](https://github.com/Cimavia/cimavia/commit/c77154c56da04e8a82fdf495242bf1606e07ba2c))
* **web:** un 401 fait relire la session au lieu d'afficher un toast unauthorized brut ([56e3698](https://github.com/Cimavia/cimavia/commit/56e36981764defea894a45f9b59c6e440777788c))
* **web:** un seul point de purge au changement de compte, presse-papier de semaine compris ([62f433f](https://github.com/Cimavia/cimavia/commit/62f433f454d49a3a52a6444979353de3fcac9678))


### Technique

* chaque job épinglé sur ubuntu 26.04 et borné dans le temps, mesure en commentaire ([6c3771e](https://github.com/Cimavia/cimavia/commit/6c3771ead41ce5b706aaadcf2ac4a772c3a7879d))
* commitlint relit chaque commit de la pr en ci, plus seulement sur le poste ([a44ef0f](https://github.com/Cimavia/cimavia/commit/a44ef0f5e5ab77df66d918b41c5e6fb7ffa82c1b))
* dependabot suit aussi les actions appelées par les actions composites du dépôt ([7164174](https://github.com/Cimavia/cimavia/commit/7164174405f599c51ba75aed851ba3653add86fe))
* setup commun aux trois jobs de ci.yml, versions lues à la source, dsn factice retiré ([6933dc3](https://github.com/Cimavia/cimavia/commit/6933dc3c9f72c6e2922c5026595f08ad4714b30b))
* **web:** l'échec d'un formulaire passe par un composant testé, pas trois copies ([c2104cb](https://github.com/Cimavia/cimavia/commit/c2104cbade3ff899a31bb6c13c0237c4c9a7246c))

## [1.5.9](https://github.com/Cimavia/cimavia/compare/v1.5.8...v1.5.9) (2026-09-26)


### Corrections

* **api:** fermer les capacites a /update-user, qui contournait le ver… ([9933d2f](https://github.com/Cimavia/cimavia/commit/9933d2f85d5df3f6cafebccd36ee40582b4de1c3))
* **api:** fermer les capacites a /update-user, qui contournait le verrou des athletes actifs ([539b4f4](https://github.com/Cimavia/cimavia/commit/539b4f4be8b2fd64a1f9b79c737f830b8da13d9b))

## [1.5.8](https://github.com/Cimavia/cimavia/compare/v1.5.7...v1.5.8) (2026-09-26)


### Technique

* audit zizmor des workflows à chaque pr et chaque lundi, constats dans code scanning ([9863239](https://github.com/Cimavia/cimavia/commit/9863239d8edba05e93559f14685bd791416e9853))
* build de l'api sans concurrency par choix, exception zizmor posée et motivée ([74d3be3](https://github.com/Cimavia/cimavia/commit/74d3be3479a771f6ac324dd4b5bbf6d56187d053))
* dependabot attend 7 jours avant de proposer une nouvelle version d'action ([821fc35](https://github.com/Cimavia/cimavia/commit/821fc359b5df61ffe176c4b4c62cec602aff240d))
* épinglages dont la version se vérifie, action-setup sur le commit de v4.3.0 ([2f4c71d](https://github.com/Cimavia/cimavia/commit/2f4c71d04d25b916a585992fb33005d577a15db4))
* jetons de l'app bornés aux droits utiles, chaque permission de job justifiée ([6f3ead5](https://github.com/Cimavia/cimavia/commit/6f3ead5702bfc3f14f9453e979bf8af1bc8fc34f))
* plus aucun checkout ne garde son jeton, sauf celui qui pousse preview ([97f8137](https://github.com/Cimavia/cimavia/commit/97f8137f15c4092349bebf6757876de0fb085a2b))
* promotion en preview, variables passées par env et plus interpolées dans le script ([2932f86](https://github.com/Cimavia/cimavia/commit/2932f8636f6a12479f0293d5c61dcd28fe658cc4))
* tick de rappels sans droit de jeton, borné à 5 min, variable et secret passés par env ([d90f01e](https://github.com/Cimavia/cimavia/commit/d90f01e85de58d74c2be1b0001350cdd12460522))

## [1.5.7](https://github.com/Cimavia/cimavia/compare/v1.5.6...v1.5.7) (2026-09-26)


### Corrections

* **api:** nest 11.2.6 et @fastify/static 10, find-my-way et le garde de /docs corrigés ([e104f6a](https://github.com/Cimavia/cimavia/commit/e104f6ae37f08bdec314f1ebf296e92f9044d71f))
* **api:** nodemailer 9.1.1, l'option raw ne contourne plus le bac à sable des fichiers ([26de8db](https://github.com/Cimavia/cimavia/commit/26de8dbdc441c1cde360644999ab50041de30072))
* forcer les correctifs de même majeure des dépendances transitives par overrides pnpm ([344127f](https://github.com/Cimavia/cimavia/commit/344127fef7a07c6029d145b0259cd28ee8d7afa5))
* **web:** tiptap 3.31.3, ferme le redos markdown et la fuite __proto__ de mergeattributes ([45cf650](https://github.com/Cimavia/cimavia/commit/45cf65060277038b16862540284b32345518565b))


### Technique

* vitest 4.1.11 et postcss 8.5.28, traversée de chemin du mocker et des source maps ([811dfc4](https://github.com/Cimavia/cimavia/commit/811dfc4e9613b5b6a6327166fd85fdaaef65eac8))

## [1.5.6](https://github.com/Cimavia/cimavia/compare/v1.5.5...v1.5.6) (2026-09-25)


### Technique

* faire analyser par sonar la couverture des jobs de test ([17906e6](https://github.com/Cimavia/cimavia/commit/17906e6f21067755e7fff46de379e058fbbcacc1))
* ne rejouer la ci sur main qu'au commit de release, sans jamais annuler un run de main ([461f265](https://github.com/Cimavia/cimavia/commit/461f2658ef90d681b9fc5a8321eb0a4b7c93f781))

## [1.5.5](https://github.com/Cimavia/cimavia/compare/v1.5.4...v1.5.5) (2026-09-24)


### Corrections

* **mobile:** déclarer les plugins babel de nativewind, introuvables au build natif sous pnpm ([fe61bc1](https://github.com/Cimavia/cimavia/commit/fe61bc14c1dd8e6fcafc2aeb7a2acd7eaab37c86))

## [1.5.4](https://github.com/Cimavia/cimavia/compare/v1.5.3...v1.5.4) (2026-09-24)


### Corrections

* **mobile:** refuser une variante hors développement sans url d'api ni url web ([0f620cb](https://github.com/Cimavia/cimavia/commit/0f620cb838deb30a9c9959e4a4b1785f2f0b3c6a))
* **mobile:** relancer l'app depuis l'écran de panne pour appliquer un correctif déjà téléchargé ([5d794ba](https://github.com/Cimavia/cimavia/commit/5d794ba396def9f75ddd556836d32ef6f2c29465))


### Technique

* **mobile:** installer expo-updates avec une runtime version par empreinte native ([14e764a](https://github.com/Cimavia/cimavia/commit/14e764aa1f76ffe17da9e60a4b3c80bda6297e0e))
* **mobile:** lire les variables depuis les environnements eas et graver un canal par profil ([11d1aaf](https://github.com/Cimavia/cimavia/commit/11d1aafeb2258bed9f42ee5747c28f9b6cc70d0d))
* **mobile:** publier un update preview uniquement depuis un tag propre ([87be560](https://github.com/Cimavia/cimavia/commit/87be560933aed9b04d393124619ac7c0b3c8032a))

## [1.5.3](https://github.com/Cimavia/cimavia/compare/v1.5.2...v1.5.3) (2026-09-23)


### Technique

* **deploy:** deplacer le nas dans preview et renommer son projet compose ([df6147d](https://github.com/Cimavia/cimavia/commit/df6147d3099427e45575894fb856d8e29e2271c3))
* **deploy:** nommer preview le nas des hostnames aux variables et a la doc ([3a1826e](https://github.com/Cimavia/cimavia/commit/3a1826e37839335cd1435e279eb892719b2ffd39))
* **deploy:** retirer l alias reseau minio du stockage de preview ([e0faac2](https://github.com/Cimavia/cimavia/commit/e0faac2ee8e2b4210d20fc39e26b2de800743909))

## [1.5.2](https://github.com/Cimavia/cimavia/compare/v1.5.1...v1.5.2) (2026-09-22)


### Corrections

* **mobile:** passer le mode audio entier, ios refuse l'enregistrement sans lecture en silencieux ([7a921b4](https://github.com/Cimavia/cimavia/commit/7a921b4aed3b0d2a576ab6bf00d9e4c6b8f3d9cd))
* **mobile:** remonter a sentry la cause d'un echec d'enregistrement ([5a9dd73](https://github.com/Cimavia/cimavia/commit/5a9dd739f17e176593d4100689ef289fe2e102b0))
* **mobile:** retablir le mode lecture quand l'enregistrement echoue ([cf3ff6c](https://github.com/Cimavia/cimavia/commit/cf3ff6ca95cd74568f69d99b5b0d69d1e2d96021))

## [1.5.1](https://github.com/Cimavia/cimavia/compare/v1.5.0...v1.5.1) (2026-09-21)


### Corrections

* **mobile:** restaurer app.json et retirer les fichiers eas crees a la racine ([9c22bdf](https://github.com/Cimavia/cimavia/commit/9c22bdf7d2f3871830a86ad4bb08b8855b4176e0))
* **mobile:** restaurer la configuration eas supprimee par megarde ([f74073b](https://github.com/Cimavia/cimavia/commit/f74073bdab26b4e5410a406871fec921cabf807e))

## [1.5.0](https://github.com/Cimavia/cimavia/compare/v1.4.1...v1.5.0) (2026-09-20)


### Fonctionnalités

* **api:** fermer l inscription aux invites sur les environnements non ouverts ([3ab5ad5](https://github.com/Cimavia/cimavia/commit/3ab5ad55fae64d553eebfcf8a0be8df84dd679bb))
* **api:** ne plus publier la documentation swagger en production ([e89546b](https://github.com/Cimavia/cimavia/commit/e89546bd11b36aad129f7682adc87bd1abb37ba3))
* **deploy:** envoyer les e-mails du nas par scaleway et retirer mailpit ([56d91fc](https://github.com/Cimavia/cimavia/commit/56d91fc5f94fdc87ea3989a85b800e8626855e28))
* **mobile:** dire a l inscription refusee de passer par son coach ([a43f74e](https://github.com/Cimavia/cimavia/commit/a43f74e47a2a33cac36a663a01c1afca98d3c515))
* **shared:** valider le mode d inscription et normaliser les adresses sans base ([bd063a0](https://github.com/Cimavia/cimavia/commit/bd063a0002c167b42f59bb4ecbce8182bf32a888))
* **web:** dire a l inscription refusee de passer par son coach ([0544277](https://github.com/Cimavia/cimavia/commit/05442778b7f84c4dd1e76531d7f41cc4a29a8228))


### Technique

* **shared:** mutualiser le choix des capacites et le message d inscription refusee ([1f83134](https://github.com/Cimavia/cimavia/commit/1f8313409f0d3f23e97866b509723293f20b72d4))

## [1.4.1](https://github.com/Cimavia/cimavia/compare/v1.4.0...v1.4.1) (2026-09-20)


### Technique

* **infra:** donner a l api une cle s3 limitee aux objets de ses buckets ([fb65ed8](https://github.com/Cimavia/cimavia/commit/fb65ed855a9160f2bafbd4c6df15c1984f2c995c))
* **infra:** separer la cle root du stockage de celle de l api sur le nas ([f5a840b](https://github.com/Cimavia/cimavia/commit/f5a840ba7a57a097fbdb2334d0e64c75e8df168f))
* **infra:** vider le bucket e2e au demarrage du setup plutot que de l accumuler ([04f8b4d](https://github.com/Cimavia/cimavia/commit/04f8b4d9dabb9c11c7f2886d297cf011bd92be14))

## [1.4.0](https://github.com/Cimavia/cimavia/compare/v1.3.0...v1.4.0) (2026-09-18)


### Fonctionnalités

* **infra:** sauvegarder chaque nuit la base et les medias du nas ([bc0e971](https://github.com/Cimavia/cimavia/commit/bc0e971d6dcf2a105687dd8f563def0931f1dac7))


### Corrections

* **infra:** rendre l endpoint du stockage parametrable dans le script de sauvegarde ([aa52b35](https://github.com/Cimavia/cimavia/commit/aa52b35f42f18e8c7d81a8a8d5ff1628bca1f1d9))

## [1.3.0](https://github.com/Cimavia/cimavia/compare/v1.2.5...v1.3.0) (2026-09-18)


### Fonctionnalités

* **web,mobile:** ouvrir le débrief d'une séance sans exercice, seul geste qui lui reste ([956b88f](https://github.com/Cimavia/cimavia/commit/956b88f2c992188acfbc4df2d15f58677e797d81))

## [1.2.5](https://github.com/Cimavia/cimavia/compare/v1.2.4...v1.2.5) (2026-09-17)


### Technique

* **infra:** remplacer minio par silo tire du miroir ghcr sans changer de volume ([0e96f0f](https://github.com/Cimavia/cimavia/commit/0e96f0f712df547b82ff8d16890c977b376106df))

## [1.2.4](https://github.com/Cimavia/cimavia/compare/v1.2.3...v1.2.4) (2026-09-16)


### Technique

* copier les images de stockage dans ghcr et signaler une version epinglee en retard ([ef1f464](https://github.com/Cimavia/cimavia/commit/ef1f464821c02128d7a834099c8078b077431db7))

## [1.2.3](https://github.com/Cimavia/cimavia/compare/v1.2.2...v1.2.3) (2026-09-16)


### Corrections

* **infra:** exiger https dans les redirections du script du nas et suivre les regles shell de sonar ([b3e1792](https://github.com/Cimavia/cimavia/commit/b3e17929497bb493a6cc539b14d88f88a0de8c01))


### Technique

* construire l image de l api par commit sans annulation et retirer le runner du nas ([48c64a1](https://github.com/Cimavia/cimavia/commit/48c64a1ec2a177f77af58be5776295725c76fa92))
* **infra:** tirer la version promue depuis le nas au lieu de la pousser par un runner ([745da18](https://github.com/Cimavia/cimavia/commit/745da18f32b7371fc56eac3f6a39319d879feffc))
* promouvoir une version publiee vers preview sans reconstruire l image de l api ([04e4a2c](https://github.com/Cimavia/cimavia/commit/04e4a2cc1bc6afd322b7593640dd1441d8bcfa62))

## [1.2.2](https://github.com/Cimavia/cimavia/compare/v1.2.1...v1.2.2) (2026-09-14)


### Technique

* renommer le tier staging en preview ([3d82d91](https://github.com/Cimavia/cimavia/commit/3d82d91db0ca258a24edadbeade8233f372739a6))
* renommer le tier staging en preview pour un seul vocabulaire sur les trois couches ([fce0b32](https://github.com/Cimavia/cimavia/commit/fce0b32d11620d99308b7ee486eea61b49581485))
* viser la branche preview et retirer staging des commentaires de build et de deploiement ([4dc47a2](https://github.com/Cimavia/cimavia/commit/4dc47a257c3d0c709877571b56bc3996b2f84520))

## [1.2.1](https://github.com/Cimavia/cimavia/compare/v1.2.0...v1.2.1) (2026-09-13)


### Corrections

* **infra:** tirer minio de quay.io en version épinglée, ses images ont quitté docker hub ([b6531a6](https://github.com/Cimavia/cimavia/commit/b6531a6773f01127fc2cc33d52c928dd9d741ab5))

## [1.2.0](https://github.com/Cimavia/cimavia/compare/v1.1.0...v1.2.0) (2026-09-11)


### Fonctionnalités

* **mobile:** montrer sa version en pied de l écran de profil, comme la maquette ([5ad3505](https://github.com/Cimavia/cimavia/commit/5ad35054d525ebdc603bef3f681e323d4532d958))
* **shared:** dire la version du produit d une seule façon pour les deux clients ([1fefea0](https://github.com/Cimavia/cimavia/commit/1fefea0bba925676cf3f9a564cda47312b7a3a1b))
* **web:** montrer sa version en pied de l écran de compte, comme la maquette ([0dedf1f](https://github.com/Cimavia/cimavia/commit/0dedf1fdc917642a043391aa6f1232646944e144))


### Corrections

* **mobile:** faire du numéro de version le buster du cache, pour qu on ne l oublie plus ([5b4276b](https://github.com/Cimavia/cimavia/commit/5b4276b99fbe702aed2b27d42d8ac2207335c549))

## [1.1.0](https://github.com/Cimavia/cimavia/compare/v1.0.2...v1.1.0) (2026-09-09)


### Fonctionnalités

* **api:** rattacher une erreur sentry au build exact qui l a produite, pas au seul numéro ([ce88ec7](https://github.com/Cimavia/cimavia/commit/ce88ec7b840e2ee656b86f76d08dfe4d76805f97))
* **shared,api:** dire quelle version tourne, à qui a une session et pas au premier venu ([7c5d9a8](https://github.com/Cimavia/cimavia/commit/7c5d9a89fdf50aad88ee98909ff49e96450e3dd3))
* **shared,api:** faire porter sa version par l image, jamais par l environnement du serveur ([5c6dcd9](https://github.com/Cimavia/cimavia/commit/5c6dcd918d3875b26b0bb9c1267e8eba949c0915))
* **web:** figer la version dans le bundle, au même endroit que l url d api ([adb778b](https://github.com/Cimavia/cimavia/commit/adb778bfea9badf62747d8979af71bda10785f51))


### Technique

* donner sa version à chaque artefact, et son numéro au seul build qui la porte ([463b9a4](https://github.com/Cimavia/cimavia/commit/463b9a49726267ac662900b72ce1ec2fde29b272))
* **mobile:** aligner app json sur la version racine sans jamais la recopier à la main ([bff7d3f](https://github.com/Cimavia/cimavia/commit/bff7d3fe8cb0e4c703e3076ac4a42005f595e4e0))

## [1.0.2](https://github.com/Cimavia/cimavia/compare/v1.0.1...v1.0.2) (2026-09-09)


### Corrections

* **release:** laisser le dépôt à un paquet garder son défaut, sans quoi aucun tag ne se pose ([d7869f5](https://github.com/Cimavia/cimavia/commit/d7869f5dcbe3e040ce4e6fd6b6e36ccc1e8fd471))

## [1.0.1](https://github.com/Cimavia/cimavia/compare/v1.0.0...v1.0.1) (2026-09-08)


### Technique

* ouvrir la pr de release depuis une app plutôt que le jeton par défaut, qui ne déclenche rien ([59cdc0c](https://github.com/Cimavia/cimavia/commit/59cdc0cae391b876726888f9a10ff18624537dea))
* **release:** donner au produit un numéro unique, à la racine et nulle part ailleurs ([fa24861](https://github.com/Cimavia/cimavia/commit/fa24861a3a14034c9039797d78e4f05eff78b3e4))
