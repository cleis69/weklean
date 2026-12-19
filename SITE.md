# We Klean — Site

Site vitrine de la société de ménage We Klean, basée à Lyon et à Paris.

**Pas de secteur affiché (décision du 12/12/2026) :** le site ne dit nulle part où l’on n’intervient pas, pour ne fermer la porte à aucun client. Il n’y a plus de test du code postal, de liste de départements, de colonne « Où nous intervenons » ni de « sur demande ». Le devis demande toujours le code postal, sans réponse sur la zone. Lyon et Paris restent dans les titres et les descriptions pour Google.
We Klean reprend l’activité de Ms. VDK (ms-vdk.fr) : contacts, prestations et identité légale viennent de ce site.
HTML/CSS/JS natif : **double-cliquez sur `index.html`**, rien à installer.
Les polices (Google Fonts) et les animations (GSAP, Lenis) se chargent en ligne. Sans connexion, le site reste lisible, avec des polices de repli et sans animation.

## Pages

| Page | Contenu |
|---|---|
| `index.html` | Accueil refait le 08/12/2026 d’après la maquette du dossier, avec les bons éléments de la version d’avant remis le même jour : titre « Votre ménage fait, sans y penser. », carte « Votre devis gratuit commence ici. Vous êtes… », début du devis (voir « Conversion »), photo sur le mur de faïence et fiche cochée « Inclus à chaque passage » ; bandeau qui défile ; cartes « Vous êtes… » (avec le prix de départ) ; « Vos questions. Une seule réponse. » (les six engagements, chacun avec son grand « oui ») ; « Comment ça se passe » ; « Ils nous confient leur ménage » (`CLIENTS`) ; crédit d’impôt avec la barre coupée en deux, seul sur sa ligne en deux colonnes (la carte des zones est partie le 12/12/2026) ; une seule FAQ |
| `particuliers.html` | Ménage à domicile : prestations, **forfait mensuel** (`#forfait`, un ménage tous les quinze jours, ou 1, 2 ou 3 par semaine), nettoyages spécialisés (`#specialises` : canapés, moquettes, avant et après punaises de lit), réassurance, crédit d’impôt détaillé |
| `locations.html` | Locations saisonnières : prestations, **simulateur conciergeries** (`#simulateur`), réassurance |
| `entreprises.html` | Bureaux, commerces, hôtels et résidences, restaurants, copropriétés, moquettes, fin de chantier et remise en état (`#chantier`), **simulateur bureaux** (`#simulateur`), « Comment on démarre » (visite, cahier des charges, intervenant, suivi) |
| `conseils.html` | Trois guides : ménage entre deux voyageurs (check-list), fréquence de nettoyage des bureaux, cahier des charges du nettoyage. Pages `conseils-….html`, liées depuis le pied de page |
| `recrutement.html` | « Rejoignez l’équipe » : le bouton « Postuler » mène au formulaire `contact.html#candidature` |
| `devis.html` | Demande de devis **question par question** (depuis le 11/12/2026) : profil, prestations, rythme, code postal, précisions, prénom, société (pros seulement), e-mail et téléphone (seulement quand l’envoi par e-mail est en service), puis un récapitulatif où chaque réponse se modifie, et « Envoyer ma demande » : la demande part par e-mail à l’équipe (copie au client s’il a laissé son e-mail), puis WhatsApp s’ouvre avec le message déjà écrit (depuis le 13/12/2026). Sans service d’envoi : WhatsApp seulement. Depuis un simulateur (`devis.html#estimation`), l’estimation est rappelée en haut et les trois premières questions sont sautées |
| `contact.html` | « Nous écrire », question par question : le sujet (« Je voudrais un devis » renvoie vers `devis.html`), le message, le nom ; pour une candidature (`#candidature`) : présentation, ville, nom ; puis l’e-mail (facultatif, seulement quand l’envoi par e-mail est en service). « Envoyer mon message » : par e-mail à l’équipe (accusé de réception au client s’il a laissé son e-mail), puis WhatsApp (depuis le 13/12/2026). Sans service d’envoi : WhatsApp seulement |
| `marque.html` | Archive des propositions de logo (non indexée, liée nulle part). Logo retenu : E, le flacon |
| `mentions-legales.html` | Éditeur : VDK Conciergerie (Jenna Kasraoui, EI, SIREN 977 617 893). Contient les conditions de l’offre (`#offre`) et les données personnelles (`#donnees`), liées depuis la fenêtre et les e-mails |

