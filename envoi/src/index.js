// We Klean — le service d'envoi des e-mails (Cloudflare Worker + Brevo).
//
//   POST /offre    { email, nom, tel, offres, site_web }          → le code de bienvenue, par e-mail
//   POST /devis    { type, valeurs | profil…, contact, code }      → la demande à l'équipe, une copie au client s'il a laissé son e-mail
//   POST /contact  { sujet, message | presentation, ville, nom, email } → le message à l'équipe, un accusé de réception au client
//
// Sur le site, l'envoi par e-mail part d'abord, puis WhatsApp s'ouvre avec le message déjà écrit.
// Rien de ce qu'envoie le navigateur n'est recopié tel quel dans un e-mail adressé au client :
// les prix sont recalculés ici (assets/js/calculs.js), les choix sont pris dans des listes connues,
// le prénom et le code sont vérifiés. Les textes libres (devis, message, candidature) ne partent qu'à l'équipe.
import '../../assets/js/calculs.js';
import R from '../reglages.json';

const K = globalThis.OK_CALCULS;
const EMAIL_OK = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
const PRENOM_OK = /^\p{L}[\p{L}' .-]{0,39}$/u;
const NOM_OK = /^[\p{L}\p{N}][\p{L}\p{N}&'’ .,()-]{1,79}$/u;   // nom ou entreprise : pas de lien ni de balise
const CODE_OK = /^OUI-[A-Z0-9]{6}$/;

// Les choix du formulaire de devis (src/devis.html). Une puce ajoutée là-bas doit l'être ici aussi.
const DEMANDE = {
  profil: ['Particulier', 'Propriétaire ou conciergerie', 'Entreprise ou commerce'],
  prestation: ['Ménage régulier', 'Repassage', 'Emménagement ou déménagement', 'Canapé', 'Moquettes',
    'Avant ou après traitement des punaises de lit', 'Ménage entre deux voyageurs', 'Linge de maison',
    'Entretien des bureaux', 'Entretien d’un commerce', 'Hôtel ou résidence', 'Fin de chantier ou remise en état',
    'Vitres', 'Grand nettoyage'],
  rythme: ['Une seule fois', 'Chaque semaine', 'Tous les quinze jours', 'Selon les réservations', 'Plusieurs fois par semaine'],
};
// Les sujets de la page « Nous écrire » (src/contact.html). « Je voudrais un devis » mène au formulaire de devis.
const SUJETS = { question: 'Une question sur vos services', client: 'Un ménage déjà prévu avec vous', equipe: 'Je voudrais rejoindre l’équipe', autre: 'Autre chose' };
const SIMULATEUR = { conciergerie: 'locations.html#simulateur', bureaux: 'entreprises.html#simulateur', particuliers: 'particuliers.html#forfait' };
const ENVOIS = { '/offre': offre, '/devis': devis, '/contact': contact };
const ECHEC = 'L’envoi n’a pas abouti. Réessayez dans un instant, ou écrivez-nous sur WhatsApp.';

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const origine = req.headers.get('Origin') || '';
    const permis = origines(env).includes(origine);
    const cors = permis ? { 'Access-Control-Allow-Origin': origine, Vary: 'Origin' } : { Vary: 'Origin' };

    if (req.method === 'OPTIONS') {
      return new Response(null, { status: permis ? 204 : 403, headers: { ...cors,
        'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } });
    }
    if (req.method === 'GET' && url.pathname === '/') return json({ ok: true, service: `${R.nom} · envoi des e-mails` }, 200, cors);
    if (req.method !== 'POST' || !Object.hasOwn(ENVOIS, url.pathname)) return json({ ok: false, message: 'Adresse inconnue.' }, 404, cors);
    if (!permis) return json({ ok: false, message: 'Origine refusée.' }, 403, cors);

    if (env.LIMITE) {
      const { success } = await env.LIMITE.limit({ key: `${req.headers.get('CF-Connecting-IP') || '?'}${url.pathname}` });
      if (!success) return json({ ok: false, message: 'Trop de demandes d’un coup : réessayez dans une minute.' }, 429, cors);
    }
    let d;
    try { d = await req.json(); } catch { return json({ ok: false, message: 'Demande illisible.' }, 400, cors); }
    if (!d || typeof d !== 'object') return json({ ok: false, message: 'Demande illisible.' }, 400, cors);
    if (d.site_web) return json({ ok: true }, 200, cors);   // le champ piège n'est rempli que par les robots

    try {
      const r = await ENVOIS[url.pathname](d, env, ctx);
      return json(r, r.ok ? 200 : 400, cors);
    } catch (e) {
      console.error(e && e.stack || e);
      return json({ ok: false, message: ECHEC }, 502, cors);
    }
  },
};

// ── Les deux envois ───────────────────────────────────────────────────────

async function offre(d, env, ctx) {
  const email = String(d.email || '').trim().toLowerCase();
  if (!EMAIL_OK.test(email) || email.length > 120) return { ok: false, message: 'Cette adresse e-mail semble incomplète.' };
  const nom = String(d.nom || '').trim().replace(/\s+/g, ' ');
  const tel = String(d.tel || '').replace(/[^\d+]/g, '').slice(0, 16);
  if (!NOM_OK.test(nom)) return { ok: false, message: 'Indiquez votre nom ou celui de votre entreprise.' };
  if (tel.replace(/\D/g, '').length < 9) return { ok: false, message: 'Ce numéro de téléphone semble incomplet.' };
  if (!R.offre.active) return { ok: false, message: 'L’offre de bienvenue est terminée.' };

  // Une adresse déjà inscrite reçoit de nouveau le même code.
  let code = null, depuis = null;
  const existant = await brevo(env, `/contacts/${encodeURIComponent(email)}`, null, 'GET');
  const a = existant.ok && existant.data && existant.data.attributes || {};
  if (CODE_OK.test(a.CODE_OFFRE || '')) { code = a.CODE_OFFRE; depuis = a.DATE_CODE || null; }
  if (!code) code = nouveauCode();
  const envoi = depuis ? new Date(depuis) : new Date();
  const fin = new Date(envoi); fin.setMonth(fin.getMonth() + Number(R.offre.validite_mois || 3));

  const listes = [env.LISTE_OFFRE, d.offres ? env.LISTE_BONS_PLANS : null].filter(Boolean).map(Number);
  const attributs = { CODE_OFFRE: code, DATE_CODE: envoi.toISOString().slice(0, 10), NOM_OU_SOCIETE: nom, TELEPHONE: tel, ...(d.offres ? { BONS_PLANS: true } : {}) };
  const fiche = { email, attributes: attributs, listIds: listes, updateEnabled: true };
  let c = await brevo(env, '/contacts', fiche);
  // Premier envoi : les attributs n'existent pas encore dans Brevo. On les crée, puis on réessaie.
  if (!c.ok && await preparerAttributs(env)) c = await brevo(env, '/contacts', fiche);
  // Toujours refusé : on garde au moins le contact et ses listes.
  if (!c.ok) c = await brevo(env, '/contacts', { email, listIds: listes, updateEnabled: true });
  if (!c.ok) console.warn('Contact Brevo non enregistré', c.status, JSON.stringify(c.data));

  const m = mailCode(code, fin, nom);
  await mail(env, { a: email, sujet: m.sujet, html: m.html, texte: m.texte, tags: ['offre'] });
  if (env.DESTINATAIRE && env.NOTIFIER_OFFRE === 'oui') {
    const n = mailEquipeCode({ email, nom, tel }, code, fin, !!d.offres);
    ctx.waitUntil(mail(env, { a: env.DESTINATAIRE, sujet: n.sujet, html: n.html, texte: n.texte, repondre: { email }, tags: ['offre-equipe'] }).catch((e) => console.error(e)));
  }
  return { ok: true };
}

// La demande part toujours à l'équipe ; le client en reçoit une copie s'il a laissé son e-mail.
async function devis(d, env, ctx) {
  if (!env.DESTINATAIRE) throw new Error('DESTINATAIRE manquant dans wrangler.toml');
  const c = coordonnees(d.contact);
  const code = CODE_OK.test(String(d.code || '')) ? d.code : '';

  let fiche;
  if (d.type === 'demande') {
    fiche = demande(d);
    if (!fiche) return { ok: false, message: 'Choisissez au moins une prestation.' };
  } else {
    const r = K.calculer(d.type, R.tarifs, d.valeurs);
    if (!r) return { ok: false, message: 'Simulateur inconnu.' };
    fiche = estimation(r);
  }

  const equipe = mailEquipe(fiche, c, code, d.type === 'demande' ? String(d.detail || '').slice(0, 1500) : '');
  await mail(env, { a: env.DESTINATAIRE, sujet: equipe.sujet, html: equipe.html, texte: equipe.texte,
    repondre: c.email ? { email: c.email, ...(c.prenom ? { name: c.prenom } : {}) } : null, tags: ['devis-equipe'] });
  if (!c.email) return { ok: true, copie: false };
  const client = mailClient(fiche, c, code);
  const copie = await mail(env, { a: c.email, nom: c.prenom, sujet: client.sujet, html: client.html, texte: client.texte, tags: ['devis', d.type] })
    .then(() => true, (e) => { console.error(e); return false; });   // la demande est arrivée : un échec ici n'annule rien
  if (env.LISTE_DEVIS) {
    ctx.waitUntil(brevo(env, '/contacts', { email: c.email, listIds: [Number(env.LISTE_DEVIS)], updateEnabled: true }).catch(() => {}));
  }
  return { ok: true, copie };
}

// Un message de la page « Nous écrire » : à l'équipe, et un accusé de réception au client s'il a laissé son e-mail.
async function contact(d, env) {
  if (!env.DESTINATAIRE) throw new Error('DESTINATAIRE manquant dans wrangler.toml');
  const sujet = Object.hasOwn(SUJETS, d.sujet) ? d.sujet : '';
  if (!sujet) return { ok: false, message: 'Choisissez le sujet de votre message.' };
  const candidature = sujet === 'equipe';
  const texte = String((candidature ? d.presentation : d.message) || '').trim().slice(0, 1500);
  if (!texte) return { ok: false, message: candidature ? 'Dites-nous quelques mots sur vous.' : 'Écrivez votre message.' };
  const nom = String(d.nom || '').trim().replace(/\s+/g, ' ');
  if (!NOM_OK.test(nom)) return { ok: false, message: 'Indiquez votre prénom et votre nom.' };
  const ville = candidature ? String(d.ville || '').trim().replace(/\s+/g, ' ').slice(0, 80) : '';
  const { email } = coordonnees({ email: d.email });

  const m = mailEquipeContact({ sujet, texte, nom, ville, email });
  await mail(env, { a: env.DESTINATAIRE, sujet: m.sujet, html: m.html, texte: m.texte,
    repondre: email ? { email, name: nom } : null, tags: [candidature ? 'candidature-equipe' : 'contact-equipe'] });
  if (!email) return { ok: true, copie: false };
  const a = mailAccuse(candidature, nom);
  const copie = await mail(env, { a: email, sujet: a.sujet, html: a.html, texte: a.texte, tags: [candidature ? 'candidature' : 'contact'] })
    .then(() => true, (e) => { console.error(e); return false; });
  return { ok: true, copie };
}

// ── Lecture prudente de ce qu'envoie le navigateur ─────────────────────────

function coordonnees(x) {
  x = x && typeof x === 'object' ? x : {};
  const email = String(x.email || '').trim().toLowerCase();
  const prenom = String(x.prenom || '').trim().replace(/\s+/g, ' ');
  const tel = String(x.tel || '').replace(/[^\d+]/g, '').slice(0, 16);
  const cp = String(x.cp || '').replace(/\s/g, '');
  const societe = String(x.societe || '').trim().replace(/\s+/g, ' ');
  return {
    email: EMAIL_OK.test(email) && email.length <= 120 ? email : '',
    prenom: PRENOM_OK.test(prenom) ? prenom : '',
    tel: tel.replace(/\D/g, '').length >= 9 ? tel : '',
    cp: /^\d{5}$/.test(cp) ? cp : '',
    societe: NOM_OK.test(societe) ? societe : '',
  };
}

function demande(d) {
  const dans = (liste, v) => (liste.includes(v) ? v : '');
  const prestations = (Array.isArray(d.prestations) ? d.prestations : []).filter((p, i, t) => DEMANDE.prestation.includes(p) && t.indexOf(p) === i);
  if (!prestations.length) return null;
  const profil = dans(DEMANDE.profil, d.profil), rythme = dans(DEMANDE.rythme, d.rythme);
  const resume = [['Vous êtes', profil], ['Prestations', prestations.join(', ')], ['Rythme', rythme]].filter((l) => l[1]);
  return { demande: true, nom: 'Demande de devis', resume, message: ['Bonjour We Klean, je souhaite un devis.', ''].concat(resume.map((l) => `${l[0]} : ${l[1]}`)) };
}

function estimation(r) {
  return { demande: false, type: r.type, nom: r.nom, prix: r.prix, unite: r.unite, lignes: r.lignes, bas: r.bas, resume: r.resume, estimation: r.estimation, message: r.message };
}

function nouveauCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', o = new Uint8Array(6);
  crypto.getRandomValues(o);
  return 'OUI-' + Array.from(o, (n) => A[n % A.length]).join('');
}

// ── Les e-mails ────────────────────────────────────────────────────────────
// Même allure que la lettre « bons plans » (kit-marketing/emails) : les couleurs et les polices du site,
// l'en-tête blanc au logo, le bloc encre « Ménage terminé », la fin rose poudré au « oui ».
// Gmail et Outlook remplacent les polices par Arial : la mise en page tient quand même.

const FOND = '#FAF7F5', BLANC = '#FFFFFF', ENCRE = '#14171A', GRIS = '#5A6068', ROSE = '#A84B67', POUDRE = '#EFDCD8', VOILE = '#F3E6E3', TRAIT = '#E1E1E1';
const ENCRE_TRAIT = '#34393E', ENCRE_CLAIR = '#24282C';   // sur le bloc encre
const TITRE = "'Bricolage Grotesque',Arial,Helvetica,sans-serif", TEXTE = 'Figtree,Arial,Helvetica,sans-serif';

const telLisible = (t) => (/^0\d{9}$/.test(t) ? t.replace(/(\d{2})(?=\d)/g, '$1 ') : t);
const telIntl = (t) => { const d = String(t).replace(/\D/g, ''); return /^0\d{9}$/.test(d) ? '33' + d.slice(1) : d; };
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const euros = (n) => K.euros(n);
const dateLongue = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
const heure = (d) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(':', ' h ');
const recuLe = () => { const d = new Date(); return `le ${dateLongue(d)} à ${heure(d)}`; };
const wa = (lignes, numero = R.tel_intl) => `https://wa.me/${numero}?text=${encodeURIComponent(lignes.join('\n'))}`;
const lien = (chemin, code) => R.site + chemin.replace(/(#|$)/, (m) => (code ? `?code=${code}` : '') + m);
const site = (chemin = '') => R.site + chemin;
const img = (nom) => site('assets/img/email/' + nom);
const domaine = R.site.replace(/^https?:\/\//, '').replace(/\/$/, '');
const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const bang = `<span style="color:${ROSE};">!</span>`;
const valeur = (v) => (typeof v === 'number' ? `${euros(v)}&nbsp;€` : v && v.html ? v.html : esc(v));   // { html } : déjà prêt (un lien)
const bonjour = (nom) => (nom ? `Bonjour ${esc(nom)},` : 'Bonjour,');
const telLien = `<a href="tel:+${R.tel_intl}" style="color:${ENCRE};font-weight:700;text-decoration:underline;white-space:nowrap;">${esc(R.tel_affiche)}</a>`;
const souligne = (href, texte) => `<a href="${esc(href)}" style="color:${ENCRE};font-weight:700;text-decoration:underline;">${texte}</a>`;

// ── Les briques ──

const surtitre = (texte, couleur = ROSE) => `<div style="margin:0 0 10px;font:700 12px/1.3 ${TEXTE};letter-spacing:2.2px;text-transform:uppercase;color:${couleur};">${texte}</div>`;
const h1 = (html) => `<h1 class="h1" style="margin:0 0 16px;font:800 38px/1.05 ${TITRE};letter-spacing:-1.3px;color:${ENCRE};">${html}</h1>`;
const h2 = (html, couleur = ENCRE) => `<div class="h2" style="margin:0 0 18px;font:800 27px/1.1 ${TITRE};letter-spacing:-.8px;color:${couleur};">${html}</div>`;
const p = (html, couleur = ENCRE) => `<p style="margin:0 0 14px;font:16px/1.6 ${TEXTE};color:${couleur};">${html}</p>`;
const petit = (html) => `<p style="margin:16px 0 0;font:13px/1.55 ${TEXTE};color:${GRIS};">${html}</p>`;
const espace = (h) => `<div style="height:${h}px;line-height:${h}px;font-size:0;">&nbsp;</div>`;

function bouton(href, texte, style = 'plein') {
  const fond = style === 'plein' ? ENCRE : BLANC, couleur = style === 'plein' ? BLANC : ENCRE;
  const bord = style === 'plein' ? '' : `border:1.5px solid ${ENCRE};`;
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;margin:0 8px 10px 0;"><tr><td style="border-radius:999px;background:${fond};"><a href="${esc(href)}" style="display:inline-block;padding:15px 24px;border-radius:999px;${bord}font:700 15px/1 ${TEXTE};color:${couleur};text-decoration:none;">${texte}&nbsp;&rarr;</a></td></tr></table>`;
}
const lienFleche = (href, texte) => `<a href="${esc(href)}" style="font:700 15px/1.4 ${TEXTE};color:${ROSE};text-decoration:none;border-bottom:2px solid ${ROSE};">${texte}&nbsp;&rarr;</a>`;

// Une fiche « libellé · valeur » sur fond blanc. Les valeurs sont échappées ici.
function fiche(lignes) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BLANC};border-radius:20px;"><tr><td style="padding:4px 22px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lignes.map((l, i) => {
    const trait = i ? `border-top:1px solid ${TRAIT};` : '';
    return `<tr><td width="40%" valign="top" style="padding:13px 12px 13px 0;${trait}font:14px/1.45 ${TEXTE};color:${GRIS};">${esc(l[0])}</td><td valign="top" style="padding:13px 0;${trait}font:600 15px/1.45 ${TEXTE};color:${ENCRE};">${valeur(l[1])}</td></tr>`;
  }).join('')}</table>
</td></tr></table>`;
}

// Des étapes numérotées : c'est vraiment une suite (ce qui se passe après l'envoi).
function etapes(liste) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${liste.map(([titre, texte], i) => `
<tr><td width="46" valign="top" style="padding:0 0 18px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="30" height="30" align="center" valign="middle" style="width:30px;height:30px;border-radius:999px;background:${ROSE};font:800 14px/30px ${TITRE};color:${BLANC};">${i + 1}</td></tr></table></td>
<td valign="top" style="padding:4px 0 18px;font:15px/1.55 ${TEXTE};color:${GRIS};"><div style="margin:0 0 2px;font:700 16px/1.35 ${TEXTE};color:${ENCRE};">${titre}</div>${texte}</td></tr>`).join('')}
</table>`;
}

// Le texte libre d'un visiteur, pour l'équipe seulement.
function citation(texte) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BLANC};border-radius:20px;"><tr><td style="padding:16px 22px 20px;">
<div style="font:800 46px/.8 ${TITRE};color:${ROSE};">&ldquo;</div>
<div style="font:16px/1.6 ${TEXTE};color:${ENCRE};white-space:pre-wrap;">${esc(texte)}</div>
</td></tr></table>`;
}

// Le bon « 1er ménage offert », comme dans la lettre « bons plans ».
function coupon(code, ligne, lienDevis) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px dashed ${ROSE};border-radius:22px;background:${BLANC};"><tr>
<td class="col talon" width="140" align="center" valign="middle" style="padding:22px 14px;background:${ROSE};border-radius:20px 0 0 20px;">
<div style="font:800 44px/.9 ${TITRE};letter-spacing:-2px;color:${BLANC};">1<sup style="font-size:19px;letter-spacing:0;">er</sup></div>
<div style="padding-top:6px;font:800 18px/1.1 ${TITRE};color:${BLANC};">ménage<br>offert</div>
</td>
<td class="col" valign="middle" style="padding:20px 22px;font:14px/1.5 ${TEXTE};color:${GRIS};">
<div style="margin:0 0 4px;">Votre code de bienvenue</div>
<div style="margin:0 0 8px;font:700 25px/1.3 'Courier New',Courier,monospace;letter-spacing:3px;color:${ENCRE};">${code}</div>
<div style="margin:0 0 ${lienDevis ? 12 : 0}px;">${ligne}</div>
${lienDevis ? lienFleche(lienDevis, 'Utiliser mon code') : ''}
</td></tr></table>`;
}

