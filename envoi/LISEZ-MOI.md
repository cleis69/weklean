# Envoi des e-mails (code de bienvenue et devis)

Ce petit service reçoit les demandes du site et envoie les e-mails avec Brevo :

- **`/offre`** : la fenêtre « Votre premier ménage offert ». Le visiteur laisse son nom (ou celui de son entreprise), son téléphone et son e-mail ; il reçoit un code `OUI-XXXXXX`, et vous une copie avec ses coordonnées pour le rappeler. Une adresse déjà inscrite reçoit le même code qu’avant.
- **`/devis`** : le bouton « Envoyer ma demande » de la page devis (on y arrive aussi depuis les simulateurs). Vous recevez la demande à chaque fois ; le client en reçoit une copie s'il a laissé son e-mail (répondre à votre e-mail répond au client).
- **`/contact`** : le bouton « Envoyer mon message » de la page « Nous écrire » (questions, candidatures). Vous recevez le message ; le client reçoit un accusé de réception s'il a laissé son e-mail. L'accusé ne reprend rien de ce qu'il a écrit.

Sur le site, un envoi part d'abord par e-mail, puis WhatsApp s'ouvre dans le même clic avec le message déjà écrit. Si l'e-mail ne part pas, la page le dit et propose WhatsApp.

Les prix sont recalculés ici avec le même fichier que le site (`assets/js/calculs.js`) : personne ne peut s’envoyer un faux prix.
L’offre (titre, condition, durée de validité) se règle dans `OFFRE` et les prix dans `TARIFS`, en haut de `outils/build.py` ; le build recopie ces réglages dans `reglages.json`. Après un changement de l’un ou de l’autre : `python3 outils/build.py`, puis `npm run deploy` dans ce dossier, sinon les e-mails gardent les anciens réglages.

Tant que `ENVOI_API` est vide dans `outils/build.py`, la fenêtre de l’offre et les questions « Votre e-mail ? » restent **cachées** sur le site en ligne, et les formulaires ouvrent seulement WhatsApp. En local (`localhost` ou double-clic sur un fichier), tout s’affiche en mode démo : rien n’est envoyé.

⚠️ Remplir `ENVOI_API` fait aussi apparaître la fenêtre « Votre premier ménage offert » à la première visite (réglée dans `OFFRE`, en haut de `outils/build.py`).

## Où on en est (13 décembre 2026)

