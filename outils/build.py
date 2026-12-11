#!/usr/bin/env python3
"""Assemble les pages : src/*.html + partials -> racine du site.

Chaque page de src/ commence par un bloc de métadonnées :
    <!--
    title: ...
    desc: ...
    page: particuliers
    -->
puis le contenu de <main>. Lancer : python3 outils/build.py

Le build écrit aussi sitemap.xml, robots.txt, .nojekyll et, si l'adresse
n'est pas en github.io, le fichier CNAME attendu par GitHub Pages.
"""
import hashlib
import json
import re
from datetime import date
from pathlib import Path
from urllib.parse import quote, urlparse

# ── Réglages : tout ce qui change d'un coup se règle ici ─────────────────
# Adresse publique du site. GitHub Pages : https://<compte>.github.io/<dépôt>/
# Le jour d'un vrai domaine, par exemple "https://weklean.fr/", puis relancez le build.
SITE_URL = "https://cleis69.github.io/weklean/"

# Le nom, là où le flacon ne peut pas être dessiné (onglet, Google, partages, WhatsApp).
NOM = "We Klean"   # choisi le 06/12/2026 (avant : Queen Klean, Oui Klean)

# Contact, repris du site ms-vdk.fr (Ms. VDK devient We Klean).
TEL_AFFICHE = "07 65 75 62 00"      # tel qu'on le lit sur le site
TEL_INTERNATIONAL = "33765756200"   # le même, sans « + » ni espaces (WhatsApp et appel)
EMAIL = "contact@weklean.fr"        # depuis le 09/12/2026 (avant : contact@ms-vdk.fr). ⚠️ weklean.fr pas encore enregistré ce jour-là
HORAIRES = "Du lundi au vendredi, 9\u00a0h\u00a0–\u00a018\u00a0h<br>Le samedi, 9\u00a0h\u00a0–\u00a012\u00a0h"
FACEBOOK = "https://www.facebook.com/profile.php?id=61579621933304"
INSTAGRAM = "https://www.instagram.com/madame.vdk"

# ⚠️ TARIFS : la base des simulateurs et des prix « à partir de » de l'accueil.
# Repris le 9 décembre 2026 de la grille tarifaire We Klean de décembre 2026, qui fait référence
# (la même que les plaquettes et les flyers). Un prix qui change sur la grille change ici.
TARIFS = {
    # Conciergeries et propriétaires : prix par ménage entre deux voyageurs, en € HT, hors linge.
    # Les conciergeries, qui commandent beaucoup de ménages, descendent avec les remises de volume.
    "conciergerie": {
        "menage": {"studio": 45, "t2": 50, "t3": 70, "t4": 110},  # ménage complet, lits faits
        "linge": {"double": 15, "simple": 10},  # par set (draps + serviettes), fourni et lavé
        "reassort": 6,     # réassort des consommables, par ménage
        "urgence": 20,     # urgence (moins de 3 h), dimanche ou jour férié : + X % sur le ménage
        "remises": [[20, 5], [50, 10], [100, 15]],  # à partir de N ménages par mois : − X %
        "tva": 20,         # taux de TVA, pour afficher aussi le prix TTC (0 : ligne retirée)
        # Le compte rendu photo et le signalement des dégâts sont offerts : une ligne « offert » dans le détail.
    },
    # Bureaux et commerces : prix à l'heure, en € HT.
    "bureaux": {
        "taux": 32,          # tarif horaire. Aussi le « à partir de » de l'accueil.
        "weekend": 25,       # week-end et jours fériés : + X % (tôt le matin ou le soir : même prix)
        "cadence": {"bureaux": 220, "commerce": 180, "sante": 140},  # m² entretenus en une heure
        "sanitaire": .15,    # heure ajoutée par bloc sanitaire, à chaque passage
        "fixe": .25,         # heure ajoutée à chaque passage : arrivée, chariot, poubelles, fermeture
        "minimum": 1,        # durée minimum d'un passage, en heures
        "minimum_hebdo": 1.5,  # durée minimum quand il n'y a qu'un passage par semaine
        "vitres": .15,       # vitres intérieures une fois par mois : € HT par m² de locaux
        "vitres_min": 45,
        "consommables": 1.5, # papier, savon, sacs : € HT par sanitaire et par passage
    },
    # Particuliers, prix à l'heure en € TTC :
    # le forfait mensuel (tous les 15 jours, ou 1, 2 ou 3 ménages par semaine de 2, 3 ou 4 heures)
    # et la prestation ponctuelle (grand nettoyage, vitres, emménagement, déménagement), 2 h au moins.
    "particuliers": {
        "taux": 30,
        "ponctuel": 35,
        "repassage": 1,      # heure ajoutée à chaque ménage
        "credit": 50,        # crédit d'impôt, en %
    },
}

