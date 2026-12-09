# We Klean — Site

Site vitrine de la société de ménage We Klean (Lyon, Paris, Rhône-Alpes, Île-de-France ; ailleurs en France sur demande).
We Klean reprend l’activité de Ms. VDK (ms-vdk.fr) : contacts, prestations et identité légale viennent de ce site.
HTML/CSS/JS natif : **double-cliquez sur `index.html`**, rien à installer.
Les polices (Google Fonts) et les animations (GSAP, Lenis) se chargent en ligne. Sans connexion, le site reste lisible, avec des polices de repli et sans animation.

## Pages

| Page | Contenu |
|---|---|
| `index.html` | Accueil refait le 08/12/2026 d’après la maquette du dossier, avec les bons éléments de la version d’avant remis le même jour : titre « Votre ménage fait, sans y penser. », test du code postal (`#verifier`), photo sur le mur de faïence et fiche cochée « Inclus à chaque passage » ; bandeau qui défile ; cartes « Vous êtes… » (avec le prix de départ) ; « Vos questions. Une seule réponse. » (les six engagements, chacun avec son grand « oui ») ; « Comment ça se passe » ; « Ils nous confient leur ménage » (`CLIENTS`) ; zones en pastilles et crédit d’impôt avec la barre coupée en deux ; une seule FAQ |
| `particuliers.html` | Ménage à domicile : prestations, **forfait mensuel** (`#forfait`, un ménage tous les quinze jours, ou 1, 2 ou 3 par semaine), nettoyages spécialisés (`#specialises` : canapés, moquettes, avant et après punaises de lit), réassurance, crédit d’impôt détaillé |
| `locations.html` | Locations saisonnières : prestations, **simulateur conciergeries** (`#simulateur`), réassurance |
| `entreprises.html` | Bureaux, commerces, hôtels et résidences, restaurants, copropriétés, moquettes, fin de chantier et remise en état (`#chantier`), **simulateur bureaux** (`#simulateur`), « Comment on démarre » (visite, cahier des charges, intervenant, suivi) |
| `conseils.html` | Trois guides : ménage entre deux voyageurs (check-list), fréquence de nettoyage des bureaux, cahier des charges du nettoyage. Pages `conseils-….html`, liées depuis le pied de page |
| `recrutement.html` | « Rejoignez l’équipe » : candidature sur WhatsApp ou par e-mail, liée depuis le pied de page |
| `devis.html` | Demande de devis par puces (propriétaire ou conciergerie, entreprise ou commerce, particulier), envoyée par e-mail ou toute prête sur WhatsApp. Champ « Société » pour les pros, aussi dans les simulateurs Locations et Bureaux |
| `marque.html` | Archive des propositions de logo (non indexée, liée nulle part). Logo retenu : E, le flacon |
| `mentions-legales.html` | Éditeur : VDK Conciergerie (Jenna Kasraoui, EI, SIREN 977 617 893). Contient les conditions de l’offre (`#offre`) et les données personnelles (`#donnees`), liées depuis la fenêtre et les e-mails |

**Conversion :** simulateurs et devis gratuit (envoi par e-mail ou message WhatsApp tout prêt), WhatsApp direct, téléphone, e-mail. Sur mobile, une barre reste en bas de l’écran.

**Offre de bienvenue :** une fenêtre s’ouvre quelques secondes après l’arrivée sur le site (en bas de l’écran sur mobile) : « votre premier ménage offert, pour un premier mois de ménage réservé ». Le visiteur laisse son nom (ou celui de son entreprise), son téléphone et son e-mail, et reçoit un code `OUI-XXXXXX` ; vous recevez une copie pour le rappeler. Elle ne revient pas pendant 14 jours après « Non merci », ni après l’inscription. On peut la rouvrir depuis le hero et le pied de page. Le code est joint automatiquement aux demandes de devis faites ensuite depuis le même navigateur, ou depuis le lien de l’e-mail.