// Le prix du simulateur, sur le bloc encre.
function cartePrix(f) {
  const ligne = (a, b, i) => `<tr><td style="padding:10px 0;border-top:1px solid ${ENCRE_TRAIT};font:14.5px/1.4 ${TEXTE};color:${VOILE};">${esc(a)}</td><td align="right" style="padding:10px 0 10px 12px;border-top:1px solid ${ENCRE_TRAIT};font:700 14.5px/1.4 ${TEXTE};color:${BLANC};white-space:nowrap;">${valeur(b)}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${ENCRE};border-radius:22px;"><tr><td style="padding:26px 26px 22px;">
${surtitre(esc(f.nom), POUDRE)}
<div style="margin:2px 0 4px;font:800 54px/1 ${TITRE};letter-spacing:-2px;color:${BLANC};">${euros(f.prix)}&nbsp;€</div>
<div style="margin:0 0 18px;font:15px/1.4 ${TEXTE};color:${VOILE};">${esc(f.unite)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${f.lignes.map((l, i) => ligne(l[0], l[1], i)).join('')}</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;background:${ENCRE_CLAIR};border-radius:14px;"><tr>
<td style="padding:14px 16px;font:700 15px/1.3 ${TEXTE};color:${BLANC};">${esc(f.bas[0])}</td>
<td align="right" style="padding:14px 16px;font:800 17px/1.3 ${TITRE};color:${POUDRE};white-space:nowrap;">${esc(f.bas[1])}</td>
</tr></table>
</td></tr></table>`;
}