**Conversion :** depuis le 11/12/2026, toute prise de contact écrite passe par un formulaire **question par question** : une question à l’écran, un choix unique fait passer tout seul à la suivante, les autres ont « Continuer » ou la touche Entrée, et la barre rose montre l’avancée. Il y a quatre formulaires : le devis (`devis.html`), « Nous écrire » (`contact.html`), l’offre de bienvenue, et le haut de l’accueil. Ce dernier pose la première question du devis, « Vous êtes… », et le choix ouvre `devis.html` à la question suivante, profil déjà rempli. À côté, le bouton « Nous écrire » remplace l’ancien lien WhatsApp. Les simulateurs n’ont plus de champs de coordonnées : « Recevoir mon devis détaillé » emmène l’estimation vers le devis. Il n’y a plus de lien WhatsApp direct ni de lien e-mail en pied de page et dans la barre du bas sur mobile ; ils mènent à « Nous écrire ». Le téléphone reste affiché, et l’adresse e-mail aussi dans les mentions légales, où la loi l’impose. Le mécanisme est dans `assets/js/site.js` (`parcours`) et les styles sous « Formulaires question par question » dans `main.css` (classes `questionnaire` et `question`).

**Offre de bienvenue :** une fenêtre s’ouvre quelques secondes après l’arrivée sur le site (en bas de l’écran sur mobile) : « votre premier ménage offert, pour un premier mois de ménage réservé ». Le visiteur répond à trois questions, une à la fois : son nom (ou celui de son entreprise), son téléphone et son e-mail. Il reçoit ensuite un code `OUI-XXXXXX` ; vous recevez une copie pour le rappeler. Elle ne revient pas pendant 14 jours après « Non merci », ni après l’inscription. On peut la rouvrir depuis le hero et le pied de page. Le code est joint automatiquement aux demandes de devis faites ensuite depuis le même navigateur, ou depuis le lien de l’e-mail.

**Envoi par e-mail :** le dossier `envoi/` contient le service qui envoie le code, les devis et les messages de « Nous écrire » (Cloudflare + Brevo). Sur le site, un envoi part d’abord par e-mail, puis WhatsApp s’ouvre dans le même clic, directement sur la discussion par l’appli (`whatsapp://`), sur téléphone comme sur ordinateur quand l’appli y est installée (depuis le 13/12/2026, `whatsApp()` dans `site.js`). Secours affiché après l’envoi : `wa.me` sur téléphone, WhatsApp Web sur ordinateur. Mise en service : [envoi/LISEZ-MOI.md](envoi/LISEZ-MOI.md).
Les pages Locations et Bureaux pré-sélectionnent le bon profil dans le devis (`devis.html#location`, `#entreprise`).

## Direction visuelle : We Klean, le flacon pour « l »