# Les conciergeries clientes, nommées sur l'accueil (« Ils nous confient leur ménage »), données le 08/12/2026.
# Vide : la liste disparaît.
CLIENTS = ["Subease Conciergerie", "Flateo", "Stay&Care"]

# Les avis clients de l'accueil : seulement de vrais avis, copiés mot pour mot, avec l'accord du client.
# Exemple : {"texte": "…", "prenom": "Claire", "cas": "Location saisonnière"}. Vide : les cases d'avis disparaissent.
AVIS = []
# La note Google, quand la fiche existe : par exemple {"note": "4,9", "nombre": 23}. None : rien n'est affiché.
NOTE_GOOGLE = None

# Le forfait mensuel des particuliers (page Particuliers). False : la section disparaît du site.
FORFAIT_PARTICULIERS = True

# ⚠️ OFFRE DE BIENVENUE : une fenêtre s'ouvre à la première visite, le visiteur laisse son e-mail
# et reçoit un code. "active": False retire la fenêtre, le bandeau du haut de page et les conditions.
OFFRE = {
    "active": True,
    "titre": "votre premier ménage offert",
    "condition": "pour un premier mois de ménage réservé",
    "validite_mois": 3,   # le code reste valable N mois après son envoi
    "fin": "",            # dernier jour pour demander un code, ex. "31 janvier 2027" ; vide : pas de date annoncée
}

# ⚠️ ENVOI DES E-MAILS (devis par e-mail et code de l'offre) : l'adresse du service d'envoi,
# le dossier envoi/ (Cloudflare Worker + Brevo, voir envoi/LISEZ-MOI.md).
# Vide : rien n'est envoyé. En local, le site simule l'envoi ; en ligne, la fenêtre et les boutons e-mail restent cachés.
ENVOI_API = ""

# Couleur : le rose de la version du 07/12/2026, remis le 11/12/2026 à la demande de l'utilisatrice
# (le rose poudré du dossier du 08/12, #A84B67 / #EFDCD8, a été retiré du site).
# Le rose est un rose pâle « papier toilette », proche du Pantone 1895 C (à vérifier sur un nuancier papier avant impression ou peinture).
# VIFS : le rose plus soutenu du « ! », du flacon et des e-mails.
COULEUR = "rose"
VIFS = {"rose": "#E0528A"}
COULEURS = {"rose": "#F5B6CD", "mandarine": "#FF5A1F", "menthe": "#00A66A", "bleu": "#2B50FF", "violet": "#7A3CFF"}

# Logo, voir marque.html. Le mot devient l'objet : "f" (l'éponge), "g" (la maison), "h" (les outils).
# La bulle : "c" (la bulle), "d" (la bulle de savon), "e" (le flacon).
# Les premières pistes : "a" (le retournement) et "b" (l'éclat).
LOGO = "e"   # choisi le 03/12/2026 : le flacon
# Le petit sélecteur en bas de page sert à comparer les logos pendant la maquette.
# Une fois le logo décidé : mettez-le dans LOGO et passez SELECTEUR à False.
SELECTEUR = False

MESSAGE_WA = f"Bonjour {NOM}, je souhaite un devis pour du ménage."

ROOT = Path(__file__).resolve().parent.parent
PARTS = Path(__file__).resolve().parent / "partials"
SRC = ROOT / "src"

# Le nom dans le texte : « We K », le flacon à la place du « l », « ean! ».
MARQUE = f'<span class="marque" role="img" aria-label="{NOM}">We K{{{{flacon_l}}}}ean<b>!</b></span>'
# La réponse « oui », avec le flacon qui pschitte à son arrivée à l'écran.
OUI = '<span class="oui" aria-hidden="true">ou{{flacon}}</span><span class="sr">Oui.</span>'