// La particularité We Klean (12/12/2026) : à chaque fin de ménage, les photos et un rapport.
function blocRapport() {
  const vignettes = [['rapport-chambre.jpg', 'Chambre faite'], ['rapport-cuisine.jpg', 'Cuisine faite'], ['rapport-sejour.jpg', 'Séjour fait']].map(([f, alt], i) =>
    `<td width="32%" valign="top"><img src="${img(f)}" width="150" alt="${alt}" style="display:block;width:100%;max-width:150px;height:auto;border:0;border-radius:12px;"><div style="padding-top:7px;font:600 12px/1.3 ${TEXTE};color:${GRIS};">${alt}</div></td>`).join('<td width="2%" style="font-size:0;line-height:0;">&nbsp;</td>');
  return { fond: ENCRE, html: `${surtitre('À chaque fin de ménage', POUDRE)}${h2('Vous recevez les photos et un rapport.', BLANC)}
<p style="margin:0 0 22px;font:16px/1.55 ${TEXTE};color:${VOILE};">Chaque pièce en photo, et le rapport du passage&nbsp;: vous voyez le résultat sans vous déplacer, chez vous, dans votre location ou dans vos bureaux.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BLANC};border-radius:22px;"><tr><td style="padding:18px 18px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:14px;"><tr>
<td width="36" valign="middle"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="28" height="28" align="center" valign="middle" style="width:28px;height:28px;border-radius:999px;background:${ROSE};font:700 15px/28px ${TEXTE};color:${BLANC};">&#10003;</td></tr></table></td>
<td valign="middle" style="font:800 18px/1.2 ${TITRE};color:${ENCRE};">Ménage terminé</td>
<td align="right" valign="middle"><span style="display:inline-block;padding:5px 10px;border-radius:999px;background:${FOND};font:600 11px/1 ${TEXTE};letter-spacing:1px;text-transform:uppercase;color:${GRIS};">Exemple</span></td>
</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${vignettes}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;border-top:1px solid ${TRAIT};"><tr><td style="padding-top:13px;font:600 14px/1.4 ${TEXTE};color:${ENCRE};"><span style="color:${ROSE};">+</span>&nbsp; le rapport du passage</td></tr></table>
</td></tr></table>` };
}