| | |
|---|---|
| Idée | Le nom We Klean, avec un vaporisateur rose à la place du « l ». Les questions du client reçoivent toujours la même réponse : « oui » (le « i » y reste un vaporisateur). |
| Logo | « We K », le vaporisateur à la place du « l », puis « ean! ». Le flacon est aussi haut que le « K ». Le nom s’écrit pareil dans le texte des pages. Le flacon seul fait l’icône d’onglet. |
| Couleurs | charte **« rose poudré »** du dossier du 08/12/2026, **remise à l’identique le 19/12/2026 à la demande de la cliente** (ni prune, ni blanc chaud, ni lin) : fond blanc cassé `#FAF7F5`, cartes blanches `#FFFFFF`, encre `#14171A` (texte, boutons principaux, bande de l’offre, bandeau qui défile, « Nos engagements », pied de page), gris `#5A6068`, rose `#A84B67` en touches seulement (le « ! », le flacon, les liens, les surtitres, les pictogrammes), rose poudré `#EFDCD8` (carte crédit d’impôt, appel final), rose voile `#F3E6E3` (fonds très légers, carte d’accueil sur téléphone). Les e-mails suivent la même charte. ⚠️ Le 11/12, une version avec boutons, bandeaux et grands blocs en rose a été jugée « trop rose, trop girly » : garder le rose pour les touches. En bas de l’accueil, les fonds alternent blanc et blanc cassé. |
| Polices | Bricolage Grotesque (titres, logo) et Figtree (texte), Google Fonts |
| Haut de page | bande noire de l’offre sur toutes les pages, puis la capsule blanche flottante qui reste en haut (menu complet dès 1024 px, bouton menu en dessous). Accueil : titre fixe à gauche avec la carte « Vous êtes… » qui commence le devis ; à droite, la photo du salon sur un mur de faïence rose poudré qui file jusqu’au bord de l’écran, et la fiche cochée. |
| Signature | le flacon qui pschitte à son arrivée à l’écran (on appuie, la brume part) : rideau d’ouverture, fiche cochée, bandeau qui défile (entre les mots), les « oui » des engagements et de l’appel final, logo géant du pied de page |
| Mouvement | rideau d’ouverture (première visite sur ordinateur), titre ligne par ligne, coches de la fiche une à une, photos dévoilées de bas en haut, bandeau qui défile, barre du crédit d’impôt qui se remplit, boutons magnétiques, logo géant en pied de page. Tout s’arrête si le visiteur a réduit les animations. |

## Réglages (en haut de `outils/build.py`)

| Réglage | Rôle |
|---|---|
| `SITE_URL` | adresse publique (GitHub Pages, puis le vrai domaine) |
| `NOM` | le nom en texte brut, là où le flacon ne se dessine pas (onglet, Google, partages, WhatsApp) : **We Klean** |
| `TEL_AFFICHE`, `TEL_INTERNATIONAL` | 07 65 75 62 00, repris de ms-vdk.fr (appel et WhatsApp) |
| `EMAIL` | `contact@weklean.fr` depuis le 09/12/2026 (avant : `contact@ms-vdk.fr`) |
| `HORAIRES`, `FACEBOOK`, `INSTAGRAM` | repris de ms-vdk.fr (pied de page, devis) |
| `TARIFS` | ⚠️ prix des trois simulateurs, **calés le 04/12/2026 sur les prix publiés des concurrents** (voir plus bas) : conciergeries (€ HT par ménage, linge, options, remises de volume, TVA pour la ligne TTC), bureaux (taux horaire, m² par heure selon le local, sanitaires, temps fixe par passage, minimum, vitres, consommables), particuliers (taux horaire TTC, repassage, crédit d’impôt) |
| `OFFRE` | l’offre de bienvenue : `active` (`False` retire la fenêtre et les mentions), `titre`, `condition`, `validite_mois` (3 : durée de validité du code), `fin` (date de fin affichée, ex. `31/03/2027`, vide : pas de date) |
| `ENVOI_API` | adresse du service d’envoi des e-mails (en service depuis le 13/12/2026). Vide : en ligne, la fenêtre de l’offre et l’envoi par e-mail sont coupés, tout passe par WhatsApp (voir `envoi/LISEZ-MOI.md`) |
| `FORFAIT_PARTICULIERS` | `True` : le forfait mensuel est en ligne. `False` le retire de la page Particuliers (« on ouvrira plus tard ») |
| `COULEUR` | couleur du site : `rose` (rose poudré depuis le 8 décembre 2026), ou `mandarine`, `menthe`, `bleu`, `violet`. Le rose du « ! » est dans `VIFS` |
| `PRIX` | les prix « à partir de » de l’accueil (`{{prix_location}}`, `{{prix_bureaux}}`, `{{prix_domicile}}`, `{{prix_domicile_net}}`), tirés de `TARIFS` |
| `CLIENTS` | les clients cités sur l’accueil, en noms (Subease Conciergerie, Flateo, Stay&Care). Vide : la section disparaît |
| `LOGOS_CLIENTS` | le logo de chaque client, pris sur son propre site le 11/12/2026 (`assets/img/clients/`) : Flateo et Stay&Care. Subease reste écrit en toutes lettres (aucun logo trouvé, son site renvoie vers Marianne Conciergerie). ⚠️ À confirmer avec chaque client |
| `AVANT_APRES` | les curseurs avant / après (`{{avant_apres:chambre,cuisine}}` dans une page) : titre, texte et descriptions de chaque paire. Photos dans `assets/img/avant-apres/<clé>-avant.webp` et `-apres.webp`, au même cadrage. ⚠️ Images d’illustration générées par IA, mention affichée sous la photo : à remplacer par de vraies photos de chantier |
| `PICTOS` | les pictogrammes des prestations et des étapes (`{{picto:lit}}` dans une page), dessinés au trait dans la pastille rose |
| `AVIS`, `NOTE_GOOGLE` | vides : rien ne s’affiche. À remplir seulement avec de vrais avis et la vraie note |
| `LOGO` | `e`, le flacon (**choisi le 03/12/2026**). Les autres pistes restent disponibles : `f` l’éponge, `g` la maison, `h` les outils, `c` la bulle, `d` la bulle de savon, `a`, `b` |
| `SELECTEUR` | `False` : le sélecteur de logo de la maquette est retiré du site. `True` le remet en bas de page pour comparer. |