ICONS = {
    "wa": '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.3-.3-.3-.5-.4z"/></svg>',
    "arrow": '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    "tel": '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
    "fb": '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z"/></svg>',
    "ig": '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/></svg>',
    "mail": '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg>',
    "plus": '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
}

# Le « ! » de la proposition B : un trait qui s'affine, et un éclat à la place du point.
ECLAT = ('<svg class="eclat" viewBox="0 0 40 100" aria-hidden="true">'
         '<path class="eclat__trait" d="M5 7a7 7 0 0 1 7-7h16a7 7 0 0 1 7 7l-5.5 46a6 6 0 0 1-6 5.3h-7a6 6 0 0 1-6-5.3z"/>'
         '<path class="eclat__point" d="M20 64c1.9 11.6 4.4 14.1 18 18-13.6 3.9-16.1 6.4-18 18-1.9-11.6-4.4-14.1-18-18 13.6-3.9 16.1-6.4 18-18z"/></svg>')

# Le « i » de la proposition E : un vaporisateur. La tête est le point du « i »,
# le flacon en est le jambage, et la brume part au-dessus du « u ».
FLACON = ('<svg class="flacon" viewBox="0 0 44 100" aria-hidden="true">'
          '<path d="M38 4a4 4 0 0 0-4-4H18L4 4v7l14 2v5h16a4 4 0 0 0 4-4z"/>'
          '<path d="M18 13h-4c-3 5-1 9 1 11h3c-2-3-2-7 0-11z"/>'
          '<rect x="22" y="21" width="10" height="9" rx="1.5"/>'
          '<path d="M14 40c0-6.5 3.5-10 9-10.5h8c5.5.5 9 4 9 10.5v53.5a6.5 6.5 0 0 1-6.5 6.5h-13A6.5 6.5 0 0 1 14 93.5z"/>'
          '<rect class="flacon__etiquette" x="18.5" y="52" width="17" height="28" rx="3"/>'
          '<g class="flacon__brume"><path d="M-6-2c.8 4.7 1.6 5.6 6.5 7-4.9 1.4-5.7 2.3-6.5 7-.8-4.7-1.6-5.6-6.5-7 4.9-1.4 5.7-2.3 6.5-7z"/>'
          '<circle cx="-17" cy="13" r="1.8"/><circle cx="-15" cy="-4" r="1.5"/></g></svg>')

# Le logo We Klean : le même flacon, aussi haut que le « K », prend la place du « l » de « Klean ».
FLACON_L = ('<span class="sr">l</span><svg class="flacon flacon--l" viewBox="0 0 44 100" aria-hidden="true">'
                '<path d="M38 4a4 4 0 0 0-4-4H18L4 4v7l14 2v5h16a4 4 0 0 0 4-4z"/>'
                '<path d="M18 13h-4c-3 5-1 9 1 11h3c-2-3-2-7 0-11z"/>'
                '<rect x="22" y="21" width="10" height="9" rx="1.5"/>'
                '<path d="M14 40c0-6.5 3.5-10 9-10.5h8c5.5.5 9 4 9 10.5v53.5a6.5 6.5 0 0 1-6.5 6.5h-13A6.5 6.5 0 0 1 14 93.5z"/>'
                '<rect class="flacon__etiquette" x="18.5" y="52" width="17" height="28" rx="3"/>'
                '<g class="flacon__brume"><path d="M-6 6c.8 4.7 1.6 5.6 6.5 7-4.9 1.4-5.7 2.3-6.5 7-.8-4.7-1.6-5.6-6.5-7 4.9-1.4 5.7-2.3 6.5-7z"/>'
                '<circle cx="-17" cy="21" r="1.8"/></g></svg>')

# Les propositions de logo ; le CSS n'affiche que celle choisie (html[data-logo]).
# --- Calligrammes : le mot est découpé dans l'objet (F, G) ou dessiné avec des objets (H) ---
# Les découpes (masques SVG) sont définies une seule fois par page, en haut du <body>.
def _mot(x, y, taille, mot="oui klean!"):
    return (f'<text x="{x}" y="{y}" text-anchor="middle" '
            f'style="font:800 {taille}px var(--titres);letter-spacing:-.05em">{mot}</text>')