// La fin des e-mails clients : la question, et le « oui » au flacon.
function blocFin(titre, texte, boutons) {
  return { fond: POUDRE, html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td class="col" valign="middle">${h2(titre)}${p(texte)}${boutons}</td>
<td class="col fin-oui" width="170" align="right" valign="middle" style="padding:0 0 0 14px;"><img src="${img('oui.png?v=2')}" width="160" alt="Oui." style="display:inline-block;width:160px;height:auto;border:0;"></td>
</tr></table>` };
}

// Le cadre commun. Client : logo et menu du site, pied complet. Équipe : logo et étiquette, pied court.
function cadre({ apercu, sections, equipe = false, etiquette = '' }) {
  const logo = (l, h) => `<img src="${site('assets/img/logo-email.png')}" width="${l}" height="${h}" alt="${esc(R.nom)}" style="display:block;border:0;">`;
  const point = `&nbsp;<span style="color:${ROSE};">&#10022;</span>&nbsp;`;
  const menu = [['particuliers.html', 'Particuliers'], ['locations.html', 'Locations'], ['entreprises.html', 'Bureaux'], ['conseils.html', 'Conseils']]
    .map(([h, t]) => `<a href="${site(h)}" style="color:${ENCRE};text-decoration:none;">${t}</a>`).join(` ${point} `);
  const entete = equipe
    ? `<tr><td style="padding:22px 30px;background:${BLANC};border-radius:26px 26px 0 0;border-bottom:1px solid ${TRAIT};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td valign="middle">${logo(132, 35)}</td>
<td align="right" valign="middle"><span style="display:inline-block;padding:7px 13px;border-radius:999px;background:${VOILE};font:700 11.5px/1 ${TEXTE};letter-spacing:1.4px;text-transform:uppercase;color:${ROSE};">${etiquette}</span></td>
</tr></table></td></tr>`
    : `<tr><td align="center" style="padding:28px 24px 20px;background:${BLANC};border-radius:26px 26px 0 0;border-bottom:1px solid ${TRAIT};">
<a href="${site()}" style="display:inline-block;">${logo(150, 40)}</a>
<div class="menu" style="padding-top:14px;font:600 13.5px/1.9 ${TEXTE};color:${ENCRE};">${menu}</div>
</td></tr>`;
  const liste = sections.filter(Boolean);
  const corps = liste.map((s, i) => {
    const bas = i === liste.length - 1 ? 'border-radius:0 0 26px 26px;' : '';
    if (s.photo) return `<tr><td style="background:${BLANC};font-size:0;line-height:0;">${s.html}</td></tr>`;
    return `<tr><td class="marge" style="padding:${s.haut ?? 38}px 34px ${s.bas ?? 38}px;background:${s.fond || BLANC};${bas}">${s.html}</td></tr>`;
  }).join('\n');
  const pied = equipe
    ? `<b style="font:800 15px/2 ${TITRE};letter-spacing:-.3px;color:${ENCRE};">${esc(R.nom)}${bang}</b><br>
Notification interne, envoyée automatiquement par le site ${esc(domaine)}.<br>
Elle contient des données personnelles&nbsp;: à garder au sein de l’équipe.`
    : `<b style="font:800 15px/2 ${TITRE};letter-spacing:-.3px;color:${ENCRE};">${esc(R.nom)}${bang}</b><br>
<a href="tel:+${R.tel_intl}" style="color:${GRIS};">${esc(R.tel_affiche)}</a> · <a href="mailto:${esc(R.email)}" style="color:${GRIS};">${esc(R.email)}</a> · <a href="${site()}" style="color:${GRIS};">${esc(domaine)}</a><br>
Vous recevez cet e-mail à la suite de votre demande sur ${esc(domaine)}. <a href="${site('mentions-legales.html#donnees')}" style="color:${GRIS};text-decoration:underline;">Vos données</a><br>
Éditeur&nbsp;: VDK Conciergerie, EI, 34 avenue de l’Europe, 69140 Rillieux-la-Pape.`;
  return `<!doctype html>
<html lang="fr" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${esc(R.nom)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Figtree:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  body { margin:0; padding:0; -webkit-text-size-adjust:100%; }
  a { text-decoration:none; }
  @media (max-width:620px) {
    .conteneur { width:100% !important; }
    .marge { padding-left:22px !important; padding-right:22px !important; }
    .h1 { font-size:31px !important; }
    .h2 { font-size:24px !important; }
    .col { display:block !important; width:100% !important; box-sizing:border-box !important; }
    .talon { border-radius:20px 20px 0 0 !important; padding:16px 14px !important; }
    .menu { font-size:12.5px !important; }
    .fin-oui { padding:22px 0 0 !important; text-align:left !important; }
    .fin-oui img { width:130px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${FOND};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(apercu)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${FOND};"><tr><td align="center" style="padding:22px 10px 30px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" class="conteneur" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;">
${entete}
${corps}
<tr><td align="center" style="padding:24px 24px 8px;font:12.5px/1.7 ${TEXTE};color:${GRIS};">${pied}</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;
}

// ── Pour le client ──

function mailCode(code, fin, nom) {
  const valable = `Valable jusqu’au ${dateLongue(fin)}`;
  const sujet = `${majuscule(R.offre.titre)} : votre code ${code}`;
  const devis = lien('devis.html', code);
  const html = cadre({ apercu: `Votre code ${code} : ${R.offre.titre}, ${R.offre.condition}.`, sections: [
    { photo: true, html: `<a href="${esc(devis)}"><img src="${img('une-salon.jpg')}" width="600" alt="Salon clair et rangé après le ménage" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></a>` },
    { html: `${surtitre('Offre de bienvenue')}${h1(`Votre premier ménage est offert${bang}`)}
${p(bonjour(nom))}
${p(`Merci de votre intérêt pour ${esc(R.nom)}. Voici votre code personnel. Indiquez-le dans votre demande de devis&nbsp;: votre premier ménage est offert ${esc(R.offre.condition)}.`)}
${espace(6)}${coupon(code, `${esc(valable)}.`, '')}${espace(24)}
${bouton(devis, 'Demander mon devis gratuit')}` },
    { fond: FOND, html: `${surtitre('Comment en profiter')}${h2('Trois étapes, et votre premier ménage est offert.')}
${etapes([
    ['Estimez votre prix', `En une minute, avec nos simulateurs&nbsp;: ${souligne(lien('particuliers.html#forfait', code), 'domicile')}, ${souligne(lien('locations.html#simulateur', code), 'location saisonnière')} ou ${souligne(lien('entreprises.html#simulateur', code), 'bureaux')}.`],
    ['Demandez votre devis gratuit', 'Votre code y est déjà inscrit. Le devis est détaillé et sans engagement.'],
    ['Réservez votre premier mois', 'Votre premier ménage est offert.'],
  ])}
${petit(`${esc(valable)}. Offre réservée aux nouveaux clients, une fois par foyer ou par entreprise, non cumulable avec une autre offre. <a href="${site('mentions-legales.html#offre')}" style="color:${GRIS};text-decoration:underline;">Voir les conditions</a>`)}` },
    blocRapport(),
    blocFin('Une question&nbsp;?', `Répondez simplement à cet e-mail, ou appelez-nous au ${telLien}.`, bouton(wa([`Bonjour ${R.nom}, j’ai reçu le code ${code} et je souhaite un devis.`]), 'Nous écrire sur WhatsApp')),
  ] });
  const texte = `${nom ? `Bonjour ${nom},` : 'Bonjour,'}\n\nVotre premier ménage est offert !\n\nMerci de votre intérêt pour ${R.nom}. Voici votre code personnel : ${code}\nIndiquez-le dans votre demande de devis : votre premier ménage est offert ${R.offre.condition}.\n\nComment en profiter\n1. Estimez votre prix en une minute : ${R.site}\n2. Demandez votre devis gratuit (le code y est déjà inscrit) : ${devis}\n3. Réservez votre premier mois : votre premier ménage est offert.\n\n${valable}. Offre réservée aux nouveaux clients, une fois par foyer ou par entreprise, non cumulable. Conditions : ${R.site}mentions-legales.html#offre\n\nUne question ? Répondez à cet e-mail ou appelez-nous au ${R.tel_affiche}.\n\nL’équipe ${R.nom}`;
  return { sujet, html, texte };
}

function mailClient(f, c, code) {
  const lignesWa = f.message.slice();
  const plus = [c.cp && `Code postal : ${c.cp}`, c.prenom && `Prénom : ${c.prenom}`, code && `Code de bienvenue : ${code}`].filter(Boolean);
  lignesWa.splice(f.demande ? lignesWa.length : lignesWa.length - 2, 0, ...plus);
  const choix = f.resume.concat(c.cp ? [['Code postal', c.cp]] : []);
  const bon = code ? `${espace(16)}${coupon(code, `Déjà joint à votre demande&nbsp;: ${esc(R.offre.titre)}, ${esc(R.offre.condition)}.`, '')}` : '';
  const fin = blocFin('Une précision à ajouter&nbsp;?', `Une photo, un horaire, un accès particulier&nbsp;: répondez simplement à cet e-mail, ou appelez-nous au ${telLien}.`, bouton(wa(lignesWa), 'Nous écrire sur WhatsApp'));
  const salut = c.prenom ? `Bonjour ${c.prenom},` : 'Bonjour,';
  if (f.demande) {
    const sujet = `Votre demande de devis ${R.nom} est bien reçue`;
    const html = cadre({ apercu: 'Merci ! Nous étudions votre demande et revenons vers vous avec un devis gratuit et détaillé.', sections: [
      { html: `${surtitre('Demande de devis')}${h1(`C’est bien reçu${bang}`)}
${p(bonjour(c.prenom))}
${p(`Merci pour votre demande. Nous l’étudions avec attention et nous revenons vers vous avec un devis gratuit, détaillé et sans engagement.`)}
${p(`À très vite,<br><b>L’équipe ${esc(R.nom)}</b>`)}` },
      { fond: FOND, html: `${surtitre('Votre demande')}${fiche(choix)}${bon}` },
      { html: `${surtitre('La suite')}${h2('Ce qui se passe maintenant.')}
${etapes([
    ['Nous étudions votre demande', 'Un membre de l’équipe la lit et prépare votre devis.'],
    ['Nous vous contactons si besoin', 'Pour préciser une surface, un accès ou un horaire.'],
    ['Vous recevez votre devis', 'Gratuit, détaillé et sans engagement&nbsp;: vous décidez ensuite.'],
  ])}` },
      blocRapport(),
      fin,
    ] });
    const texte = `${salut}\n\nC’est bien reçu ! Merci pour votre demande. Nous l’étudions et nous revenons vers vous avec un devis gratuit, détaillé et sans engagement.\n\nVotre demande\n${choix.map((l) => `${l[0]} : ${l[1]}`).join('\n')}${code ? `\nCode de bienvenue : ${code}` : ''}\n\nLa suite\n1. Nous étudions votre demande.\n2. Nous vous contactons si besoin, pour préciser une surface, un accès ou un horaire.\n3. Vous recevez votre devis gratuit et détaillé.\n\nUne précision à ajouter ? Répondez à cet e-mail ou appelez-nous au ${R.tel_affiche}.\n\nL’équipe ${R.nom}`;
    return { sujet, html, texte };
  }
  const sujet = `Votre estimation ${R.nom} : ${euros(f.prix)} € ${f.unite}`;
  const html = cadre({ apercu: `${f.nom} : ${f.estimation}.`, sections: [
    { html: `${surtitre('Votre estimation')}${h1(`Voici votre prix${bang}`)}
${p(bonjour(c.prenom))}
${p('Voici le détail de l’estimation faite sur notre site. Elle vous donne un ordre de prix&nbsp;; le devis gratuit le confirme, sans engagement.')}
${espace(6)}${cartePrix(f)}` },
    { fond: FOND, html: `${surtitre('Vos choix')}${fiche(choix)}${bon}` },
    { html: `${surtitre('Et maintenant&nbsp;?')}${h2('Votre devis en trois étapes.')}
${etapes([
    ['Confirmez en un message', 'Sur WhatsApp, ou en répondant à cet e-mail.'],
    ['Nous faisons le point avec vous', 'Accès, horaires, linge&nbsp;: nous vérifions les détails.'],
    ['Vous recevez votre devis gratuit', 'Il confirme le prix avant toute intervention.'],
  ])}
${espace(4)}${bouton(wa(lignesWa), 'Confirmer sur WhatsApp')}<div style="padding-top:8px;">${lienFleche(lien(SIMULATEUR[f.type]), 'Refaire une estimation')}</div>
${petit(`Prix indicatif, calculé le ${dateLongue(new Date())} avec nos tarifs du moment. Le devis gratuit confirme le prix avant toute intervention.`)}` },
    blocRapport(),
    fin,
  ] });
  const texte = `${salut}\n\nVotre estimation ${f.nom} : ${f.estimation}.\n\n${f.lignes.map((l) => `${l[0]} : ${typeof l[1] === 'number' ? euros(l[1]) + ' €' : l[1]}`).join('\n')}\n${f.bas[0]} : ${f.bas[1]}\n\nVos choix\n${choix.map((l) => `${l[0]} : ${l[1]}`).join('\n')}${code ? `\nCode de bienvenue : ${code}` : ''}\n\nEt maintenant ? Confirmez sur WhatsApp (${R.tel_affiche}) ou répondez à cet e-mail : nous faisons le point avec vous, puis le devis gratuit confirme le prix.\n\nPrix indicatif, calculé le ${dateLongue(new Date())} avec nos tarifs du moment.\n\nL’équipe ${R.nom}`;
  return { sujet, html, texte };
}

// L'accusé de réception ne reprend rien de ce que le visiteur a écrit (seulement son nom, vérifié).
function mailAccuse(candidature, nom) {
  if (candidature) {
    const sujet = `Votre candidature chez ${R.nom}`;
    const html = cadre({ apercu: 'Nous avons bien reçu votre candidature et nous vous remercions de votre intérêt.', sections: [
      { html: `${surtitre('Candidature reçue')}${h1(`Merci pour votre candidature${bang}`)}
${p(bonjour(nom))}
${p(`Nous avons bien reçu votre candidature et nous vous remercions de l’intérêt que vous portez à ${esc(R.nom)}.`)}
${p('Notre équipe l’étudie avec attention. Si votre profil correspond à nos besoins, nous vous contacterons pour convenir d’un entretien.')}
${p('Pour compléter votre candidature (CV, disponibilités, secteur), répondez simplement à cet e-mail.')}
${p(`Bien cordialement,<br><b>L’équipe ${esc(R.nom)}</b>`)}` },
      { fond: FOND, html: `${surtitre('La suite')}
${etapes([
    ['Nous lisons votre candidature', 'Chaque candidature est lue par l’équipe.'],
    ['Nous vous appelons', 'Si votre profil correspond à nos besoins, pour un premier échange.'],
    ['Un entretien', 'Pour faire connaissance et vous présenter nos missions.'],
  ])}` },
      blocFin('Une question&nbsp;?', `Répondez à cet e-mail, ou appelez-nous au ${telLien}.`, ''),
    ] });
    const texte = `${nom ? `Bonjour ${nom},` : 'Bonjour,'}\n\nNous avons bien reçu votre candidature et nous vous remercions de l’intérêt que vous portez à ${R.nom}.\n\nNotre équipe l’étudie avec attention. Si votre profil correspond à nos besoins, nous vous contacterons pour convenir d’un entretien.\n\nPour compléter votre candidature (CV, disponibilités, secteur), répondez simplement à cet e-mail.\n\nBien cordialement,\nL’équipe ${R.nom}\n${R.tel_affiche}`;
    return { sujet, html, texte };
  }
  const sujet = 'Nous avons bien reçu votre message';
  const html = cadre({ apercu: 'Merci de nous avoir écrit. Nous vous répondons dans les meilleurs délais.', sections: [
    { html: `${surtitre('Message reçu')}${h1(`Merci pour votre message${bang}`)}
${p(bonjour(nom))}
${p('Votre message est bien arrivé et nous vous en remercions. Un membre de l’équipe vous répond dans les meilleurs délais, par e-mail ou par téléphone.')}
${p('Une précision à ajouter&nbsp;? Répondez simplement à cet e-mail.')}
${p(`Bien cordialement,<br><b>L’équipe ${esc(R.nom)}</b>`)}` },
    blocRapport(),
    blocFin('Besoin d’une réponse rapide&nbsp;?', `Appelez-nous au ${telLien}, ou écrivez-nous sur WhatsApp.`, bouton(wa([`Bonjour ${R.nom},`]), 'Nous écrire sur WhatsApp')),
  ] });
  const texte = `${nom ? `Bonjour ${nom},` : 'Bonjour,'}\n\nVotre message est bien arrivé et nous vous en remercions. Un membre de l’équipe vous répond dans les meilleurs délais, par e-mail ou par téléphone.\n\nUne précision à ajouter ? Répondez simplement à cet e-mail.\nBesoin d’une réponse rapide ? Appelez-nous au ${R.tel_affiche}.\n\nBien cordialement,\nL’équipe ${R.nom}`;
  return { sujet, html, texte };
}

// ── Pour l'équipe ──
// Une fiche de suivi : le bandeau encre (qui, quand, les boutons pour répondre), les coordonnées cliquables,
// la demande et le message, puis « À faire ».

const ENCRE_BORD = '#7D848C', POUDRE_TRAIT = '#DFC4BF';
const lienTel = (t) => ({ html: `<a href="tel:${esc(t)}" style="color:${ENCRE};text-decoration:underline;white-space:nowrap;">${esc(telLisible(t))}</a>` });
const lienMail = (e) => ({ html: `<a href="mailto:${esc(e)}" style="color:${ENCRE};text-decoration:underline;">${esc(e)}</a>` });

// Comment répondre, selon ce que le visiteur a laissé. Le site ouvre aussi WhatsApp après l'envoi.
function commentRepondre(email, tel) {
  return email ? 'Répondez à cet e-mail pour lui écrire directement.'
    : tel ? 'Pas d’e-mail : rappelez-le, ou répondez-lui sur WhatsApp s’il vous a écrit.'
    : 'Pas d’e-mail ni de téléphone : le site lui a ouvert WhatsApp avec ce message, vous le recevrez là s’il l’envoie.';
}

function boutonEncre(href, texte, plein) {
  const fond = plein ? `background:${BLANC};` : '';
  const lien = plein ? `color:${ENCRE};` : `color:${BLANC};border:1.5px solid ${ENCRE_BORD};`;
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;margin:0 8px 10px 0;"><tr><td style="border-radius:999px;${fond}"><a href="${esc(href)}" style="display:inline-block;padding:14px 22px;border-radius:999px;${lien}font:700 14.5px/1 ${TEXTE};text-decoration:none;">${texte}&nbsp;&rarr;</a></td></tr></table>`;
}
// Le premier bouton est plein : répondre par e-mail, ou appeler d'abord (appel: true, ou sans e-mail).
function actions({ email, tel, objet, appel = false }) {
  const appeler = tel && boutonEncre(`tel:${tel}`, `Appeler le ${esc(telLisible(tel))}`, appel || !email);
  const ecrire = email && boutonEncre(`mailto:${email}?subject=${encodeURIComponent(objet)}`, 'Répondre par e-mail', !appel);
  return (appel ? [appeler, ecrire] : [ecrire, appeler]).concat([tel && boutonEncre(`https://wa.me/${telIntl(tel)}`, 'WhatsApp')]).filter(Boolean).join('');
}

// Le haut de la fiche : l'initiale, le nom, les repères (code postal, date, code), le prix s'il y en a un, les boutons.
function bandeau({ type, qui, sous, puces, prix = '', boutons }) {
  const initiale = esc(((qui.match(/[A-Za-zÀ-ÖØ-öø-ÿ0-9]/) || ['?'])[0]).toUpperCase());
  const pastilles = puces.filter(Boolean).map((t) => `<span style="display:inline-block;margin:0 6px 8px 0;padding:8px 12px;border-radius:999px;background:${ENCRE_CLAIR};font:600 12.5px/1 ${TEXTE};color:${VOILE};">${esc(t)}</span>`).join('');
  return { fond: ENCRE, haut: 32, bas: 26, html: `${surtitre(esc(type), POUDRE)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px;"><tr>
<td width="66" valign="middle"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="52" height="52" align="center" valign="middle" style="width:52px;height:52px;border-radius:999px;background:${ROSE};font:800 23px/52px ${TITRE};color:${BLANC};">${initiale}</td></tr></table></td>
<td valign="middle"><div class="h1" style="font:800 32px/1.08 ${TITRE};letter-spacing:-1px;color:${BLANC};">${esc(qui)}</div>${sous ? `<div style="padding-top:6px;font:15px/1.4 ${TEXTE};color:${VOILE};">${esc(sous)}</div>` : ''}</td>
</tr></table>
<div>${pastilles}</div>${prix}
<div style="padding-top:14px;">${boutons}</div>` };
}

// Le prix du simulateur, dans le bandeau.
const prixBandeau = (f) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;background:${ENCRE_CLAIR};border-radius:18px;"><tr><td style="padding:18px 20px;">
<div style="font:700 11.5px/1.3 ${TEXTE};letter-spacing:1.8px;text-transform:uppercase;color:${POUDRE};">Estimation du simulateur</div>
<div style="padding-top:8px;font:800 36px/1 ${TITRE};letter-spacing:-1.2px;color:${BLANC};">${euros(f.prix)}&nbsp;€ <span style="font:600 15px/1 ${TEXTE};letter-spacing:0;color:${VOILE};">${esc(f.unite)}</span></div>
<div style="padding-top:8px;font:15px/1.4 ${TEXTE};color:${VOILE};">${esc(f.bas[0])}&nbsp;: <b style="color:${BLANC};white-space:nowrap;">${esc(f.bas[1])}</b></div>
</td></tr></table>`;

// « À faire » : des cases à cocher, dans l'ordre où on les fait. Les textes sont déjà échappés.
function aFaire(taches, note) {
  const lignes = taches.filter(Boolean).map(([t, d]) => `<tr>
<td width="36" valign="top" style="padding:1px 0 16px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="18" height="18" style="width:18px;height:18px;border:2px solid ${ROSE};border-radius:6px;background:${BLANC};font-size:0;line-height:0;">&nbsp;</td></tr></table></td>
<td valign="top" style="padding:0 0 16px;font:15px/1.5 ${TEXTE};color:${GRIS};"><div style="font:700 16px/1.35 ${TEXTE};color:${ENCRE};">${t}</div>${d || ''}</td></tr>`).join('');
  return { fond: POUDRE, haut: 32, bas: 30, html: `${surtitre('À faire')}<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lignes}</table>
