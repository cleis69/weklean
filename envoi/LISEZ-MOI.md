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

- ✅ Le service est en ligne sur le compte Cloudflare de l'agence : `https://ouiklean-envoi.winter-bonus-4740.workers.dev`. Il est **inactif** : pas encore de clé Brevo, et le site n’y est pas encore branché. La version en ligne date du 4 décembre : elle n'a pas encore `/contact`, il faut la redéployer.
- ✅ Le domaine weklean.fr et la boîte contact@weklean.fr existent (Hostinger, 12/12/2026). `EXPEDITEUR` et `DESTINATAIRE` sont déjà réglés dessus.
- ✅ Formulaires prêts (13/12/2026) : envoi par e-mail puis WhatsApp, testés en local.
- ⏳ Choix fait : un **compte Brevo neuf, propre à We Klean**. Il n'existe pas encore.
- Pour tout mettre en service :
  1. Brevo : étapes 1, 2 et 5 ci-dessous (compte, domaine authentifié, clé API).
  2. `wrangler.toml` : rien à changer (contact@weklean.fr).
  3. `outils/build.py` : `ENVOI_API = "https://ouiklean-envoi.winter-bonus-4740.workers.dev"`, puis `python3 outils/build.py`. Le build recopie l’adresse du site (`SITE_URL`, https://weklean.fr/) pour le service, qui l’autorise tout seul.
  4. Dans ce dossier : `npx wrangler secret put BREVO_API_KEY` (collez la clé), puis `npm run deploy`.
  5. Publier le site, puis faire un essai réel (section 3, point 4).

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