**Envoi par e-mail :** le dossier `envoi/` contient le service qui envoie le code et les devis (Cloudflare + Brevo). Mise en service : [envoi/LISEZ-MOI.md](envoi/LISEZ-MOI.md).
Les pages Locations et Bureaux pré-sélectionnent le bon profil dans le devis (`devis.html#location`, `#entreprise`).
Le code postal tapé sur l’accueil est repris dans le devis.

## Direction visuelle : We Klean, le flacon pour « l »

| | |
|---|---|
| Idée | Le nom We Klean, avec un vaporisateur rose à la place du « l ». Les questions du client reçoivent toujours la même réponse : « oui » (le « i » y reste un vaporisateur). |
| Logo | « We K », le vaporisateur à la place du « l », puis « ean! ». Le flacon est aussi haut que le « K ». Le nom s’écrit pareil dans le texte des pages. Le flacon seul fait l’icône d’onglet. |
| Couleurs | palette **« rose poudré »** du dossier du 08/12/2026 : fond `#FAF7F5`, cartes blanches `#FFFFFF`, encre `#14171A` (texte, boutons, bande de l’offre, « Nos engagements »), gris `#5A6068`, rose `#A84B67` (le « ! », le flacon, les liens, les surtitres), rose poudré `#EFDCD8` (carte crédit d’impôt, appel final), voile rose `#F3E6E3`. Elle remplace le rose bonbon `#F5B6CD` / `#E0528A` |
| Polices | Bricolage Grotesque (titres, logo) et Figtree (texte), Google Fonts |
| Haut de page | bande noire de l’offre sur toutes les pages, puis la capsule blanche flottante qui reste en haut (menu complet dès 1024 px, bouton menu en dessous). Accueil : titre fixe à gauche avec le test du code postal ; à droite, la photo du salon sur un mur de faïence rose poudré qui file jusqu’au bord de l’écran, et la fiche cochée. |
| Signature | le flacon qui pschitte à son arrivée à l’écran (on appuie, la brume part) : rideau d’ouverture, fiche cochée, bandeau qui défile (entre les mots), les « oui » des engagements, du test du code postal et de l’appel final, logo géant du pied de page |
| Mouvement | rideau d’ouverture (première visite sur ordinateur), titre ligne par ligne, coches de la fiche une à une, photos dévoilées de bas en haut, bandeau qui défile, barre du crédit d’impôt qui se remplit, boutons magnétiques, logo géant en pied de page. Tout s’arrête si le visiteur a réduit les animations. |

## Réglages (en haut de `outils/build.py`)

| Réglage | Rôle |
|---|---|
| `SITE_URL` | adresse publique (GitHub Pages, puis le vrai domaine) |
| `NOM` | le nom en texte brut, là où le flacon ne se dessine pas (onglet, Google, partages, WhatsApp) : **We Klean** |
| `TEL_AFFICHE`, `TEL_INTERNATIONAL` | 07 65 75 62 00, repris de ms-vdk.fr (appel et WhatsApp) |
| `EMAIL` | ⚠️ encore `contact@ms-vdk.fr` : à remplacer par l’adresse du nouveau domaine |
| `HORAIRES`, `FACEBOOK`, `INSTAGRAM` | repris de ms-vdk.fr (pied de page, devis) |
| `TARIFS` | ⚠️ prix des trois simulateurs, **calés le 04/12/2026 sur les prix publiés des concurrents** (voir plus bas) : conciergeries (€ HT par ménage, linge, options, remises de volume, TVA pour la ligne TTC), bureaux (taux horaire, m² par heure selon le local, sanitaires, temps fixe par passage, minimum, vitres, consommables), particuliers (taux horaire TTC, repassage, crédit d’impôt) |
| `OFFRE` | l’offre de bienvenue : `active` (`False` retire la fenêtre et les mentions), `titre`, `condition`, `validite_mois` (3 : durée de validité du code), `fin` (date de fin affichée, ex. `31/03/2027`, vide : pas de date) |
| `ENVOI_API` | adresse du service d’envoi des e-mails. ⚠️ Vide : en ligne, la fenêtre de l’offre et les boutons e-mail sont cachés (voir `envoi/LISEZ-MOI.md`) |
| `FORFAIT_PARTICULIERS` | `True` : le forfait mensuel est en ligne. `False` le retire de la page Particuliers (« on ouvrira plus tard ») |
| `COULEUR` | couleur du site : `rose` (rose poudré depuis le 8 décembre 2026), ou `mandarine`, `menthe`, `bleu`, `violet`. Le rose du « ! » est dans `VIFS` |
| `PRIX` | les prix « à partir de » de l’accueil (`{{prix_location}}`, `{{prix_bureaux}}`, `{{prix_domicile}}`, `{{prix_domicile_net}}`), tirés de `TARIFS` |
| `CLIENTS` | les clients cités sur l’accueil, en noms (Subease Conciergerie, Flateo, Stay&Care). Vide : la section disparaît |
| `AVIS`, `NOTE_GOOGLE` | vides : rien ne s’affiche. À remplir seulement avec de vrais avis et la vraie note |
| `LOGO` | `e`, le flacon (**choisi le 03/12/2026**). Les autres pistes restent disponibles : `f` l’éponge, `g` la maison, `h` les outils, `c` la bulle, `d` la bulle de savon, `a`, `b` |
| `SELECTEUR` | `False` : le sélecteur de logo de la maquette est retiré du site. `True` le remet en bas de page pour comparer. |