- ✅ **En service.** Le service tourne sur le compte Cloudflare de l'agence : `https://ouiklean-envoi.winter-bonus-4740.workers.dev` (redéployé le 13/12, avec `/offre`, `/devis` et `/contact`). Le site y est branché (`ENVOI_API` dans `outils/build.py`).
- ✅ **Brevo** : compte propre à We Klean, ouvert avec « Connexion avec Google » sur contact@weklean.fr (pas de mot de passe Brevo), forfait gratuit (300 e-mails par jour). Téléphone vérifié. Expéditeur « We Klean <contact@weklean.fr> » vérifié. Blocage des IP inconnues : désactivé (à laisser ainsi, Cloudflare change d'adresse).
- ✅ **Clé API** « site We Klean » : accès limité aux e-mails transactionnels et aux contacts, sans date d'expiration, rangée seulement dans Cloudflare (`BREVO_API_KEY`). ⚠️ Brevo désactive une clé restée **90 jours sans servir** : si le site ne reçoit aucune demande pendant trois mois, recréez une clé (*SMTP et API › Clés API*) et refaites `npx wrangler secret put BREVO_API_KEY`.
- ✅ **DNS chez Hostinger** (13/12) : TXT `@` `brevo-code:…`, CNAME `brevo1._domainkey` → `b1.weklean-fr.dkim.brevo.com`, CNAME `brevo2._domainkey` → `b2.weklean-fr.dkim.brevo.com`, et le DMARC complété : `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com`. Les réglages du site et de la boîte Hostinger n'ont pas bougé.
- ⏳ **Authentification de weklean.fr dans Brevo** : les quatre réglages sont posés, et la zone Hostinger n'a qu'un DMARC, le bon ; le 13/12 vers 23 h 20, les serveurs DNS de Hostinger servaient encore une fois sur deux l'ancien DMARC (`v=DMARC1; p=none`), et Brevo validait tantôt le DMARC, tantôt le code Brevo (les deux DKIM étaient bons). Brevo › *Expéditeurs, domaine, IP › Domaines* › « Authentifiez le domaine » : à relancer jusqu'au statut « Authentifié ». D'ici là, Brevo signe avec sa propre signature et les e-mails peuvent tomber dans les indésirables.
- ✅ **Essai réel** (13/12/2026) : les cinq envois (offre, devis du formulaire, devis d'un simulateur, message, candidature), chacun en version client et en version équipe, ont été remis à deux adresses d'essai (20 e-mails, journal *Transactionnel › Logs*). Pour cet essai, `DESTINATAIRE` avait été remplacé le temps de l'envoi (`npx wrangler deploy --var DESTINATAIRE:adresse`), puis remis sur contact@weklean.fr.
- Deux contacts d'essai sont restés dans Brevo › *Contacts*, avec un code de bienvenue (les adresses d'essai).
- ✅ **Présentation des e-mails** (13/12, 23 h) : les dix e-mails ont la mise en page de la lettre « bons plans » (couleurs et polices du site, logo PNG, bloc prune « Ménage terminé », fin rose poudré au « oui »). Textes réécrits, le prénom dans les accusés de réception. Côté équipe : une fiche de suivi (bandeau prune avec qui, quand et les boutons pour répondre ou appeler, coordonnées cliquables, demande, message, cases « À faire »). Essai renvoyé aux deux adresses à 23 h 05 et 23 h 13. Pour voir les dix sans rien envoyer : `apercu` dans l'historique de la session, ou un `npx wrangler deploy --dry-run` puis un appel de `fetch` avec un faux `env`.
- Dans les e-mails, le bouton WhatsApp reste un lien `wa.me` : les messageries retirent les liens `whatsapp://`. Sur téléphone il ouvre l'appli ; sur ordinateur, WhatsApp passe par sa page « Continuer vers la discussion ».

## 1. Brevo

1. Créez un compte sur brevo.com (le forfait gratuit suffit pour démarrer ; vérifiez sa limite d’envois par jour sur leur page Tarifs).
2. **Expéditeur** : *Expéditeurs, domaines et IP dédiées*. Authentifiez le domaine de l’adresse d’envoi (enregistrements DKIM et DMARC à ajouter chez votre hébergeur de domaine). Sans cela, les e-mails finissent souvent dans les indésirables.
3. **Attributs** : rien à faire. Au premier code envoyé, le service crée lui-même dans Brevo `CODE_OFFRE` (texte), `DATE_CODE` (date), `BONS_PLANS` (oui/non), `NOM_OU_SOCIETE` et `TELEPHONE` (texte), visibles ensuite dans *Contacts*.
4. **Listes** (facultatif) : *Contacts › Listes*, créez « Offre de bienvenue », « Bons plans », « Demandes de devis ». Notez leur numéro et mettez-le dans `wrangler.toml` (`LISTE_OFFRE`, `LISTE_BONS_PLANS`, `LISTE_DEVIS`).
5. **Clé API** : *SMTP & API › Clés API*, créez une clé. Gardez-la pour l’étape 2, ne la mettez dans aucun fichier.

## 2. Cloudflare (le service)

Dans `wrangler.toml`, vérifiez `EXPEDITEUR` (l’adresse validée à l’étape 1.2) et `DESTINATAIRE` (qui reçoit les copies). Puis, dans ce dossier `envoi/` :

```bash
npm install
```

```bash
npx wrangler login
```

```bash
npx wrangler secret put BREVO_API_KEY
```

(collez la clé Brevo quand elle est demandée)

```bash
npm run deploy
```

La commande affiche l’adresse du service, du style `https://ouiklean-envoi.<votre-compte>.workers.dev`. Ouverte dans un navigateur, elle doit répondre `{"ok":true,…}`.

## 3. Brancher le site

1. Dans `outils/build.py`, mettez cette adresse dans `ENVOI_API`.
2. Si le site a un autre domaine que `SITE_URL`, ajoutez-le dans `ORIGINES` (`wrangler.toml`), puis `npm run deploy` à nouveau.
3. `python3 outils/build.py`, puis publiez le site.
4. Testez : ouvrez le site dans une fenêtre privée, laissez votre e-mail dans la fenêtre de l’offre, puis demandez un devis par e-mail depuis un simulateur.

## Si un envoi échoue

- Message « unrecognised IP address » dans les journaux (`npx wrangler tail`) : Brevo bloque les adresses IP inconnues. Désactivez ce blocage dans *Sécurité › IP autorisées* (les serveurs Cloudflare changent d’adresse).
- E-mail refusé pour l’expéditeur : l’adresse `EXPEDITEUR` n’est pas validée dans Brevo.
- Le site affiche « L’envoi n’a pas abouti » : vérifiez `ENVOI_API`, que le domaine du site est bien autorisé (`SITE_URL` ou `ORIGINES`), puis les journaux (`npx wrangler tail`).

## Réglages de `wrangler.toml`

| Réglage | Rôle |
|---|---|
| `EXPEDITEUR`, `EXPEDITEUR_NOM` | adresse et nom affichés chez le client |
| `DESTINATAIRE` | reçoit une copie de chaque demande de devis |
| `NOTIFIER_OFFRE` | `oui` : vous recevez aussi un e-mail à chaque code envoyé |
| `LISTE_…` | numéros des listes Brevo (vide : aucune liste) |
| `ORIGINES` | autres domaines autorisés à appeler le service |
| `LIMITE` | 6 envois par minute et par visiteur au plus |
