# Commencer ici

Mettre le site We Klean en ligne avec **GitHub Desktop**.
**Environ 10 minutes.** Pas de ligne de commande, pas de token.

Avant de publier : remplace le **numéro provisoire** en haut de `outils/build.py`, puis lance `python3 outils/build.py` (voir `PUBLIER.md`).

---

# Étape 1 — Vérifier le site (1 min)

Double-clique sur `index.html`. Tu dois voir :

- une question en haut (« Un intérieur impeccable chaque semaine ? ») et un énorme « oui » dont le « i » est un vaporisateur rose, qui pschitte
- le salon en grande photo, qui se referme en carte arrondie quand tu fais défiler
- « 69003 » dans la case code postal → « oui » (avec le flacon) et « Nous intervenons dans le Rhône (69). »

---

# Étape 2 — Ajouter le dossier dans GitHub Desktop (2 min)

1. Ouvre **GitHub Desktop**
2. Menu **File** → **Add Local Repository…** *(ou `Cmd + O`)*
3. **Choose…** → sélectionne le dossier du site (celui qui contient `index.html`) → **Open**
4. GitHub Desktop indique que ce n’est pas encore un dépôt : clique **create a repository**, nom `weklean`, puis **Create Repository**

---

# Étape 3 — Publier sur GitHub (2 min)

1. En haut, bouton **Publish repository**
2. Remplis :

| Champ | Valeur |
|---|---|
| **Name** | `weklean` *(exactement ce nom)* |
| **Keep this code private** | 🔴 **DÉCOCHE CETTE CASE** |

> ⚠️ **Le nom doit être `weklean`.** L’adresse du site, le sitemap et la page 404
> sont réglés sur `cleis69.github.io/weklean/`. Avec un autre nom, change
> `SITE_URL` en haut de `outils/build.py`, relance le build, puis fais commit + push.

> ⚠️ **La case « Keep this code private » doit être décochée** : l’hébergement gratuit de GitHub Pages ne fonctionne que sur un dépôt public.

3. Clique **Publish repository**

---

# Étape 4 — Mettre le site en ligne (2 min)

1. Dans GitHub Desktop : **Repository** → **View on GitHub** *(ou `Cmd + Maj + G`)*
2. Onglet **Settings** → menu de gauche **Pages**
3. Sous *Build and deployment* : **Source** `Deploy from a branch`, **Branch** `main` · `/ (root)`, **Save**
4. **Attends 2 minutes**, rafraîchis la page

Ton adresse : `https://cleis69.github.io/weklean/`

**Vérifie en ligne :** ouvre `https://cleis69.github.io/weklean/test`. Tu dois voir « Cette page n’existe pas! » avec la mise en forme du site.

---

# Si ça coince

| Situation | Solution |
|---|---|
| Pas de bouton **Publish repository** | Déjà publié : utilise **Push origin**. |
| **Push origin** grisé | Rien à envoyer, ou fais d’abord un commit. |
| Erreur 404 juste après l’activation | Attends 2 minutes de plus. |
| Pas de bouton Pages | Le dépôt est privé : **Settings** → tout en bas → **Change visibility** → Public. |
| Page 404 sans mise en forme | Le dépôt ne s’appelle pas `weklean` : voir l’étape 3. |