Les départements desservis par le test du code postal sont dans `assets/js/site.js` (`ZONES`). Hors de ces départements, la réponse est « Sur demande ».
Le calcul des simulateurs est dans `assets/js/calculs.js`, partagé par le site et le service d’envoi (le prix envoyé par e-mail est recalculé côté serveur) ; les prix, eux, ne se changent que dans `TARIFS`. Après un changement de prix, refaites le build puis `npm run deploy` dans `envoi/`, sinon les e-mails gardent les anciens prix.

**D’où viennent les prix (relevés le 04/12/2026 sur les sites des concurrents) :**

- **Particuliers, 30 € TTC de l’heure** (15 € après crédit d’impôt). C’est la médiane des entreprises avec salariés : 29,95 € à Lyon, 30,90 € à Paris. Les prix vont de 23,20 € (plateformes d’indépendants) à 36 € (Tylliance, Lyon). Wecasa est à 28,90 € et O2 à 32,10–36,10 € à Lyon.
- **Locations, à partir de 45 / 55 / 70 / 90 € HT** (studio, T2, T3, T4), lits faits avec le linge du propriétaire :
  - À Lyon, les spécialistes demandent 65 à 79 € pour un studio (Nettoyage Lyon, Veonet). La plateforme BNB Cleaning est à 23–37 €.
  - À Paris, le ménage seul coûte 42 à 45 € pour un studio, 57 à 69 € pour un T2 (Plamby, Urkey…).
  - Les conciergeries descendent avec les remises de volume (−5 % dès 20 ménages par mois, −10 % dès 50, −15 % dès 100) : 38 € le studio à −15 %.
  - Le linge reste à 14 € par lit (marché : 8 à 15 €). Le réassort passe à 6 € et les photos à 5 € (Veonet 9 €, Nettoyage Lyon 10 €).
