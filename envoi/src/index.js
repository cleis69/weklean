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
const ACCENT = R.accent || '#A84B67', ENCRE = '#14171A', GRIS = '#5A6068', LINGE = '#FAF7F5';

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

  const m = mailCode(code, fin);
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
  const a = mailAccuse(candidature);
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

const telLisible = (t) => (/^0\d{9}$/.test(t) ? t.replace(/(\d{2})(?=\d)/g, '$1 ') : t);
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const euros = (n) => K.euros(n);
const dateLongue = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
const wa = (lignes) => `https://wa.me/${R.tel_intl}?text=${encodeURIComponent(lignes.join('\n'))}`;
const lien = (chemin, code) => R.site + chemin.replace(/(#|$)/, (m) => (code ? `?code=${code}` : '') + m);

function bouton(href, texte, plein = true) {
  return `<a href="${esc(href)}" style="display:inline-block;padding:14px 22px;margin:0 8px 10px 0;border-radius:999px;font:600 15px/1 Arial,Helvetica,sans-serif;text-decoration:none;${plein ? `background:${ENCRE};color:#ffffff;` : `background:#ffffff;color:${ENCRE};border:1.5px solid ${ENCRE};`}">${texte}</a>`;
}

function cadre(titreCache, contenu) {
  const logo = `${R.site}assets/img/logo-email.png`;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(R.nom)}</title></head>
<body style="margin:0;padding:0;background:${LINGE};">
<div style="display:none;max-height:0;overflow:hidden;">${esc(titreCache)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${LINGE};"><tr><td align="center" style="padding:28px 14px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;">
<tr><td style="padding:28px 32px 0;"><img src="${logo}" width="132" height="35" alt="${esc(R.nom)}" style="display:block;border:0;"></td></tr>
<tr><td style="padding:22px 32px 30px;font:16px/1.55 Arial,Helvetica,sans-serif;color:${ENCRE};">${contenu}</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;"><tr><td style="padding:18px 32px;font:12.5px/1.5 Arial,Helvetica,sans-serif;color:${GRIS};">
${esc(R.nom)} · <a href="tel:+${R.tel_intl}" style="color:${GRIS};">${esc(R.tel_affiche)}</a> · <a href="mailto:${esc(R.email)}" style="color:${GRIS};">${esc(R.email)}</a> · <a href="${esc(R.site)}" style="color:${GRIS};">${esc(R.site.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a><br>
Vous recevez cet e-mail parce que vous en avez fait la demande sur notre site. <a href="${esc(R.site)}mentions-legales.html#donnees" style="color:${GRIS};">Vos données</a>
</td></tr></table>
</td></tr></table></body></html>`;
}

function tableau(lignes, couleur = ENCRE) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 6px;">${lignes.map((l) =>
    `<tr><td style="padding:9px 0;border-top:1px solid #E4E7E2;font-size:15px;color:${GRIS};">${esc(l[0])}</td><td align="right" style="padding:9px 0 9px 12px;border-top:1px solid #E4E7E2;font-size:15px;font-weight:bold;color:${couleur};white-space:nowrap;">${esc(typeof l[1] === 'number' ? euros(l[1]) + ' €' : l[1])}</td></tr>`).join('')}</table>`;
}

function encartCode(code, petit) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0;"><tr><td style="padding:${petit ? '16px 20px' : '24px'};border:2px dashed ${ACCENT};border-radius:16px;background:#F3E6E3;text-align:${petit ? 'left' : 'center'};">
${petit ? `<span style="font-size:14px;color:${GRIS};">Votre code de bienvenue&nbsp;: </span><b style="font:bold 18px/1.2 'Courier New',monospace;letter-spacing:2px;color:${ENCRE};">${code}</b><br><span style="font-size:14px;color:${GRIS};">${esc(majuscule(R.offre.titre))}, ${esc(R.offre.condition)}. Il est déjà joint à votre demande.</span>`
  : `<div style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:${GRIS};margin-bottom:8px;">Votre code</div><div style="font:bold 34px/1.1 'Courier New',monospace;letter-spacing:4px;color:${ENCRE};">${code}</div>`}
</td></tr></table>`;
}
const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function mailCode(code, fin) {
  const valable = `Valable jusqu’au ${dateLongue(fin)}`;
  const sujet = `${majuscule(R.offre.titre)} : votre code ${code}`;
  const html = cadre(`Votre code ${code} : ${R.offre.titre}, ${R.offre.condition}.`, `
<h1 style="margin:0 0 12px;font:bold 28px/1.15 Arial,Helvetica,sans-serif;color:${ENCRE};">${esc(majuscule(R.offre.titre))}.</h1>
<p style="margin:0;">Merci de votre intérêt pour ${esc(R.nom)}. Voici votre code de bienvenue. Donnez-le au moment de votre devis&nbsp;: ${esc(R.offre.titre)}, ${esc(R.offre.condition)}.</p>
${encartCode(code)}
<p style="margin:0 0 8px;"><b>Pour en profiter</b></p>
<p style="margin:0 0 6px;">1. Estimez votre prix en une minute&nbsp;: <a href="${esc(lien('particuliers.html#forfait', code))}" style="color:${ENCRE};">domicile</a>, <a href="${esc(lien('locations.html#simulateur', code))}" style="color:${ENCRE};">location saisonnière</a> ou <a href="${esc(lien('entreprises.html#simulateur', code))}" style="color:${ENCRE};">bureaux</a>.</p>
<p style="margin:0 0 20px;">2. Demandez votre devis gratuit&nbsp;: le code y est déjà inscrit.</p>
${bouton(lien('devis.html', code), 'Demander mon devis gratuit')}${bouton(wa([`Bonjour ${R.nom}, j’ai reçu le code ${code} et je souhaite un devis.`]), 'Sur WhatsApp', false)}
<p style="margin:18px 0 0;font-size:13px;line-height:1.5;color:${GRIS};">${esc(valable)}. Réservé aux nouveaux clients, une fois par foyer ou par entreprise, non cumulable avec une autre offre. <a href="${esc(R.site)}mentions-legales.html#offre" style="color:${GRIS};">Conditions</a></p>`);
  const texte = `${majuscule(R.offre.titre)}.\n\nVotre code de bienvenue : ${code}\nDonnez-le au moment de votre devis : ${R.offre.titre}, ${R.offre.condition}.\n\nDemandez votre devis gratuit (le code y est déjà inscrit) : ${lien('devis.html', code)}\nOu sur WhatsApp : ${R.tel_affiche}\n\n${valable}. Réservé aux nouveaux clients, une fois par foyer ou par entreprise, non cumulable. Conditions : ${R.site}mentions-legales.html#offre\n\n${R.nom} · ${R.tel_affiche} · ${R.email}`;
  return { sujet, html, texte };
}

function mailClient(f, c, code) {
  const bonjour = c.prenom ? `Bonjour ${esc(c.prenom)},` : 'Bonjour,';
  const lignesWa = f.message.slice();
  const plus = [c.cp && `Code postal : ${c.cp}`, c.prenom && `Prénom : ${c.prenom}`, code && `Code de bienvenue : ${code}`].filter(Boolean);
  lignesWa.splice(f.demande ? lignesWa.length : lignesWa.length - 2, 0, ...plus);
  if (f.demande) {
    const sujet = `${R.nom} : nous avons bien reçu votre demande de devis`;
    const html = cadre('Votre demande de devis est bien arrivée.', `
<p style="margin:0 0 14px;">${bonjour}</p>
<p style="margin:0 0 18px;">Votre demande de devis est bien arrivée. Nous l’étudions et nous revenons vers vous avec un devis gratuit, détaillé et sans engagement.</p>
${tableau(f.resume.concat(c.cp ? [['Code postal', c.cp]] : []))}
${code ? encartCode(code, true) : ''}
<p style="margin:18px 0 14px;">Une précision, une photo du logement&nbsp;? Répondez simplement à cet e-mail, ou écrivez-nous sur WhatsApp.</p>
${bouton(wa(lignesWa), 'Écrire sur WhatsApp')}${bouton(`tel:+${R.tel_intl}`, `Appeler le ${R.tel_affiche}`, false)}`);
    const texte = `${c.prenom ? `Bonjour ${c.prenom},` : 'Bonjour,'}\n\nVotre demande de devis est bien arrivée. Nous revenons vers vous avec un devis gratuit, détaillé et sans engagement.\n\n${f.resume.map((l) => `${l[0]} : ${l[1]}`).join('\n')}${code ? `\nCode de bienvenue : ${code}` : ''}\n\nUne précision ? Répondez à cet e-mail ou appelez le ${R.tel_affiche}.\n\n${R.nom}`;
    return { sujet, html, texte };
  }
  const sujet = `Votre estimation ${R.nom} : ${euros(f.prix)} € ${f.unite}`;
  const html = cadre(`${f.nom} : ${f.estimation}.`, `
<p style="margin:0 0 14px;">${bonjour}</p>
<p style="margin:0 0 20px;">Voici l’estimation de votre simulateur. Elle vous donne un ordre de prix&nbsp;; le devis gratuit le confirme, sans engagement.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;background:${ENCRE};border-radius:18px;"><tr><td style="padding:24px 24px 18px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;">
<div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.6);">${esc(f.nom)}</div>
<div style="margin:10px 0 2px;font:bold 46px/1 Arial,Helvetica,sans-serif;letter-spacing:-1px;">${euros(f.prix)}&nbsp;€</div>
<div style="font-size:15px;color:rgba(255,255,255,.72);margin-bottom:14px;">${esc(f.unite)}</div>
${f.lignes.map((l) => `<div style="padding:8px 0;border-top:1px solid rgba(255,255,255,.14);font-size:14.5px;color:rgba(255,255,255,.8);">${esc(l[0])}<span style="float:right;color:#ffffff;font-weight:bold;">${esc(typeof l[1] === 'number' ? euros(l[1]) + ' €' : l[1])}</span></div>`).join('')}
<div style="margin-top:10px;padding:12px 14px;border-radius:12px;background:rgba(255,255,255,.08);font-size:15px;font-weight:bold;">${esc(f.bas[0])}<span style="float:right;color:${ACCENT};">${esc(f.bas[1])}</span></div>
</td></tr></table>
<p style="margin:0 0 6px;"><b>Vos choix</b></p>
${tableau(f.resume.concat(c.cp ? [['Code postal', c.cp]] : []))}
${code ? encartCode(code, true) : ''}
<p style="margin:18px 0 14px;"><b>Et maintenant&nbsp;?</b> Confirmez en un message&nbsp;: nous faisons le point avec vous, puis vous recevez votre devis gratuit et détaillé. Vous pouvez aussi répondre directement à cet e-mail.</p>
${bouton(wa(lignesWa), 'Confirmer sur WhatsApp')}${bouton(lien(SIMULATEUR[f.type]), 'Refaire une estimation', false)}
<p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:${GRIS};">Prix indicatif, calculé le ${dateLongue(new Date())} avec nos tarifs du moment. Le devis gratuit confirme le prix avant toute intervention.</p>`);
  const texte = `${c.prenom ? `Bonjour ${c.prenom},` : 'Bonjour,'}\n\nVotre estimation ${f.nom} : ${f.estimation}.\n\n${f.lignes.map((l) => `${l[0]} : ${typeof l[1] === 'number' ? euros(l[1]) + ' €' : l[1]}`).join('\n')}\n${f.bas[0]} : ${f.bas[1]}\n\nVos choix\n${f.resume.map((l) => `${l[0]} : ${l[1]}`).join('\n')}${code ? `\nCode de bienvenue : ${code}` : ''}\n\nConfirmez sur WhatsApp (${R.tel_affiche}) ou répondez à cet e-mail : le devis gratuit confirme le prix.\n\n${R.nom}`;
  return { sujet, html, texte };
}

// Comment répondre, selon ce que le visiteur a laissé. Le site ouvre aussi WhatsApp après l'envoi.
function commentRepondre(email, tel) {
  return email ? 'Répondez à cet e-mail pour lui écrire directement.'
    : tel ? 'Pas d’e-mail : rappelez-le, ou répondez-lui sur WhatsApp s’il vous a écrit.'
    : 'Pas d’e-mail ni de téléphone : le site lui a ouvert WhatsApp avec ce message, vous le recevrez là s’il l’envoie.';
}

function encadre(titre, texte) {
  return `<p style="margin:16px 0 6px;"><b>${esc(titre)}</b></p><p style="margin:0;padding:14px 16px;border-radius:12px;background:${LINGE};white-space:pre-wrap;">${esc(texte)}</p>`;
}

function mailEquipe(f, c, code, detail) {
  const qui = [c.prenom, c.societe].filter(Boolean).join(', ') || c.email || (c.tel && telLisible(c.tel)) || 'sans nom';
  const sujet = f.demande ? `Nouvelle demande de devis · ${qui}${c.cp ? ` · ${c.cp}` : ''}` : `Nouvelle demande de devis · ${f.nom} · ${f.estimation} · ${qui}`;
  const lignes = [['E-mail', c.email || '—'], ['Prénom', c.prenom || '—']].concat(c.societe ? [['Société', c.societe]] : []).concat([['Téléphone', c.tel ? telLisible(c.tel) : '—'], ['Code postal', c.cp || '—']])
    .concat(code ? [['Code de bienvenue', code]] : [])
    .concat(f.resume)
    .concat(f.demande ? [] : [['Estimation', f.estimation]]);
  const intro = (f.demande ? 'Nouvelle demande de devis depuis le site.' : `Nouvelle demande de devis après le simulateur (${f.nom}).`)
    + (c.email ? ' Le client en reçoit une copie par e-mail.' : '');
  const html = cadre(sujet, `
<p style="margin:0 0 16px;font-weight:bold;">${esc(intro)}</p>
${tableau(lignes)}
${detail ? encadre('Son message', detail) : ''}
<p style="margin:18px 0 0;">${esc(commentRepondre(c.email, c.tel))}</p>
${c.tel ? bouton(`tel:${c.tel}`, `Appeler le ${esc(telLisible(c.tel))}`) : ''}`);
  const texte = `${intro}\n\n${lignes.map((l) => `${l[0]} : ${l[1]}`).join('\n')}${detail ? `\n\nSon message :\n${detail}` : ''}\n\n${commentRepondre(c.email, c.tel)}`;
  return { sujet, html, texte };
}

function mailEquipeContact({ sujet, texte, nom, ville, email }) {
  const candidature = sujet === 'equipe';
  const objet = candidature ? `Nouvelle candidature · ${nom}${ville ? ` · ${ville}` : ''}` : `Nouveau message · ${SUJETS[sujet]} · ${nom}`;
  const lignes = [['Sujet', SUJETS[sujet]], ['Nom', nom]].concat(ville ? [['Ville', ville]] : []).concat([['E-mail', email || '—']]);
  const titre = candidature ? 'Sa présentation' : 'Son message';
  const html = cadre(objet, `
<p style="margin:0 0 16px;font-weight:bold;">${candidature ? 'Nouvelle candidature depuis le site.' : 'Nouveau message depuis le site.'}</p>
${tableau(lignes)}
${encadre(titre, texte)}
<p style="margin:18px 0 0;">${esc(commentRepondre(email, ''))}</p>`);
  return { sujet: objet, html, texte: `${objet}\n\n${lignes.map((l) => `${l[0]} : ${l[1]}`).join('\n')}\n\n${titre} :\n${texte}\n\n${commentRepondre(email, '')}` };
}

// L'accusé de réception ne reprend rien de ce que le visiteur a écrit.
function mailAccuse(candidature) {
  const sujet = `${R.nom} : nous avons bien reçu votre ${candidature ? 'candidature' : 'message'}`;
  const corps = candidature
    ? 'Merci de vouloir rejoindre l’équipe. Votre candidature est bien arrivée&nbsp;: nous la lisons et nous revenons vers vous.'
    : 'Votre message est bien arrivé. Nous vous répondons aux heures d’ouverture, par e-mail ou sur WhatsApp.';
  const html = cadre(sujet, `
<p style="margin:0 0 14px;">Bonjour,</p>
<p style="margin:0 0 18px;">${corps}</p>
<p style="margin:0 0 14px;">Une précision&nbsp;? Répondez simplement à cet e-mail.</p>
${bouton(wa([`Bonjour ${R.nom},`]), 'Écrire sur WhatsApp')}${bouton(`tel:+${R.tel_intl}`, `Appeler le ${R.tel_affiche}`, false)}`);
  const texte = `Bonjour,\n\n${corps.replace(/&nbsp;/g, ' ')}\n\nUne précision ? Répondez à cet e-mail ou appelez le ${R.tel_affiche}.\n\n${R.nom}`;
  return { sujet, html, texte };
}

function mailEquipeCode({ email, nom, tel }, code, fin, bonsPlans) {
  const sujet = `Nouveau code de bienvenue · ${code} · ${nom}`;
  const lignes = [['Nom ou entreprise', nom], ['Téléphone', telLisible(tel)], ['E-mail', email], ['Code', code], ['Valable jusqu’au', dateLongue(fin)], ['Bons plans', bonsPlans ? 'oui, accepte de les recevoir' : 'non']];
  return { sujet, html: cadre(sujet, `<p style="margin:0 0 16px;font-weight:bold;">Un visiteur vient de recevoir son code de bienvenue.</p>${tableau(lignes)}`), texte: `${sujet}\n\n${lignes.map((l) => `${l[0]} : ${l[1]}`).join('\n')}` };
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