def _masque(nom, contenu):
    return (f'<mask id="m-{nom}" maskUnits="userSpaceOnUse" x="-60" y="-60" width="440" height="300">'
            f'<rect x="-60" y="-60" width="440" height="300" fill="#fff"/>{contenu}</mask>')

def _trous_eponge():
    """Les trous de l'éponge : les gros dessinent « oui », les petits font la texture.
    Tirage fixe (graine 14) : le dessin reste le même à chaque build."""
    import math, random
    alea = random.Random(14)

    def le_long(points, pas=13.5):
        """Points régulièrement espacés le long d'une ligne brisée."""
        out, reste = [points[0]], 0.0
        for (x1, y1), (x2, y2) in zip(points, points[1:]):
            d = math.hypot(x2 - x1, y2 - y1)
            t = pas - reste
            while t <= d:
                out.append((x1 + (x2 - x1) * t / d, y1 + (y2 - y1) * t / d))
                t += pas
            reste = d - (t - pas)
        return out

    def arc(cx, cy, r, a1, a2, n=24):
        return [(cx + r * math.cos(a1 + (a2 - a1) * k / n), cy + r * math.sin(a1 + (a2 - a1) * k / n)) for k in range(n + 1)]

    squelette = (
        [(60 + 22 * math.cos(-1.9 + k * math.tau / 10), 92 + 22 * math.sin(-1.9 + k * math.tau / 10)) for k in range(10)]  # o
        + le_long([(98, 70), (98, 98)] + arc(114, 98, 16, math.pi, 0)[1:])                                                  # u, le bol
        + le_long([(130, 70), (130, 116)], pas=11.5)                                                                         # u, le fût
        + le_long([(162, 74), (162, 116)], pas=14)                                                                           # i
    )
    gros = []
    for x, y in squelette:
        if all(math.hypot(x - a, y - b) > 11 for a, b, _ in gros):
            gros.append((x + alea.uniform(-1.4, 1.4), y + alea.uniform(-1.4, 1.4), alea.uniform(3.7, 5.5)))
    gros.append((162.6, 53.5, 5.6))                                                                                              # le point du i
    petits = []
    for _ in range(4000):
        if len(petits) >= 44:
            break
        x, y, r = alea.uniform(12, 188), alea.uniform(44, 138), alea.uniform(1.2, 3.3)
        if (x < 20 or x > 180) and y > 128:
            continue  # coins arrondis
        if all(math.hypot(x - a, y - b) - r - c >= 5.5 for a, b, c in gros) and \
           all(math.hypot(x - a, y - b) - r - c >= 4 for a, b, c in petits):
            petits.append((x, y, r))
    return "".join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}"/>' for x, y, r in gros + petits)


DEFS = ('<svg class="defs" aria-hidden="true" focusable="false"><defs>'
        + _masque("eponge", _trous_eponge())
        + _masque("maison", _mot(150, 133, 56))
        + _masque("maison-i", _mot(50, 85, 32, "oui"))
        + '</defs></svg>')

# F : une éponge dont les trous écrivent « oui », suivie de « klean! ».
EPONGE = ('<svg class="eponge" viewBox="0 0 200 150" aria-hidden="true">'
          '<path d="M4 16A12 12 0 0 1 16 4h168a12 12 0 0 1 12 12v16H4z"/>'
          '<path class="vif" mask="url(#m-eponge)" d="M4 36h192v94a16 16 0 0 1-16 16H20A16 16 0 0 1 4 130z"/></svg>')
MAISON = ('<svg class="maison" viewBox="0 -24 300 186" aria-hidden="true">'
          '<path class="vif" d="M219 34V14a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v26z"/>'
          '<path class="vif" d="M146 9.4a10 10 0 0 1 8 0l136 52c4 1.5 3 6.6-1.3 6.6H11.3C7 68 6 62.9 10 61.4z"/>'
          '<path mask="url(#m-maison)" d="M16 76h268v68a14 14 0 0 1-14 14H30a14 14 0 0 1-14-14z"/>'
          '<g class="bulles"><circle cx="241" cy="-2" r="4.5"/><circle cx="256" cy="-15" r="6.5"/></g></svg>')