Le calcul des simulateurs est dans `assets/js/calculs.js`, partagé par le site et le service d’envoi (le prix envoyé par e-mail est recalculé côté serveur) ; les prix, eux, ne se changent que dans `TARIFS`. Après un changement de prix, refaites le build puis `npm run deploy` dans `envoi/`, sinon les e-mails gardent les anciens prix.

**D’où viennent les prix : la grille tarifaire We Klean de décembre 2026** (la même que les plaquettes et les flyers), reprise dans `TARIFS` le 09/12/2026. Un prix qui change sur la grille se change dans `TARIFS`, puis build. Le simulateur retombe sur chaque exemple de la grille (vérifié le 09/12/2026).

- **Locations saisonnières, en € HT par ménage** : studio 45, 2 pièces 50, 3 pièces 70, 4 pièces et plus 110 (avant : 55 et 90 pour le 2 et le 4 pièces).
  - Linge fourni et lavé, par set (draps et serviettes) : 15 € par lit double, 10 € par lit simple. Le client indique ses lits dans le simulateur (avant : 14 € par lit, nombre de lits deviné d’après la taille).
  - Réassort des consommables : 6 €. Compte rendu photo et dégâts signalés : offerts (avant : 5 € en option).
  - Même prix tous les jours : plus de supplément urgence, dimanche ou jour férié depuis le 19/12/2026 (avant : +20 %).
  - Remises de volume : −5 % dès 20 ménages par mois, −10 % dès 50, −15 % dès 100.
- **Horaires** (`HORAIRES` dans `outils/build.py`, et `openingHoursSpecification` dans `src/index.html`) : 7 jours sur 7, de 8 h à 20 h, sur rendez-vous, depuis le 19/12/2026 (avant : lundi-vendredi 9 h-18 h, samedi 9 h-12 h).
- **Bureaux et commerces, 32 € HT de l’heure** (avant : 28 €). Même prix à toute heure, week-end et jours fériés compris, depuis le 19/12/2026 (avant : +25 %).
  - Durée : 1 h minimum, 2 h s’il n’y a qu’un passage par semaine (1 h 30 avant le 19/12/2026) ; 15 minutes ajoutées à chaque passage.
  - Vitres intérieures 0,15 € le m², 45 € au moins. Consommables 1,50 € par sanitaire et par passage.
  - Exemples de la grille : 277 € HT pour 150 m² une fois par semaine, 520 € trois fois, 832 € pour 300 m² trois fois.
- **Ménage à domicile, 30 € TTC de l’heure** au forfait mensuel (15 € après crédit d’impôt) : 195 € tous les 15 jours 3 h, 260 € une fois 2 h par semaine, 390 € une fois 3 h, 780 € deux fois 3 h, 1 170 € trois fois 3 h.
  - Prestation ponctuelle (grand nettoyage, vitres, emménagement, déménagement) : 35 € TTC de l’heure, 2 h minimum. Choix « Une fois » dans le simulateur.