- **Bureaux, 32 € HT de l’heure** depuis le 09/12/2026, d’après la grille tarifaire We Klean de décembre 2026 (avant : 28 €, la médiane de Lyon, 20 à 36 € ; à Paris, prix d’appel de 20 à 26 €). Avec 32 €, le simulateur retombe sur les exemples de la grille : 208 € HT pour 150 m² une fois par semaine, 520 € trois fois, 832 € pour 300 m² trois fois.
  - 15 minutes sont ajoutées à chaque passage, et un passage par semaine dure au moins 1 h 30.
  - À 28 €, les totaux tombaient au niveau des devis publiés : 182 € pour 70 à 100 m² une fois par semaine (Be Kleen 190 €, LouClean 180–220 €), 728 € pour 300 m² trois fois par semaine (Be Kleen 600–800 €). À 32 €, ils passent à 208 € et 832 €.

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
- **Tarifs des simulateurs** (`TARIFS`) : calés sur le marché, mais pas encore sur vos coûts ni sur les prix déjà facturés à vos conciergeries. La ligne « Soit, TVA comprise » suppose une TVA à 20 % (`tva` : 0 la retire si la société n’en facture pas).
- **Nom** : **We Klean** (en deux mots depuis le 7 décembre), choisi le 6 décembre 2026 (Queen Klean avant, le 4). Recherche INPI pas faite. Vu le 4 décembre : une société de ménage WEKLEAN existe déjà dans le Val-de-Marne, plusieurs sociétés « WE CLEAN » aussi (dont trois dans le Rhône), et weklean.com est pris.
- **Ancien nom écarté** : une entreprise de nettoyage « Oui Clean » (ouiclean.fr, Lyon 3e et Bron) existe déjà, dans le même métier, et a déposé la marque « oui clean la qualité d’un service responsable » (INPI n° 4091104, 2014, renouvelée, classes 37 et 44). Deux autres marques proches existent en classe 37 : « OuiClean » (n° 4672343, 2020) et « Ouïe Clean » (n° 4398303, 2017). D’où le changement de nom.
- **E-mail et Instagram** : encore à l’ancien nom (`contact@ms-vdk.fr`, `madame.vdk`).
- **Éditeur** : VDK Conciergerie, Jenna Kasraoui, EI, 34 avenue de l’Europe, 69140 Rillieux-la-Pape, SIREN 977 617 893, SIRET 977 617 893 00028 (vérifié sur l’annuaire des entreprises le 08/12/2026 ; l’ancien SIREN du site était celui de B FIND IMMO). Restent à donner : l’immatriculation au RCS (si elle existe) et le numéro de TVA. Le registre européen (VIES) ne trouve pas de numéro de TVA valide, alors que les simulateurs affichent une TVA à 20 %.
- **Déclaration « services à la personne »** : indispensable pour annoncer le crédit d’impôt de 50 %. Son numéro va dans les mentions légales.
- **Forfait particuliers « lissé sur 12 mois »** : dire ce qui se passe pendant les congés du client (ménages reportés, mois non facturé…).
- **Créneau bureaux** : la page dit « même prix à toute heure ». À changer s’il y a un supplément tôt le matin ou le soir.
- **Promesses de service** affichées : intervenant attitré, remplacement en cas d’absence, sans engagement, linge fourni pour les locations, réassort des consommables, facture mensuelle pour les entreprises. À retirer si l’une n’est pas tenue.
- **Ajouts du 4 décembre** (comparaison avec Be Kleen) : restaurants et parties communes de copropriété (page Bureaux et devis), remise en état, visite des locaux avant le devis (« Comment on démarre »), page Recrutement (étapes : message, appel, rencontre, premiers passages accompagnés). À retirer ce que vous ne faites pas.
- **Pied de page** : « Produits écologiques, équipe formée. » (repris de l’ancien site) : à confirmer, ou à retirer.
- **Guides Conseils** : textes généraux, sans chiffre ni engagement. La phrase sur l’obligation de propreté des locaux (Code du travail) est volontairement sans numéro d’article.
- **Zones** : les 16 départements listés (Rhône-Alpes : 01, 07, 26, 38, 42, 69, 73, 74 ; Île-de-France : 75, 77, 78, 91, 92, 93, 94, 95).
- **Hébergeur** : les mentions indiquent GitHub Pages (l’ancien site était chez OVH).
- **Conditions de l’offre de bienvenue** (mentions légales, `#offre`) : nouveaux clients, une fois par foyer ou entreprise, code valable 3 mois, ménage offert = premier passage du devis, non cumulable. À ajuster à ce que vous accordez vraiment.
- **Envoi des e-mails** : le service est déjà en ligne (inactif). Reste, une fois le domaine We Klean et ses adresses créés : compte Brevo propre à We Klean, domaine authentifié, clé API, puis `ENVOI_API` rempli. Marche à suivre : `envoi/LISEZ-MOI.md`, section « Où on en est ».
- **Données personnelles** : les mentions annoncent une conservation de 3 ans après le dernier échange.