MAISON_I = ('<svg class="maison" viewBox="0 0 100 100" aria-hidden="true">'
            '<path class="vif" d="M68 30V14a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v20z"/>'
            '<path class="vif" d="M47 5.6a6 6 0 0 1 6 0l41 29c2.4 1.7 1.6 5.4-1.6 5.4H7.6C4.4 40 3.6 36.3 6 34.6z"/>'
            '<path mask="url(#m-maison-i)" d="M12 46h76v38a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10z"/></svg>')
# H : le « o » est une bulle, le « u » un seau, le « i » un vaporisateur.
OBULLE = ('<svg class="obulle" viewBox="0 0 58 58" aria-hidden="true"><circle cx="29" cy="29" r="23"/>'
          '<path class="obulle__reflet" d="M7.4 21.1A23 23 0 0 1 19.3 8.2"/></svg>')
SEAU = ('<svg class="seau" viewBox="0 0 60 72" aria-hidden="true"><path class="seau__anse" d="M7 22C7 0 53 0 53 22"/>'
        '<path d="M1 19h12l4 39c.2 1.5 1.2 2 2.6 2h20.8c1.4 0 2.4-.5 2.6-2l4-39h12l-6 46c-.6 4.4-3.6 7-8 7H15c-4.4 0-7.4-2.6-8-7z"/></svg>')

LOGOS_TOUS = ('<span class="logo-a" aria-hidden="true">ou<b class="bang">!</b>klean<b>!</b></span>'
         '<span class="logo-b" aria-hidden="true">ou{{eclat}}klean{{eclat}}</span>'
         '<span class="logo-c" aria-hidden="true"><span class="bulle">oui</span>klean<b>!</b></span>'
         '<span class="logo-d" aria-hidden="true"><span class="savon"><span>oui</span></span>klean<b>!</b></span>'
         '<span class="logo-e">We K{{flacon_l}}ean<b>!</b></span>'
         '<span class="logo-f" aria-hidden="true">{{eponge}}klean<b>!</b></span>'
         '<span class="logo-g" aria-hidden="true">{{maison}}</span>'
         '<span class="logo-h" aria-hidden="true">{{obulle}}{{seau}}{{flacon}}klean<b>!</b></span>')
# Sans le sélecteur de maquette, la page ne contient que le logo choisi.
LOGOS = LOGOS_TOUS if SELECTEUR else re.search(r'<span class="logo-%s".*?</span>(?=<span class="logo-|$)' % LOGO, LOGOS_TOUS).group(0)


def _prix(n):
    return f"{n:g}".replace(".", ",")

# Les prix « à partir de » de l'accueil viennent des tarifs : ils changent avec eux.
PRIX = {
    "prix_location": _prix(min(TARIFS["conciergerie"]["menage"].values())),
    "prix_bureaux": _prix(TARIFS["bureaux"]["taux"]),
    "prix_domicile": _prix(TARIFS["particuliers"]["taux"]),
    "prix_domicile_net": _prix(TARIFS["particuliers"]["taux"] * (1 - TARIFS["particuliers"]["credit"] / 100)),
    "credit": _prix(TARIFS["particuliers"]["credit"]),
}


def _clients():
    """La section « Ils nous confient leur ménage » : les clients nommés, puis les vrais avis s'il y en a."""
    if not CLIENTS and not AVIS:
        return ""
    import html as h
    note = (f'<p class="clients__note">{h.escape(NOTE_GOOGLE["note"])}&nbsp;/&nbsp;5 sur Google · {NOTE_GOOGLE["nombre"]}&nbsp;avis</p>'
            if NOTE_GOOGLE else "")
    noms = "".join(f"<li>{h.escape(c)}</li>" for c in CLIENTS)
    avis = "".join(f'<figure class="avis"><blockquote>{h.escape(a["texte"])}</blockquote>'
                   f'<figcaption>{h.escape(a["prenom"])} · {h.escape(a["cas"])}</figcaption></figure>' for a in AVIS)
    intro = "Les conciergeries qui nous confient le ménage de leurs logements entre deux voyageurs." if CLIENTS else ""
    return ('<section class="bloc bloc--accueil clients" aria-labelledby="clients-t"><div class="wrap">'
            f'<div class="bloc__tete"><h2 id="clients-t">Ils nous confient leur ménage</h2><div class="apparait"><p>{intro}</p>{note}</div></div>'
            + (f'<ul class="clients__noms apparait">{noms}</ul>' if CLIENTS else "")
            + (f'<div class="clients__avis apparait">{avis}</div>' if AVIS else "")
            + "</div></section>")