Pour mémoire, les relevés du 04/12/2026 chez les concurrents : particuliers 29,95 € à Lyon et 30,90 € à Paris (médianes) ; studio en location 65 à 79 € chez les spécialistes lyonnais, 42 à 45 € à Paris ; bureaux 20 à 36 € de l’heure à Lyon.

## Modifier le site

Les pages se modifient dans `src/`. En-tête, pied de page et `<head>` sont communs, dans `outils/partials/`.

```bash
python3 outils/build.py
```

Ne modifiez pas les `.html` de la racine : ils sont régénérés à chaque build (avec `sitemap.xml`, `robots.txt`, `.nojekyll` et, avec un vrai domaine, `CNAME`).
Le build ajoute une empreinte aux adresses du style et du script (`main.css?v=…`) : après une mise à jour, les visiteurs reçoivent la nouvelle version.

## Logos F et G (calligrammes)

- **F, l’éponge** : les trous de l’éponge écrivent « oui ». Les gros trous suivent les lettres, les petits font la texture. Ils sont calculés par `_trous_eponge()` dans `outils/build.py`, avec un tirage fixe : le dessin ne change pas d’un build à l’autre.
- **G, la maison** : le nom est découpé dans les murs avec la police du site. Pour l’imprimer (carte, flocage, véhicule), il faudra vectoriser les lettres dans un fichier logo à part.

Les découpes sont des masques SVG placés une fois en haut de chaque page (`DEFS` dans `outils/build.py`).

## Images

Toutes en WebP dans `assets/img/`, **générées par IA** (Magnific) le 03/12/2026 : `salon` (haut de page), `chambre` (particuliers), `studio` (locations), `bureau` (bureaux). `og-cover.jpg` (1200 × 630) sert aux partages.
Elles donnent le ton : à remplacer par de vraies photos d’interventions dès qu’il y en a.

## Inspiration

La structure reprend ce qui marche chez Shiva (devis gratuit répété, crédit d’impôt en avant, étapes, réassurance, zones), sans reprendre ses textes ni son identité.
Volontairement absents tant qu’ils ne sont pas réels : avis clients, note, nombre de clients, années d’expérience, prix.
Le 4 décembre 2026, comparaison avec bekleen.net : repris le champ « Société », les secteurs restaurants et copropriétés, la remise en état, le démarrage d’un contrat (visite des locaux, cahier des charges), les guides « Conseils » et la page Recrutement. Pas repris tant que ce n’est pas confirmé : produits écolabellisés, personnel salarié, chefs d’équipe, assurance responsabilité civile, références clients, chiffres.

## À valider avant la mise en ligne