${note ? `<p style="margin:0;padding-top:14px;border-top:1px solid ${POUDRE_TRAIT};font:13.5px/1.55 ${TEXTE};color:${GRIS};">${note}</p>` : ''}` };
}

function mailEquipe(f, c, code, detail) {
  const qui = [c.prenom, c.societe].filter(Boolean).join(', ') || c.email || (c.tel && telLisible(c.tel)) || 'sans nom';
  const sujet = f.demande ? `Nouvelle demande de devis · ${qui}${c.cp ? ` · ${c.cp}` : ''}` : `Nouvelle demande de devis · ${f.nom} · ${f.estimation} · ${qui}`;
  const contact = [['Prénom', c.prenom], ['Société', c.societe], ['Téléphone', c.tel && telLisible(c.tel)], ['E-mail', c.email], ['Code postal', c.cp]].filter((l) => l[1]);
  const contactHtml = [['Prénom', c.prenom], ['Société', c.societe], ['Téléphone', c.tel && lienTel(c.tel)], ['E-mail', c.email && lienMail(c.email)], ['Code postal', c.cp]].filter((l) => l[1]);
  const demandeL = f.resume.concat(code ? [['Code de bienvenue', code]] : []);
  const profil = (f.resume.find((l) => l[0] === 'Vous êtes') || [])[1];
  const titre = c.prenom || c.societe || qui, prenom = esc(c.prenom || 'le client');
  const joindre = c.tel && c.email ? `Au ${lienTel(c.tel).html}, ou en répondant à cet e-mail.` : c.tel ? `Au ${lienTel(c.tel).html}.` : esc(commentRepondre(c.email, c.tel));
  const html = cadre({ equipe: true, etiquette: f.demande ? 'Devis' : 'Simulateur', apercu: sujet, sections: [
    bandeau({ type: f.demande ? 'Nouvelle demande de devis' : `Simulateur · ${f.nom}`, qui: titre, sous: [c.prenom && c.societe, profil].filter(Boolean).join(' · '),
      puces: [c.cp && `Code postal ${c.cp}`, `Reçue ${recuLe()}`, code && `Code ${code}`], prix: f.demande ? '' : prixBandeau(f),
      boutons: actions({ email: c.email, tel: c.tel, objet: `Votre devis ${R.nom}` }) }),
    { fond: FOND, html: `${contactHtml.length ? `${surtitre('Coordonnées')}${fiche(contactHtml)}${espace(24)}` : ''}${surtitre('Sa demande')}${fiche(demandeL)}