def faq_jsonld(page):
    """Les questions déclarées à Google reprennent, mot pour mot, les questions et réponses affichées ([data-faq])."""
    import html as h
    bloc = re.search(r"<div[^>]*data-faq[^>]*>(.*?)</div>", page, re.S)
    if not bloc:
        return page
    propre = lambda x: re.sub(r"\s+", " ", h.unescape(re.sub(r"<[^>]+>", "", x))).strip()
    qr = [{"@type": "Question", "name": propre(q), "acceptedAnswer": {"@type": "Answer", "text": propre(r)}}
          for q, r in re.findall(r"<summary>(.*?)</summary>\s*(.*?)</details>", bloc.group(1), re.S)]
    js = json.dumps({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": qr}, ensure_ascii=False)
    return page.replace("</main>", f'<script type="application/ld+json">{js}</script>\n</main>', 1)


def jetons(s):
    """Remplace les raccourcis communs à toutes les pages."""
    wa = f"https://wa.me/{TEL_INTERNATIONAL}?text={quote(MESSAGE_WA)}"
    for k, v in PRIX.items():
        s = s.replace("{{" + k + "}}", v)
    s = s.replace("{{clients}}", _clients())
    s = s.replace("{{marque}}", MARQUE).replace("{{oui}}", OUI)
    s = re.sub(r"\{\{icon:(\w+)\}\}", lambda m: ICONS[m.group(1)], s)
    s = s.replace("{{logo}}", LOGOS).replace("{{eclat}}", ECLAT).replace("{{flacon_l}}", FLACON_L).replace("{{flacon}}", FLACON).replace("{{defs}}", DEFS)
    for jeton, svg in (("eponge", EPONGE), ("maison_i", MAISON_I), ("maison", MAISON),
                       ("obulle", OBULLE), ("seau", SEAU)):
        s = s.replace("{{" + jeton + "}}", svg)
    return (s.replace("{{accent_hex}}", COULEURS[COULEUR].replace("#", "%23")).replace("{{vif_hex}}", VIFS.get(COULEUR, COULEURS[COULEUR]).replace("#", "%23"))
             .replace("{{wa}}", wa).replace("{{wa_nu}}", f"https://wa.me/{TEL_INTERNATIONAL}")
             .replace("{{tel}}", f"tel:+{TEL_INTERNATIONAL}").replace("{{tel_affiche}}", TEL_AFFICHE)
             .replace("{{tel_intl}}", TEL_INTERNATIONAL).replace("{{nom}}", NOM).replace("{{email}}", EMAIL)
             .replace("{{horaires}}", HORAIRES).replace("{{facebook}}", FACEBOOK).replace("{{instagram}}", INSTAGRAM)
             .replace("{{offre_titre}}", OFFRE["titre"]).replace("{{offre_Titre}}", OFFRE["titre"][:1].upper() + OFFRE["titre"][1:])
             .replace("{{offre_condition}}", OFFRE["condition"]).replace("{{offre_Condition}}", OFFRE["condition"][:1].upper() + OFFRE["condition"][1:]).replace("{{offre_validite}}", str(OFFRE["validite_mois"]))
             .replace("{{offre_fin}}", f"Offre valable jusqu’au {OFFRE['fin']}." if OFFRE["fin"] else "")
             .replace("{{tarifs}}", json.dumps(TARIFS, ensure_ascii=False, separators=(",", ":"))))


def build():
    site = SITE_URL.rstrip("/") + "/"
    u = urlparse(site)
    head = (PARTS / "head.html").read_text()
    header = (PARTS / "header.html").read_text()
    footer = (PARTS / "footer.html").read_text()
    selecteur = (PARTS / "selecteur.html").read_text() if SELECTEUR else ""
    pages = []
    for src in sorted(SRC.glob("*.html")):
        raw = src.read_text()
        m = re.match(r"\s*<!--(.*?)-->\s*", raw, re.S)
        meta = dict(re.findall(r"^\s*(\w+):\s*(.+?)\s*$", m.group(1), re.M))
        body = raw[m.end():]
        if not FORFAIT_PARTICULIERS:
            body = re.sub(r"<!-- forfait -->.*?<!-- /forfait -->\s*", "", body, flags=re.S)
        page = meta.get("page", "")
        h = re.sub(r"\{\{cur:(\w+)\}\}", lambda x: ' aria-current="page"' if x.group(1) == page else "", header)
        is404 = src.name == "404.html"
        cache = is404 or meta.get("index") == "non"
        url = site + ("" if src.name == "index.html" else src.name)
        # La 404 est servie à n'importe quelle adresse : <base> y rétablit les chemins.
        base = f'<base href="{u.path}">\n' if is404 else ""
        if cache:
            base += '<meta name="robots" content="noindex">\n'
        hd = (head.replace("{{title}}", meta["title"]).replace("{{desc}}", meta["desc"])
                  .replace("{{url}}", url).replace("{{site}}", site).replace("{{base}}", base))
        if not cache:
            pages.append(url)
        out = (
            f'<!doctype html>\n<html lang="fr" data-couleur="{COULEUR}" data-logo="{LOGO}" data-envoi="{ENVOI_API}"{" data-selecteur" if SELECTEUR else ""}>\n<head>\n' + hd + "</head>\n"
            + "<body" + (f' class="{meta["body"]}"' if meta.get("body") else "") + ">\n"
            + h + '<main id="main">\n' + body.strip() + "\n</main>\n" + footer + selecteur + "</body>\n</html>\n"
        )
        # L'offre de bienvenue (fenêtre, bandeau, conditions) : retirée partout si elle n'est pas active,
        # et la fenêtre ne s'ouvre pas sur les pages non indexées (mentions légales, archive du logo).
        if not OFFRE["active"]:
            out = re.sub(r"<!-- offre -->.*?<!-- /offre -->\s*", "", out, flags=re.S)
        elif cache:
            out = re.sub(r"<!-- fenetre -->.*?<!-- /fenetre -->\s*", "", out, flags=re.S)
        # Une empreinte du fichier dans l'adresse : après une mise à jour, les navigateurs rechargent le style et le script.
        for f in ("assets/css/main.css", "assets/js/calculs.js", "assets/js/site.js"):
            out = out.replace(f'{f}"', f'{f}?v={hashlib.md5((ROOT / f).read_bytes()).hexdigest()[:8]}"')
        (ROOT / src.name).write_text(faq_jsonld(jetons(out.replace("{{site}}", site))))
        print("✓", src.name)

    # Le service d'envoi (envoi/) lit les mêmes prix et les mêmes réglages que le site.
    envoi = ROOT / "envoi"
    if envoi.is_dir():
        (envoi / "reglages.json").write_text(json.dumps({
            "nom": NOM, "site": site, "email": EMAIL, "tel_affiche": TEL_AFFICHE, "tel_intl": TEL_INTERNATIONAL,
            "offre": OFFRE, "tarifs": TARIFS, "accent": VIFS.get(COULEUR, COULEURS[COULEUR]),
        }, ensure_ascii=False, indent=2) + "\n")
        print("✓ envoi/reglages.json")

    today = date.today().isoformat()
    urls = "".join(f"  <url><loc>{x}</loc><lastmod>{today}</lastmod></url>\n" for x in pages)
    (ROOT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "</urlset>\n")
    (ROOT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {site}sitemap.xml\n")
    (ROOT / ".nojekyll").write_text("")
    cname = ROOT / "CNAME"
    if u.hostname.endswith("github.io"):
        cname.unlink(missing_ok=True)
    else:
        cname.write_text(u.hostname + "\n")
        print("✓ CNAME", u.hostname)
    print("✓ sitemap.xml, robots.txt —", site)
    print("✓ Tarifs : grille tarifaire We Klean de décembre 2026 (TARIFS, en haut de outils/build.py)")
    if OFFRE["active"] and not ENVOI_API:
        print("⚠️  Envoi des e-mails : ENVOI_API est vide. En ligne, la fenêtre de l'offre et les boutons e-mail restent cachés.")
    if EMAIL.endswith("@weklean.fr"):
        print("⚠️  E-mail : " + EMAIL + " ne reçoit rien tant que le domaine weklean.fr et sa boîte mail ne sont pas créés.")


if __name__ == "__main__":
    build()