- **WhatsApp** : vérifier que le 07 65 75 62 00 a bien un compte WhatsApp (sinon, les boutons WhatsApp ne mènent nulle part).
- **Tarifs des simulateurs** (`TARIFS`) : alignés sur la grille tarifaire de décembre 2026, version finale, le 19/12/2026. La ligne « Soit, TVA comprise » suppose une TVA à 20 % (`tva` : 0 la retire si la société n’en facture pas). Le service d’envoi des e-mails garde les anciens prix tant que `npm run deploy` n’a pas été relancé dans `envoi/`.
- **Nom** : **We Klean** (en deux mots depuis le 7 décembre), choisi le 6 décembre 2026 (Queen Klean avant, le 4). Recherche INPI pas faite. Vu le 4 décembre : une société de ménage WEKLEAN existe déjà dans le Val-de-Marne, plusieurs sociétés « WE CLEAN » aussi (dont trois dans le Rhône), et weklean.com est pris.
- **Ancien nom écarté** : une entreprise de nettoyage « Oui Clean » (ouiclean.fr, Lyon 3e et Bron) existe déjà, dans le même métier, et a déposé la marque « oui clean la qualité d’un service responsable » (INPI n° 4091104, 2014, renouvelée, classes 37 et 44). Deux autres marques proches existent en classe 37 : « OuiClean » (n° 4672343, 2020) et « Ouïe Clean » (n° 4398303, 2017). D’où le changement de nom.
- **E-mail** : le site affiche `contact@weklean.fr` depuis le 09/12/2026, et le domaine weklean.fr est enregistré chez Hostinger depuis le 12/12/2026 (le site y est publié, DNS : A @ vers GitHub Pages, CNAME www vers cleis69.github.io). La boîte contact@weklean.fr existe depuis le 12/12/2026 (Hostinger Starter Business Email, 48 mois, jusqu’au 12/12/2030 ; MX, SPF, DKIM et DMARC posés par Hostinger). Elle se lit dans l’appli Gmail (IMAP imap.hostinger.com:993, SMTP smtp.hostinger.com:465) ou sur le webmail Hostinger. Le service d’envoi (`envoi/wrangler.toml`) envoie depuis la même adresse, via Brevo.
- **Instagram** : encore à l’ancien nom (`madame.vdk`).
- **Éditeur** : VDK Conciergerie, Jenna Kasraoui, EI, 34 avenue de l’Europe, 69140 Rillieux-la-Pape, SIREN 977 617 893, SIRET 977 617 893 00028 (vérifié sur l’annuaire des entreprises le 08/12/2026 ; l’ancien SIREN du site était celui de B FIND IMMO). Restent à donner : l’immatriculation au RCS (si elle existe) et le numéro de TVA. Le registre européen (VIES) ne trouve pas de numéro de TVA valide, alors que les simulateurs affichent une TVA à 20 %.
- **Déclaration « services à la personne »** : indispensable pour annoncer le crédit d’impôt de 50 %. Son numéro va dans les mentions légales.
- **Forfait particuliers « lissé sur 12 mois »** : dire ce qui se passe pendant les congés du client (ménages reportés, mois non facturé…).
- **Créneau bureaux** : la page dit « même prix à toute heure, week-end compris », comme la grille finale.
- **Promesses de service** affichées : intervenant attitré, remplacement en cas d’absence, sans engagement, linge fourni pour les locations, réassort des consommables, facture mensuelle pour les entreprises. À retirer si l’une n’est pas tenue.
- **Ajouts du 4 décembre** (comparaison avec Be Kleen) : restaurants et parties communes de copropriété (page Bureaux et devis), remise en état, visite des locaux avant le devis (« Comment on démarre »), page Recrutement (étapes : message, appel, rencontre, premiers passages accompagnés). À retirer ce que vous ne faites pas.
- **Pied de page** : « Produits écologiques, équipe formée. » (repris de l’ancien site) : à confirmer, ou à retirer.
- **Guides Conseils** : textes généraux, sans chiffre ni engagement. La phrase sur l’obligation de propreté des locaux (Code du travail) est volontairement sans numéro d’article.
- **Hébergeur** : les mentions indiquent GitHub Pages (l’ancien site était chez OVH).
- **Conditions de l’offre de bienvenue** (mentions légales, `#offre`) : nouveaux clients, une fois par foyer ou entreprise, code valable 3 mois, ménage offert = premier passage du devis, non cumulable. À ajuster à ce que vous accordez vraiment.
- **Envoi des e-mails** : en service depuis le 13/12/2026. Compte Brevo propre à We Klean (connexion Google contact@weklean.fr, forfait gratuit, 300 e-mails par jour), clé API « site We Klean » rangée dans Cloudflare, service redéployé, `ENVOI_API` rempli. Essai réel le 13/12 : 20 e-mails remis (5 formulaires × client et équipe, vers deux adresses d’essai). Les dix e-mails ont la présentation de la lettre « bons plans » depuis le 13/12 au soir (fiche de suivi côté équipe). Reste : l’authentification de weklean.fr dans Brevo (DNS posés chez Hostinger ; ses serveurs servaient encore l’ancien DMARC une fois sur deux le 13/12 à 23 h 20). Détails : `envoi/LISEZ-MOI.md`.
- **Données personnelles** : les mentions annoncent une conservation de 3 ans après le dernier échange.