${f.demande ? '' : `${espace(24)}${surtitre('Détail du prix')}${fiche(f.lignes.concat([f.bas]))}`}` },
    detail ? { html: `${surtitre('Son message')}${citation(detail)}` } : null,
    aFaire([
      [`Contacter ${prenom}`, joindre],
      ['Préparer le devis', f.demande ? 'À partir de sa demande ci-dessus.' : `À partir de l’estimation du simulateur&nbsp;: ${esc(f.estimation)}.`],
      code && ['Appliquer le code de bienvenue', `${esc(code)}&nbsp;: ${esc(R.offre.titre)}, ${esc(R.offre.condition)}.`],
      ['Envoyer le devis', 'Gratuit, détaillé et sans engagement.'],
    ], c.email ? `${prenom} a reçu une copie de sa demande par e-mail.` : ''),
  ] });
  const texte = `${f.demande ? 'Nouvelle demande de devis' : `Nouvelle demande de devis après le simulateur (${f.nom})`}, reçue ${recuLe()}.\n\n${contact.concat(demandeL).concat(f.demande ? [] : [['Estimation', f.estimation]]).map((l) => `${l[0]} : ${l[1]}`).join('\n')}${detail ? `\n\nSon message :\n${detail}` : ''}\n\nÀ faire : contacter ${c.prenom || 'le client'}, préparer le devis${code ? ` (code ${code})` : ''}, l’envoyer.\n${commentRepondre(c.email, c.tel)}`;
  return { sujet, html, texte };
}

function mailEquipeContact({ sujet, texte, nom, ville, email }) {
  const candidature = sujet === 'equipe';
  const objet = candidature ? `Nouvelle candidature · ${nom}${ville ? ` · ${ville}` : ''}` : `Nouveau message · ${SUJETS[sujet]} · ${nom}`;
  const lignes = [['Nom', nom]].concat(ville ? [['Ville', ville]] : []).concat([['E-mail', email || '—'], ['Sujet', SUJETS[sujet]]]);
  const lignesHtml = [['Nom', nom]].concat(ville ? [['Ville', ville]] : []).concat([['E-mail', email ? lienMail(email) : '—'], ['Sujet', SUJETS[sujet]]]);
  const titre = candidature ? 'Sa présentation' : 'Son message', n = esc(nom);
  const taches = candidature ? [
    [`Lire la présentation de ${n}`, ''],
    ['Proposer un premier échange', email ? 'Si le profil correspond&nbsp;: répondez à cet e-mail pour convenir d’un appel ou d’un entretien.' : esc(commentRepondre(email, ''))],
    ['Répondre dans tous les cas', 'Même si le profil ne correspond pas&nbsp;: une réponse courte et cordiale.'],
  ] : [[`Répondre à ${n}`, esc(commentRepondre(email, ''))]];
  const html = cadre({ equipe: true, etiquette: candidature ? 'Candidature' : 'Message', apercu: objet, sections: [
    bandeau({ type: candidature ? 'Nouvelle candidature' : 'Nouveau message', qui: nom, sous: candidature ? '' : SUJETS[sujet],
      puces: [ville, `Reçu${candidature ? 'e' : ''} ${recuLe()}`],
      boutons: actions({ email, objet: candidature ? `Votre candidature chez ${R.nom}` : `Votre message à ${R.nom}` }) }),
    { html: `${surtitre(titre)}${citation(texte)}` },
    { fond: FOND, html: `${surtitre('Coordonnées')}${fiche(lignesHtml)}` },
    aFaire(taches, email ? `${n} a reçu un accusé de réception par e-mail.` : ''),
  ] });
  return { sujet: objet, html, texte: `${objet}\n\n${lignes.map((l) => `${l[0]} : ${l[1]}`).join('\n')}\n\n${titre} :\n${texte}\n\n${commentRepondre(email, '')}` };
}

function mailEquipeCode({ email, nom, tel }, code, fin, bonsPlans) {
  const sujet = `Nouveau code de bienvenue · ${code} · ${nom}`;
  const lignes = [['Nom ou entreprise', nom], ['Téléphone', telLisible(tel)], ['E-mail', email], ['Code', code], ['Valable jusqu’au', dateLongue(fin)], ['Bons plans', bonsPlans ? 'oui, accepte de les recevoir' : 'non']];
  const lignesHtml = [['Nom ou entreprise', nom], ['Téléphone', lienTel(tel)], ['E-mail', lienMail(email)], ['Bons plans par e-mail', bonsPlans ? 'oui, accepte de les recevoir' : 'non']];
  const html = cadre({ equipe: true, etiquette: 'Offre', apercu: sujet, sections: [
    bandeau({ type: 'Nouveau code de bienvenue', qui: nom, sous: 'vient de recevoir son code de bienvenue',
      puces: [`Code ${code}`, `Valable jusqu’au ${dateLongue(fin)}`, `Reçu ${recuLe()}`],
      boutons: actions({ email, tel, appel: true, objet: `Votre premier ménage offert chez ${R.nom}` }) }),
    { fond: FOND, html: `${surtitre('Coordonnées')}${fiche(lignesHtml)}` },
    aFaire([
      [`Rappeler ${esc(nom)}`, `Au ${lienTel(tel).html}, pour lui proposer un devis.`],
      ['Noter son code', `${esc(code)}&nbsp;: ${esc(R.offre.titre)}, ${esc(R.offre.condition)}, jusqu’au ${esc(dateLongue(fin))}.`],
    ], ''),
  ] });
  return { sujet, html, texte: `${sujet}\n\n${lignes.map((l) => `${l[0]} : ${l[1]}`).join('\n')}\n\nÀ faire : rappeler ${nom} pour lui proposer un devis.` };
}

// ── Brevo ──────────────────────────────────────────────────────────────────

// Attributs de contact dont le service a besoin. Créés une seule fois, au premier envoi.
const ATTRIBUTS = { CODE_OFFRE: 'text', DATE_CODE: 'date', BONS_PLANS: 'boolean', NOM_OU_SOCIETE: 'text', TELEPHONE: 'text' };

async function preparerAttributs(env) {
  const liste = await brevo(env, '/contacts/attributes', null, 'GET');
  if (!liste.ok) return false;
  const deja = new Set(((liste.data && liste.data.attributes) || []).map((a) => a.name));
  const manquants = Object.keys(ATTRIBUTS).filter((n) => !deja.has(n));
  if (!manquants.length) return false;   // rien à créer : le refus venait d'ailleurs
  const r = await Promise.all(manquants.map((n) => brevo(env, `/contacts/attributes/normal/${n}`, { type: ATTRIBUTS[n] })));
  r.forEach((x, i) => { if (!x.ok) console.warn('Attribut Brevo non créé', manquants[i], x.status, JSON.stringify(x.data)); });
  return r.some((x) => x.ok);
}

async function brevo(env, chemin, corps, methode = 'POST') {
  const r = await fetch(`https://api.brevo.com/v3${chemin}`, {
    method: methode,
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const brut = await r.text();
  let data = null; try { data = brut ? JSON.parse(brut) : null; } catch { data = brut; }
  return { ok: r.ok, status: r.status, data };
}

async function mail(env, { a, nom, sujet, html, texte, repondre, tags }) {
  const r = await brevo(env, '/smtp/email', {
    sender: { name: env.EXPEDITEUR_NOM || R.nom, email: env.EXPEDITEUR },
    to: [{ email: a, ...(nom ? { name: nom } : {}) }],
    replyTo: repondre || { email: R.email, name: R.nom },
    subject: sujet, htmlContent: html, textContent: texte, tags,
  });
  if (!r.ok) throw new Error(`Brevo ${r.status} ${JSON.stringify(r.data)}`);
}

// ── Outils ─────────────────────────────────────────────────────────────────

function origines(env) {
  const liste = [new URL(R.site).origin, 'http://localhost:4173', 'http://127.0.0.1:4173'];
  String(env.ORIGINES || '').split(',').map((s) => s.trim()).filter(Boolean).forEach((o) => liste.push(o));
  return liste;
}

function json(corps, status, entetes) {
  return new Response(JSON.stringify(corps), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...entetes } });
}
