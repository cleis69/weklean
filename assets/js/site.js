/* We Klean — interactions, puis mouvement (GSAP + ScrollTrigger + SplitText + Lenis).
   Sans JavaScript, sans CDN ou en « mouvement réduit », tout reste lisible : rien n'attend ce script. */
(function () {
  var h = document.documentElement;
  var $ = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };
  var reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;

  $('[data-annee]').forEach(function (e) { e.textContent = new Date().getFullYear(); });

  // ── Menu mobile ──────────────────────────────────────────────────────────
  var burger = document.querySelector('.burger');
  if (burger) {
    var fermer = function () {
      document.body.classList.remove('menu-ouvert');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'Ouvrir le menu');
    };
    burger.addEventListener('click', function () {
      var ouvert = document.body.classList.toggle('menu-ouvert');
      burger.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
      burger.setAttribute('aria-label', ouvert ? 'Fermer le menu' : 'Ouvrir le menu');
    });
    $('.nav a').forEach(function (a) { a.addEventListener('click', fermer); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fermer(); });
  }

  // ── Accueil (essai du 12/12/2026) : les encoches de la carte suivent le logo et le bouton de l'en-tête ──
  var carte = document.querySelector('.une__carte');
  var entete = document.querySelector('.entete');
  if (carte && entete) {
    var encoches = function () {
      var c = carte.getBoundingClientRect();
      var logo = document.querySelector('.logo').getBoundingClientRect();
      var droite = $('.entete__cta, .burger').filter(function (e) { return e.offsetParent !== null; })
        .map(function (e) { return e.getBoundingClientRect().left; });
      var haut = entete.offsetHeight;
      h.style.setProperty('--haut-entete', haut + 'px');
      carte.style.setProperty('--encoche-g', Math.round(logo.right - c.left + 20) + 'px');
      if (droite.length) carte.style.setProperty('--encoche-d', Math.round(c.right - Math.min.apply(null, droite) + 12) + 'px');
      carte.style.setProperty('--encoche-h', (haut + 6) + 'px');
    };
    encoches();
    addEventListener('resize', encoches);
    if (document.fonts) document.fonts.ready.then(encoches);
  }

  // ── Proposition de logo (sélecteur de maquette) ─────────────────────────
  var choix = $('.couleurs button');
  function marquer() {
    var l = h.getAttribute('data-logo');
    choix.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-l') === l ? 'true' : 'false'); });
  }
  choix.forEach(function (b) {
    b.addEventListener('click', function () {
      h.setAttribute('data-logo', b.getAttribute('data-l'));
      try { localStorage.setItem('ok-logo', b.getAttribute('data-l')); } catch (e) {}
      marquer();
    });
  });
  $('[data-choisir]').forEach(function (b) {
    b.addEventListener('click', function () {
      h.setAttribute('data-logo', b.getAttribute('data-choisir'));
      try { localStorage.setItem('ok-logo', b.getAttribute('data-choisir')); } catch (e) {}
      marquer(); window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
  marquer();

  // ── Le « ! » se retourne quand il arrive à l'écran ───────────────────────
  var vus = $('.reponse, .appel h2, .rappel li, [data-vu]');
  vus.forEach(function (el) { el.setAttribute('data-vu', ''); });
  if ('IntersectionObserver' in window) {
    var oeil = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('vu'); oeil.unobserve(e.target); } });
    }, { threshold: 0.55 });
    vus.forEach(function (el) { if (!el.hasAttribute('data-vu-manuel')) oeil.observe(el); });
  } else { vus.forEach(function (el) { el.classList.add('vu'); }); }

  // ── Haut de page : trois volets, un par métier (locations, bureaux, particuliers) ──
  // La question, le volet ouvert, la fiche « C'est fait » et le raccourci changent ensemble.
  // Survoler ou parcourir au clavier un volet ou un raccourci ouvre sa scène et met la rotation en pause.
  $('[data-scenes]').forEach(function (hero) {
    var rang = 0, pause = false, horsVue = false;
    var total = $('.hero__q', hero).length;
    function montrer(i) {
      if (i === rang) return;
      var avant = rang; rang = i;
      $('.hero__q', hero).forEach(function (q) {
        var s = +q.getAttribute('data-scene');
        if (s === i) { q.style.transition = 'none'; q.classList.remove('sort'); void q.offsetWidth; q.style.transition = ''; q.classList.add('est-la'); }
        else if (s === avant) { q.classList.add('sort'); q.classList.remove('est-la'); }
        else q.classList.remove('est-la', 'sort');
      });
      $('[data-scene]:not(.hero__q)', hero).forEach(function (el) { el.classList.toggle('est-la', +el.getAttribute('data-scene') === i); });
    }
    if (!reduit && total > 1) {
      setTimeout(function () {
        setInterval(function () { if (!document.hidden && !pause && !horsVue) montrer((rang + 1) % total); }, 5200);
      }, h.classList.contains('intro') ? 3800 : 2800);
      if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { horsVue = !e[0].isIntersecting; }).observe(hero);
    }
    $('.hero__raccourcis a, .hero__volet', hero).forEach(function (a) {
      var i = +a.getAttribute('data-scene');
      var tenir = function () { pause = true; montrer(i); }, lacher = function () { pause = false; };
      a.addEventListener('mouseenter', tenir); a.addEventListener('focus', tenir);
      a.addEventListener('mouseleave', lacher); a.addEventListener('blur', lacher);
    });
  });

  // ── Envoi par e-mail : devis et code de l'offre ──────────────────────────
  // Le service d'envoi (dossier envoi/) a son adresse dans ENVOI_API (outils/build.py), posée sur <html data-envoi>.
  // Sans adresse : en local, l'envoi est simulé pour voir le parcours ; en ligne, tout ce qui en dépend est caché.
  var API = (h.getAttribute('data-envoi') || '').replace(/\/$/, '');
  var enLocal = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var demo = !API && enLocal;
  var parEmail = !!API || demo;
  var EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var NOM_OK = /^[\p{L}\p{N}][\p{L}\p{N}&'’ .,()-]{1,79}$/u;   // nom ou entreprise : pas de lien ni de balise
  // data-envoi-email : seulement avec l'envoi par e-mail ; data-sans-email : seulement sans.
  $(parEmail ? '[data-sans-email]' : '[data-envoi-email]').forEach(function (el) { el.hidden = true; });
  function envoyer(chemin, donnees) {
    if (demo) return new Promise(function (r) { setTimeout(function () { r({ ok: true, demo: true }); }, 800); });
    // keepalive : l'envoi continue même si le téléphone passe aussitôt sur WhatsApp.
    return fetch(API + chemin, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(donnees) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.ok = r.ok && j.ok !== false; return j; }); });
  }
  var ECHEC = 'L’envoi n’a pas abouti. Réessayez dans un instant, ou écrivez-nous sur WhatsApp.';
  // Le code de bienvenue : reçu par e-mail, il revient sur le site par le lien du message (…?code=OUI-XXXXXX).
  var CODE_OK = /^OUI-[A-Z0-9]{6}$/;
  var memoire = function (cle, val) { try { if (val === undefined) return JSON.parse(localStorage.getItem(cle) || 'null'); localStorage.setItem(cle, JSON.stringify(val)); } catch (err) { return null; } };
  (function () {
    var c = (new URLSearchParams(location.search).get('code') || '').toUpperCase();
    if (CODE_OK.test(c)) { memoire('ok-code', c); memoire('ok-offre', { inscrit: Date.now() }); }
  })();
  var codeOffre = function () { var c = memoire('ok-code'); return CODE_OK.test(c || '') ? c : ''; };
  $('[data-code-offre]').forEach(function (el) {
    var c = codeOffre(); if (!c) return;
    el.querySelector('b').textContent = c; el.hidden = false;
  });
  // Les coordonnées tapées une fois sont reprises d'un formulaire à l'autre (dans ce navigateur seulement).
  function coordonnees(form) {
    var val = function (n) { var i = form.querySelector('[name="' + n + '"]'); return i ? i.value.trim() : ''; };
    var soc = form.querySelector('[name="societe"]');   // caché pour un particulier : on ne l'envoie pas
    var etape = soc && soc.closest('.question'), horsJeu = etape && form.__parcours && form.__parcours.liste().indexOf(etape) < 0;
    return { email: val('email'), prenom: val('prenom'), societe: soc && !soc.closest('[hidden]') && !horsJeu ? soc.value.trim() : '', tel: val('tel'), cp: val('cp').replace(/\s/g, '') };
  }
  function retenir(c) { var m = memoire('ok-moi') || {}; ['email', 'prenom', 'societe', 'tel', 'nom'].forEach(function (k) { if (c[k]) m[k] = c[k]; }); memoire('ok-moi', m); }
  function rappeler(form) {
    var m = memoire('ok-moi') || {};
    ['email', 'prenom', 'societe', 'tel', 'nom'].forEach(function (k) { var i = form.querySelector('[name="' + k + '"]'); if (i && !i.value && m[k]) i.value = m[k]; });
  }
  // L'envoi d'un formulaire (devis, message) : la demande part d'abord par e-mail, puis WhatsApp s'ouvre
  // avec le message déjà écrit. WhatsApp s'ouvre dans le même clic, sinon le navigateur le bloquerait.
  // Sans service d'envoi, seul WhatsApp s'ouvre. Un même contenu ne part qu'une fois par e-mail.
  // WhatsApp s'ouvre directement sur la discussion, par l'appli (whatsapp://) : sur téléphone, et sur ordinateur
  // quand l'appli WhatsApp y est installée. wa.me passait par une page de WhatsApp (« Continuer vers la discussion ») :
  // il ne sert plus que de lien de secours sur téléphone ; sur ordinateur, le secours est WhatsApp Web.
  // Sur ordinateur, l'appli est appelée par un cadre caché : sans appli, rien ne s'affiche et la page reste là.
  var TELEPHONE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function whatsApp(numero, texte) {
    var q = 'phone=' + numero + '&text=' + encodeURIComponent(texte), appli = 'whatsapp://send?' + q;
    var web = 'https://web.whatsapp.com/send?' + q, wame = 'https://wa.me/' + numero + '?text=' + encodeURIComponent(texte);
    return {
      ouvrir: function () {
        if (TELEPHONE) { location.href = appli; return; }
        var cadre = document.createElement('iframe');
        cadre.style.display = 'none'; cadre.src = appli; document.body.appendChild(cadre);
        setTimeout(function () { cadre.remove(); }, 4000);
      },
      web: function () { window.open(TELEPHONE ? wame : web, '_blank', 'noopener'); },
      secours: TELEPHONE ? wame : web,
      nomSecours: TELEPHONE ? 'Ouvrir WhatsApp' : 'Ouvrir WhatsApp Web'
    };
  }
  function envoiPuisWhatsApp(form, chemin, donnees, lignes, quoi) {
    var wa = whatsApp(form.getAttribute('data-wa'), lignes.join('\n'));
    var lienWa = wa.secours, ouvrirWa = wa.ouvrir;
    // Sans service d'envoi, WhatsApp est le seul envoi : sur ordinateur, on passe par WhatsApp Web, qui marche sans appli.
    if (!parEmail) { if (TELEPHONE) ouvrirWa(); else wa.web(); return; }
    var retour = form.querySelector('.devis__retour'), bouton = form.querySelector('[type="submit"]');
    var piege = form.querySelector('[name="site_web"]');
    donnees.site_web = piege ? piege.value : '';
    var cle = JSON.stringify([chemin, donnees]);
    var dire = function (texte, ok, lien) {
      retour.textContent = texte; retour.classList.toggle('est-ok', !!ok);
      if (!lien) return;
      var a = document.createElement('a');
      a.href = lienWa; a.target = '_blank'; a.rel = 'noopener'; a.textContent = lien;
      retour.appendChild(document.createTextNode(' ')); retour.appendChild(a);
    };
    if (form.__envoye === cle) { ouvrirWa(); return; }   // déjà arrivé par e-mail : on rouvre seulement WhatsApp
    if (bouton.disabled) return;
    var envoi = envoyer(chemin, donnees);
    ouvrirWa();
    bouton.disabled = true; dire('Envoi en cours…', true);
    envoi.then(function (r) {
      if (!r.ok) throw r;
      form.__envoye = cle;
      var email = donnees.email || (donnees.contact && donnees.contact.email) || '';
      dire('C’est envoyé : votre ' + quoi + ' nous est arrivé' + (quoi === 'demande' ? 'e' : '') + ' par e-mail'
        + (email && r.copie !== false ? ', et une copie part à ' + email + ' (pensez à regarder dans les indésirables)' : '') + '.'
        + (r.demo ? ' (Aperçu local : aucun e-mail n’est parti.)' : '') + ' WhatsApp ne s’est pas ouvert ?', true, wa.nomSecours);
    }).catch(function (r) {
      // Un refus précis (« Trop de demandes… ») est dit tel quel ; une panne, simplement.
      var m = r && r.message && r.message !== ECHEC ? r.message : 'L’e-mail n’est pas parti.';
      dire(m + ' Envoyez plutôt votre ' + quoi + ' sur WhatsApp, il est prêt :', false, wa.nomSecours.charAt(0).toLowerCase() + wa.nomSecours.slice(1));
    }).then(function () { bouton.disabled = false; });
  }

  // ── Formulaires question par question ────────────────────────────────────
  // Chaque .question est une question, montrée seule. Un choix unique fait au doigt ou à la souris passe tout seul
  // à la question suivante ; les autres ont « Continuer » (ou la touche Entrée). Sur une étape :
  //   data-etape="nom"      son nom (départ, retour depuis le récapitulatif)
  //   data-requis           réponse obligatoire ; sinon la page propose « Passer »
  //   data-si="profil=a|b"  posée seulement dans ce cas ; "sujet!=equipe" : sauf dans ce cas
  //   data-titre="…"        son libellé dans le récapitulatif ; data-fin : la dernière étape (récapitulatif et envoi)
  // Un champ peut porter data-regle (cp, email, tel, nom). Sans JavaScript, toutes les questions restent affichées.
  var REGLES = {
    cp: [function (v) { return /^\d{5}$/.test(v.replace(/\s/g, '')); }, 'Un code postal compte cinq chiffres, par exemple 69003 ou 75011.'],
    email: [function (v) { return EMAIL_OK.test(v); }, 'Cette adresse e-mail semble incomplète.'],
    tel: [function (v) { return v.replace(/\D/g, '').length >= 9; }, 'Ce numéro de téléphone semble incomplet.'],
    nom: [function (v) { return NOM_OK.test(v.replace(/\s+/g, ' ')); }, 'Indiquez seulement un nom, sans lien ni symbole.']
  };
  function parcours(form, o) {
    o = o || {};
    var etapes = $('.question', form), courante = null, depuisRecap = false, pointeur = 0, delai;
    var compte = form.querySelector('[data-parcours-compte]'), barre = form.querySelector('[data-parcours-barre]');
    var retour = form.querySelector('[data-parcours-retour]'), recap = form.querySelector('[data-recap]');
    var dansFenetre = !!form.closest('dialog');
    form.classList.add('questionnaire--actif');
    function valeur(nom) {
      var c = form.querySelector('[name="' + nom + '"]:checked'); if (c) return c.value;
      var i = form.querySelector('[name="' + nom + '"]');
      return i && i.type !== 'radio' && i.type !== 'checkbox' ? i.value : '';
    }
    function posee(e) {
      if (e.hidden || e.hasAttribute('data-ignorer')) return false;
      var m = (e.getAttribute('data-si') || '').match(/^([\w-]+)(!?=)(.*)$/);
      if (!m) return true;
      var dedans = m[3].split('|').indexOf(valeur(m[1])) > -1;
      return m[2] === '=' ? dedans : !dedans;
    }
    function liste() { return etapes.filter(posee); }
    function champs(e) {
      return $('input, textarea, select', e).filter(function (i) { return i.type !== 'hidden' && !i.classList.contains('piege') && !i.closest('[hidden]'); });
    }
    var choix = function (i) { return i.type === 'radio' || i.type === 'checkbox'; };
    // Ce qui empêche de passer à la suite : [le champ, le message], ou rien.
    function faute(e) {
      var tous = champs(e), coches = tous.filter(choix), textes = tous.filter(function (i) { return !choix(i); });
      var requis = e.hasAttribute('data-requis');
      if (!textes.length && coches.length && requis && !coches.some(function (i) { return i.checked; }))
        return [coches[0], e.getAttribute('data-message') || (coches[0].type === 'checkbox' ? 'Choisissez au moins une réponse.' : 'Choisissez une réponse.')];
      for (var k = 0; k < textes.length; k++) {
        var i = textes[k], v = i.value.trim(), r = REGLES[i.getAttribute('data-regle')];
        if (!v) { if (requis) return [i, e.getAttribute('data-message') || 'Répondez pour passer à la question suivante.']; continue; }
        if (r && !r[0](v)) return [i, i.getAttribute('data-message') || r[1]];
      }
      return null;
    }
    function dire(e, texte, champ) {
      var p = e.querySelector('.question__erreur'); if (p) p.textContent = texte || '';
      champs(e).forEach(function (i) { i.removeAttribute('aria-invalid'); });
      if (texte && champ && !choix(champ)) champ.setAttribute('aria-invalid', 'true');
    }
    function remplirRecap() {
      if (!recap) return;
      recap.textContent = '';
      var lignes = o.recapAvant ? o.recapAvant() : [];
      liste().forEach(function (e) {
        var titre = e.getAttribute('data-titre'); if (!titre) return;
        var vals = champs(e).filter(function (i) { return !choix(i) || i.checked; }).map(function (i) {
          if (!choix(i)) return i.value.trim();
          var t = i.parentNode.querySelector('span'); return t ? t.textContent : i.value;
        }).filter(Boolean);
        lignes.push([titre, vals.length ? vals.join(', ') : 'Non précisé', e]);
      });
      lignes.forEach(function (l) {
        var d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = l[0]; dd.textContent = l[1]; d.appendChild(dt); d.appendChild(dd);
        if (l[2]) {
          var b = document.createElement('button');
          b.type = 'button'; b.textContent = 'Modifier'; b.setAttribute('aria-label', 'Modifier : ' + l[0]);
          b.addEventListener('click', typeof l[2] === 'function' ? l[2] : function () { depuisRecap = true; montrer(l[2], 'arriere'); });
          d.appendChild(b);
        }
        recap.appendChild(d);
      });
    }
    function montrer(e, sens, calme) {
      var l = liste(), n = l.indexOf(e), fin = e.hasAttribute('data-fin');
      var total = l.filter(function (x) { return !x.hasAttribute('data-fin'); }).length;
      clearTimeout(delai);
      etapes.forEach(function (x) { x.classList.toggle('est-active', x === e); });
      e.setAttribute('data-sens', sens || 'avant');
      courante = e;
      if (fin) { depuisRecap = false; remplirRecap(); }
      if (compte) compte.textContent = fin ? 'Dernière étape' : 'Question ' + (n + 1) + ' sur ' + total;
      if (barre) barre.style.setProperty('--p', (fin ? 100 : Math.round((n + 1) / (total + 1) * 100)) + '%');
      if (retour) {
        var debut = n <= 0;
        retour.hidden = debut && !o.retourDebut;
        retour.querySelector('span').textContent = debut && o.retourDebut ? o.retourDebut[0] : 'Retour';
      }
      if (o.montrer) o.montrer(e);
      if (calme) return;
      // Si le haut du formulaire est sorti de l'écran, on y remonte : la question est toujours visible.
      if (!dansFenetre) {
        var haut = form.getBoundingClientRect().top;
        if (haut < 60 || haut > innerHeight * .7) {
          var y = scrollY + haut - 110;
          if (window.__lenis) window.__lenis.scrollTo(y, { duration: reduit ? 0 : .8 });
          else window.scrollTo({ top: y, behavior: reduit ? 'auto' : 'smooth' });
        }
      }
      var champ = fin ? null : champs(e).filter(function (i) { return !choix(i); })[0], q = e.querySelector('.question__q');
      if (champ) champ.focus({ preventScroll: true });
      else if (q) { q.setAttribute('tabindex', '-1'); q.focus({ preventScroll: true }); }
    }
    function precedente() {
      var l = liste(), n = l.indexOf(courante);
      if (n <= 0) { if (o.retourDebut) o.retourDebut[1](); return; }
      dire(courante, '');
      montrer(l[n - 1], 'arriere');
    }
    function suivante(passer) {
      var e = courante, f = passer ? null : faute(e);
      dire(e, f && f[1], f && f[0]);
      if (f) { if (!choix(f[0])) f[0].focus(); return; }
      var aller = e.querySelector('input[data-aller]:checked');
      if (aller) { location.href = aller.getAttribute('data-aller'); return; }
      var l = liste(), apres = l.slice(l.indexOf(e) + 1);
      // Après une correction depuis le récapitulatif : retour au récapitulatif, sauf si une question est devenue nécessaire.
      if (depuisRecap) return montrer(apres.filter(function (x) { return !x.hasAttribute('data-fin') && faute(x); })[0] || l[l.length - 1]);
      if (apres[0]) montrer(apres[0]);
      else if (o.soumettre) o.soumettre();
    }
    // Entrée passe à la question suivante (Ctrl ou Cmd + Entrée dans un texte long), sans envoyer le formulaire.
    form.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' || ev.isComposing) return;
      var t = ev.target;
      if (t.tagName === 'TEXTAREA' ? !(ev.metaKey || ev.ctrlKey) : t.tagName !== 'INPUT') return;
      ev.preventDefault();
      if (!courante.hasAttribute('data-fin')) suivante();
    });
    // L'envoi n'a lieu qu'à la dernière étape ; avant, le bouton d'envoi fait passer à la suite.
    form.addEventListener('submit', function (ev) {
      var l = liste(), derniere = courante === l[l.length - 1];
      var f = derniere && !courante.hasAttribute('data-fin') ? faute(courante) : null;
      if (derniere && !f) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      if (f) { dire(courante, f[1], f[0]); f[0].focus(); } else suivante();
    });
    form.addEventListener('pointerdown', function () { pointeur = Date.now(); }, true);
    form.addEventListener('change', function (ev) { var e = ev.target.closest('.question'); if (e) dire(e, ''); });
    form.addEventListener('click', function (ev) {
      var t = ev.target;
      // Un choix unique fait au doigt ou à la souris : on montre la sélection un instant, puis la question suivante.
      // Au clavier (flèches), on attend Entrée ou « Continuer ».
      if (t.type === 'radio' && t.closest('.question') === courante && Date.now() - pointeur < 1500) {
        clearTimeout(delai); delai = setTimeout(function () { suivante(); }, reduit ? 0 : 280); return;
      }
      var b = t.closest('[data-suivant], [data-passer], [data-parcours-retour]');
      if (!b || !form.contains(b)) return;
      if (b.hasAttribute('data-parcours-retour')) precedente(); else suivante(b.hasAttribute('data-passer'));
    });
    var api = {
      liste: liste, montrer: montrer, courante: function () { return courante; },
      // Va à la question qui contient ce champ (ou à cette étape), avec un message si besoin.
      vers: function (el, texte) {
        var e = el.classList && el.classList.contains('question') ? el : el.closest('.question'); if (!e) return;
        depuisRecap = !!(courante && courante.hasAttribute('data-fin'));
        montrer(e, 'arriere');
        if (texte) dire(e, texte, el);
      }
    };
    form.__parcours = api;
    var depart = o.debut ? form.querySelector('[data-etape="' + o.debut + '"]') : null;
    montrer(depart && posee(depart) ? depart : liste()[0], 'avant', true);
    return api;
  }

  // ── Haut de l'accueil : « Vous êtes… », et le devis continue sur sa page, à la question suivante ──
  $('[data-depart]').forEach(function (form) {
    function aller() { var p = form.querySelector('[name="profil"]:checked'); if (p) location.href = 'devis.html#' + p.value; }
    parcours(form, { soumettre: aller });
    form.addEventListener('submit', function (e) { e.preventDefault(); aller(); });
  });

  // ── Demande de devis : question par question, puis l'envoi par e-mail et le message WhatsApp tout prêt ──
  var PROFILS = { conciergerie: 'location', bureaux: 'entreprise', particuliers: 'particulier' };
  $('[data-devis]').forEach(function (form) {
    var profils = $('input[name="profil"]', form), puces = $('[data-pour]', form);
    var cp = form.querySelector('[name="cp"]');
    function filtrer() {
      var p = (profils.filter(function (r) { return r.checked; })[0] || profils[0]).getAttribute('data-profil');
      puces.forEach(function (el) {
        var montre = el.getAttribute('data-pour').split(' ').indexOf(p) > -1;
        el.hidden = !montre;
        if (!montre) el.querySelector('input').checked = false;
      });
    }
    profils.forEach(function (r) { r.addEventListener('change', filtrer); });
    // Arrivée depuis un simulateur (devis.html#estimation) : son estimation est gardée dans l'onglet,
    // les questions déjà réglées par le simulateur ne sont pas reposées.
    var voulu = location.hash.replace('#', ''), simu = null;
    if (voulu === 'estimation') { try { simu = JSON.parse(sessionStorage.getItem('ok-simu') || 'null'); } catch (err) {} }
    if (simu && !(simu.type && Array.isArray(simu.message))) simu = null;
    if (simu) voulu = PROFILS[simu.type] || '';
    // Arrivée depuis une page précise (devis.html#location, #entreprise, #particulier) : le profil est déjà choisi.
    var connu = profils.filter(function (r) { return r.getAttribute('data-profil') === voulu; })[0];
    if (connu) connu.checked = true;
    filtrer();
    var revenir = simu ? function () { location.href = (simu.page || 'index.html') + '#simulateur'; } : null;
    if (simu) {
      ['profil', 'prestation', 'rythme'].forEach(function (n) { form.querySelector('[data-etape="' + n + '"]').setAttribute('data-ignorer', ''); });
      var estime = form.querySelector('[data-estimation]');
      estime.querySelector('[data-estimation-nom]').textContent = simu.nom;
      estime.querySelector('[data-estimation-prix]').textContent = simu.estimation;
      estime.hidden = false;
    }

    rappeler(form);

    var parc = parcours(form, {
      debut: simu ? 'cp' : connu ? 'prestation' : '',
      retourDebut: revenir ? ['Retour au simulateur', revenir] : null,
      recapAvant: function () { return simu ? [['Estimation', simu.nom + ' : ' + simu.estimation, revenir]] : []; }
    });

    // Ce que demandent les deux envois : une prestation (ou l'estimation d'un simulateur) et un code postal.
    function collecter() {
      var choix = function (nom) { return $('input[name="' + nom + '"]:checked', form).map(function (i) { return i.value; }); };
      if (!REGLES.cp[0](cp.value)) { parc.vers(cp, 'Indiquez votre code postal : cinq chiffres.'); return null; }
      if (simu) return { type: simu.type, valeurs: simu.valeurs };
      var besoins = choix('prestation');
      if (!besoins.length) { parc.vers(form.querySelector('[data-etape="prestation"]'), 'Choisissez au moins une prestation.'); return null; }
      return { type: 'demande', profil: choix('profil')[0], prestations: besoins, rythme: choix('rythme')[0] || '',
               detail: form.querySelector('[name="detail"]').value.trim().slice(0, 1500) };
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = collecter(); if (!d) return;
      var c = coordonnees(form), code = codeOffre(), detail = form.querySelector('[name="detail"]').value.trim().slice(0, 1500);
      var plus = ['Code postal : ' + c.cp];
      if (c.prenom) plus.push('Prénom : ' + c.prenom);
      if (c.societe) plus.push('Société : ' + c.societe);
      if (code) plus.push('Code de bienvenue : ' + code);
      var lignes;
      if (simu) {
        // Le message du simulateur, avec les coordonnées glissées avant la ligne de l'estimation.
        lignes = simu.message.slice();
        lignes.splice.apply(lignes, [lignes.length - 2, 0].concat(plus));
      } else {
        lignes = ['Bonjour We Klean, je souhaite un devis.', '', 'Je suis : ' + d.profil, 'Besoin : ' + d.prestations.join(', ')];
        if (d.rythme) lignes.push('Rythme : ' + d.rythme);
        lignes = lignes.concat(plus);
      }
      if (detail) lignes.push('', detail);
      retenir(c);
      d.contact = c; d.code = code;
      envoiPuisWhatsApp(form, '/devis', d, lignes, 'demande');
    });
  });

  // ── Nous écrire : question par question, puis l'envoi par e-mail et le message WhatsApp tout prêt ──
  $('[data-contact]').forEach(function (form) {
    var candidature = location.hash === '#candidature';
    if (candidature) form.querySelector('[name="sujet"][value="equipe"]').checked = true;
    rappeler(form);
    parcours(form, { debut: candidature ? 'presentation' : '' });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = function (n) { var i = form.querySelector('[name="' + n + '"]'); return i ? i.value.trim() : ''; };
      var s = form.querySelector('[name="sujet"]:checked');
      var lignes = s && s.value === 'equipe'
        ? ['Bonjour We Klean, je souhaite rejoindre l’équipe.', '', 'Ville : ' + v('ville'), '', v('presentation')]
        : ['Bonjour We Klean,', '', 'Sujet : ' + (s ? s.parentNode.querySelector('span').textContent : 'autre chose'), '', v('message')];
      lignes.push('', v('nom').replace(/\s+/g, ' '));
      retenir({ nom: v('nom'), email: v('email') });
      envoiPuisWhatsApp(form, '/contact', { sujet: s ? s.value : '', message: v('message'), presentation: v('presentation'),
        ville: v('ville'), nom: v('nom').replace(/\s+/g, ' '), email: v('email') }, lignes, 'message');
    });
  });

  // ── Simulateurs : une estimation tout de suite, le devis par e-mail ou sur WhatsApp ──
  // Le calcul est dans assets/js/calculs.js (partagé avec le service d'envoi) ;
  // les prix viennent de TARIFS, en haut de outils/build.py, glissés dans la page en JSON.
  var T = null;
  try { T = JSON.parse(document.getElementById('tarifs').textContent); } catch (err) {}
  var K = window.OK_CALCULS;

  $('[data-simu]').forEach(function (form) {
    var type = form.getAttribute('data-simu');
    if (!T || !K) return;
    var sortie = function (n) { return form.querySelector('[data-sortie="' + n + '"]'); };
    var prixEl = sortie('prix'), dernier = null, delai;
    var CONTACT = ['email', 'prenom', 'societe', 'tel', 'cp', 'site_web'];
    function lire() {
      var v = { option: [] };
      $('input', form).forEach(function (i) {
        if (CONTACT.indexOf(i.name) > -1) return;
        if (i.type === 'radio') { if (i.checked) v[i.name] = i.value; }
        else if (i.type === 'checkbox') { if (i.checked) v[i.name].push(i.value); }
        else v[i.name] = i.value;
      });
      return v;
    }
    // Le grand chiffre glisse jusqu'à sa nouvelle valeur.
    function compter(n) {
      var de = dernier; dernier = n;
      cancelAnimationFrame(prixEl._raf);
      if (reduit || de === null) { prixEl.textContent = K.euros(n); return; }
      var t0 = performance.now();
      (function pas(t) {
        var k = Math.min(1, (t - t0) / 450), e = 1 - Math.pow(1 - k, 3);
        prixEl.textContent = K.euros(de + (n - de) * e);
        if (k < 1) prixEl._raf = requestAnimationFrame(pas);
      })(t0);
    }
    // Une option qui dépend d'un nombre (les fournitures sans bloc sanitaire) est grisée tant qu'il vaut 0.
    function besoins() {
      $('[data-besoin]', form).forEach(function (l) {
        var n = form.querySelector('[name="' + l.getAttribute('data-besoin') + '"]'), i = l.querySelector('input');
        var off = !n || !(+n.value > 0);
        i.disabled = off; if (off) i.checked = false;
        l.classList.toggle('puce--grisee', off);
      });
    }
    // Un champ qui ne vaut que pour un choix (data-si="linge=fourni") n'apparaît qu'avec ce choix.
    function conditions() {
      $('[data-si]', form).forEach(function (el) {
        var c = el.getAttribute('data-si').split('='), coche = form.querySelector('[name="' + c[0] + '"]:checked');
        el.hidden = !coche || coche.value !== c[1];
      });
    }
    function maj(tout_de_suite) {
      conditions();
      besoins();
      var r = K.calculer(type, T, lire());
      $('.glisse', form).forEach(function (g) {
        g.style.setProperty('--p', (g.value - g.min) / (g.max - g.min) * 100 + '%');
        var o = form.querySelector('[data-valeur="' + g.name + '"]');
        if (o) o.textContent = (+g.value).toLocaleString('fr-FR') + ' m²' + (+g.value >= +g.max ? ' et plus' : '');
      });
      compter(r.prix);
      if (sortie('unite')) sortie('unite').textContent = r.unite;
      sortie('lignes').innerHTML = r.lignes.map(function (l) {
        return '<li><span>' + l[0] + '</span><b>' + (typeof l[1] === 'number' ? K.euros(l[1]) + ' €' : l[1]) + '</b></li>';
      }).join('');
      sortie('bas').innerHTML = '<span>' + r.bas[0] + '</span><b>' + r.bas[1] + '</b>';
      // Le texte lu par les lecteurs d'écran suit l'affichage : tout de suite après un choix, un peu après la fin d'un glissement.
      clearTimeout(delai);
      var annonce = function () { sortie('annonce').textContent = 'Estimation : ' + r.annonce; };
      if (tout_de_suite) annonce(); else delai = setTimeout(annonce, 400);
      return r;
    }
    form.addEventListener('input', function (e) { if (CONTACT.indexOf(e.target.name) < 0) maj(); });
    form.addEventListener('change', function (e) { if (CONTACT.indexOf(e.target.name) < 0) maj(true); });
    $('[data-pas]', form).forEach(function (b) {
      b.addEventListener('click', function () {
        var i = b.parentNode.querySelector('input'), n = (+i.value || 0) + +b.getAttribute('data-pas');
        i.value = Math.min(+i.max, Math.max(+i.min, n));
        maj(true);
      });
    });
    // De retour du devis, les choix faits avant sont remis dans le simulateur.
    try {
      var garde = JSON.parse(sessionStorage.getItem('ok-simu') || 'null');
      if (garde && garde.type === type && garde.valeurs) Object.keys(garde.valeurs).forEach(function (k) {
        var v = garde.valeurs[k];
        $('[name="' + k + '"]', form).forEach(function (i) {
          if (i.type === 'radio') i.checked = String(v) === i.value;
          else if (i.type === 'checkbox') i.checked = Array.isArray(v) && v.indexOf(i.value) > -1;
          else if (!Array.isArray(v)) i.value = v;
        });
      });
    } catch (err) {}
    // « Recevoir mon devis détaillé » : l'estimation part avec le visiteur vers le formulaire de devis,
    // qui pose ses questions une à une (code postal, prénom…) puis prépare le message.
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var r = maj(true);
      try {
        sessionStorage.setItem('ok-simu', JSON.stringify({ type: type, valeurs: r.valeurs, nom: r.nom, estimation: r.estimation,
          message: r.message, page: location.pathname.split('/').pop() || 'index.html' }));
      } catch (err) {}
      location.href = 'devis.html#estimation';
    });
    maj();
  });

  // ── Offre de bienvenue : la fenêtre qui s'ouvre à la première visite ────
  // Elle s'ouvre seule une fois par visite, pas avant la fin de l'ouverture du site,
  // et plus du tout pendant 14 jours après « Non merci », ni après l'envoi du code.
  // Sur téléphone, elle s'ouvre seule en bas de l'écran, sans bloquer la page.
  var fenetre = document.getElementById('offre');
  // Sans fenêtre, les boutons de l'offre disparaissent ; la bande du haut reste : c'est un lien vers les conditions.
  if (!fenetre || !fenetre.showModal) $('[data-ouvrir-offre]').forEach(function (b) { if (!b.hasAttribute('href')) (b.closest('li') || b).hidden = true; });
  if (fenetre && parEmail && fenetre.showModal) {
    var etat = memoire('ok-offre') || {};
    var feuille = matchMedia('(max-width: 640px)');
    var fFormulaire = fenetre.querySelector('form'), fMerci = fenetre.querySelector('.offre__merci');
    var fErreur = fenetre.querySelector('.offre__erreur'), fBouton = fFormulaire.querySelector('[type="submit"]');
    var fermer = function () { if (fenetre.open) fenetre.close(); };
    // Trois questions, une à la fois : le nom, le téléphone, l'e-mail. La dernière envoie.
    var fParcours = parcours(fFormulaire, { soumettre: function () { if (fFormulaire.requestSubmit) fFormulaire.requestSubmit(fBouton); else fBouton.click(); } });
    var ouvrir = function (seule) {
      if (fenetre.open) return;
      var modale = !(seule && feuille.matches);
      if (modale) { fenetre.showModal(); h.classList.add('fenetre-ouverte'); if (window.__lenis) window.__lenis.stop(); }
      else fenetre.show();
      fenetre.classList.toggle('offre--feuille', !modale);
      rappeler(fFormulaire);
      // On reprend à la première question sans réponse (nom et téléphone déjà connus dans ce navigateur, par exemple).
      var vide = $('.saisie', fFormulaire).filter(function (i) { return !i.value; })[0];
      fParcours.montrer(vide ? vide.closest('.question') : fParcours.liste()[0], 'avant', true);
      if (modale && !feuille.matches && fMerci.hidden) {
        setTimeout(function () { var c = fParcours.courante().querySelector('.saisie'); if (c) c.focus(); }, 60);
      }
    };
    fenetre.addEventListener('close', function () {
      h.classList.remove('fenetre-ouverte'); if (window.__lenis) window.__lenis.start();
      etat = memoire('ok-offre') || {};
      if (!etat.inscrit) { etat.ferme = Date.now(); memoire('ok-offre', etat); }
    });
    $('[data-fermer]', fenetre).forEach(function (b) { b.addEventListener('click', fermer); });
    fenetre.addEventListener('click', function (e) { if (e.target === fenetre) fermer(); });   // clic sur le fond
    fenetre.addEventListener('keydown', function (e) { if (e.key === 'Escape') fermer(); });
    $('[data-ouvrir-offre]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); ouvrir(false); }); });

    var recemment = etat.ferme && Date.now() - etat.ferme < 14 * 864e5;
    var dejaVue = false; try { dejaVue = sessionStorage.getItem('ok-offre-vue'); } catch (err) {}
    if (!etat.inscrit && !recemment && !dejaVue) {
      setTimeout(function () {
        if (document.body.classList.contains('menu-ouvert') || document.querySelector('dialog[open]')) return;
        try { sessionStorage.setItem('ok-offre-vue', '1'); } catch (err) {}
        ouvrir(true);
      }, h.classList.contains('intro') ? 5200 : 2400);
    }

    fFormulaire.addEventListener('submit', function (e) {
      e.preventDefault();
      var champ = function (n) { return fFormulaire.querySelector('[name="' + n + '"]'); };
      var nom = champ('nom').value.trim().replace(/\s+/g, ' '), tel = champ('tel').value.trim(), email = champ('email').value.trim();
      var dire = function (t) { fErreur.textContent = t; };
      // Le premier champ à corriger reçoit le message et le curseur.
      var faute = nom.length < 2 ? ['nom', 'Indiquez votre nom ou celui de votre entreprise.']
        : !NOM_OK.test(nom) ? ['nom', 'Indiquez seulement votre nom ou celui de votre entreprise.']
        : tel.replace(/\D/g, '').length < 9 ? ['tel', tel ? 'Ce numéro de téléphone semble incomplet.' : 'Indiquez votre numéro de téléphone.']
        : !EMAIL_OK.test(email) ? ['email', email ? 'Cette adresse e-mail semble incomplète.' : 'Indiquez votre adresse e-mail.']
        : null;
      ['nom', 'tel', 'email'].forEach(function (n) { champ(n).removeAttribute('aria-invalid'); });
      if (faute) { champ(faute[0]).setAttribute('aria-invalid', 'true'); dire(faute[1]); champ(faute[0]).focus(); return; }
      dire('');
      var texte = fBouton.innerHTML; fBouton.disabled = true; fBouton.textContent = 'Envoi…';
      envoyer('/offre', {
        email: email, nom: nom, tel: tel, offres: champ('offres').checked,
        site_web: champ('site_web').value, page: location.pathname
      }).then(function (r) {
        if (!r.ok) throw r;
        memoire('ok-offre', { inscrit: Date.now() }); retenir({ email: email, tel: tel, nom: nom });
        fMerci.querySelector('[data-offre-email]').textContent = email;
        fMerci.querySelector('[data-offre-demo]').hidden = !r.demo;
        fFormulaire.hidden = true; fMerci.hidden = false;
        var non = fenetre.querySelector('.offre__non'); if (non) non.hidden = true;   // plus de « Non merci » une fois inscrit
        fMerci.querySelector('h2').focus();
      }).catch(function (r) { dire((r && r.message) || ECHEC); })
        .then(function () { fBouton.disabled = false; fBouton.innerHTML = texte; });
    });
  }

  // ── Mouvement ────────────────────────────────────────────────────────────
  if (!window.gsap || !window.ScrollTrigger) { h.classList.remove('anime', 'intro'); return; }
  if (reduit) return;
  // Arrivé après le filet de sécurité (CDN lent) : la page est déjà visible, on anime la suite sans rejouer l'ouverture.
  var tard = !h.classList.contains('anime');
  window.__moteur = true;
  if (tard) { gsap.set('[data-intro],[data-intro-fondu]', { visibility: 'visible' }); h.classList.add('anime'); h.classList.remove('intro'); }
  gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(SplitText);
  ScrollTrigger.config({ ignoreMobileResize: true });
  var grand = matchMedia('(min-width: 900px) and (pointer: fine)').matches;
  var E = 'expo.out';
  var attente = document.fonts && document.fonts.ready
    ? Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 300); })])
    : Promise.resolve();
  attente.then(demarrer);

  function lignes(el, vars) {
    if (!window.SplitText) return gsap.from(el, Object.assign({ y: 40, autoAlpha: 0, duration: 1.1, ease: E }, vars));
    SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'l', autoSplit: true, onSplit: function (s) {
      return gsap.from(s.lines, Object.assign({ yPercent: 115, duration: 1.25, ease: E, stagger: .085 }, vars));
    } });
  }

  function demarrer() {
    var lenis = null;
    if (grand && window.Lenis) {
      lenis = window.__lenis = new Lenis({ lerp: .09, wheelMultiplier: 1 });
      if (h.classList.contains('fenetre-ouverte')) lenis.stop();
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
      $('a[href^="#"]').forEach(function (a) {
        a.addEventListener('click', function (e) {
          var id = a.getAttribute('href'); if (id.length < 2) return;
          var c = document.querySelector(id);
          if (c) { e.preventDefault(); lenis.scrollTo(c, { offset: -90, duration: 1.4 }); }
        });
      });
    }
    gsap.to('.progression', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } });
    ScrollTrigger.create({ start: 60, end: 'max', toggleClass: { targets: '.pilule', className: 'pilule--pleine' } });

    // -- ouverture : le rideau, puis le haut de page -------------------------
    var tl = gsap.timeline({ defaults: { ease: E } });
    var rideau = document.querySelector('.rideau');
    if (rideau && h.classList.contains('intro') && !tard) {
      if (lenis) lenis.stop();
      tl.from($('.rideau .mot > span'), { yPercent: 120, duration: .9, stagger: .035 })
        .to(rideau, { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, '+=.95')
        .add(function () { rideau.remove(); if (lenis) lenis.start(); });
    } else if (rideau) { rideau.remove(); }
    if (grand && !tard) {
      var debut = tl.duration() ? '-=.6' : 0;
      $('[data-intro-image]').forEach(function (v) {
        var volets = $('.hero__volet', v);
        if (volets.length) tl.from(volets, { yPercent: 16, autoAlpha: 0, duration: 1.4, stagger: .1, clearProps: 'transform,opacity,visibility' }, debut);
        else $('img', v).forEach(function (img) { tl.from(img, { scale: 1.08, duration: 1.2 }, debut); });
      });
      $('[data-intro]').forEach(function (t) {
        gsap.set(t, { visibility: 'visible' });
        tl.from(t.firstElementChild || t, { yPercent: 108, duration: .7 }, debut);
      });
      var fondus = $('[data-intro-fondu]');
      if (fondus.length) { gsap.set(fondus, { visibility: 'visible' }); tl.from(fondus, { y: 16, autoAlpha: 0, duration: .55, stagger: .05 }, tl.duration() ? '-=.55' : 0); }
    }

    // -- la grande photo se referme en carte arrondie ------------------------
    $('[data-hero-retrecit]').forEach(function (hero) {
      var st = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
      gsap.to(hero, { clipPath: grand ? 'inset(0% 2.5% 7% 2.5% round 28px)' : 'inset(0% 0% 4% 0% round 0px 0px 22px 22px)', ease: 'none', scrollTrigger: st });
      var img = hero.querySelector('img');
      if (img) gsap.to(img, { yPercent: grand ? 12 : 7, ease: 'none', scrollTrigger: st });
    });

    // -- titres de section, révélés ligne par ligne --------------------------
    $('main h2:not([data-sans-split])').forEach(function (t) {
      lignes(t, { scrollTrigger: { trigger: t, start: 'top 88%', once: true } });
    });

    // -- montées en fondu ----------------------------------------------------
    var fond = $('.apparait').filter(function (el) { return !el.closest('[data-intro-fondu]') && !el.hasAttribute('data-intro-fondu'); });
    gsap.set(fond, { autoAlpha: 0, y: grand ? 44 : 24 });
    ScrollTrigger.batch(fond, { start: 'top 92%', once: true, onEnter: function (b) { gsap.to(b, { autoAlpha: 1, y: 0, duration: 1.15, ease: E, stagger: .09, overwrite: true }); } });

    // -- photos : dévoilement de bas en haut, puis parallaxe -----------------
    $('[data-image]').forEach(function (cadre) {
      var img = cadre.querySelector('img'); if (!img) return;
      var par = cadre.hasAttribute('data-parallax');
      var rond = cadre.getAttribute('data-image-rayon') || '24px';   // 0px : la photo du haut d'une carte, déjà arrondie par la carte
      gsap.fromTo(cadre, { clipPath: 'inset(100% 0% 0% 0% round ' + rond + ')' }, { clipPath: 'inset(0% 0% 0% 0% round ' + rond + ')', duration: 1.5, ease: 'expo.inOut', scrollTrigger: { trigger: cadre, start: 'top 90%', once: true } });
      gsap.fromTo(img, { scale: par ? 1.38 : 1.25 }, { scale: par ? 1.14 : 1, duration: 1.9, ease: E, scrollTrigger: { trigger: cadre, start: 'top 90%', once: true } });
    });
    $('[data-parallax]').forEach(function (cadre) {
      var img = cadre.querySelector('img'); if (!img) return;
      var a = parseFloat(cadre.getAttribute('data-parallax')) || 8; if (!grand) a *= .5;
      gsap.fromTo(img, { yPercent: -a }, { yPercent: a, ease: 'none', scrollTrigger: { trigger: cadre, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    // -- compteur et moitié qui revient --------------------------------------
    $('[data-compteur]').forEach(function (el) {
      var cible = parseFloat(el.textContent); if (isNaN(cible)) return;
      var o = { v: 0 }; el.textContent = '0';
      gsap.to(o, { v: cible, duration: 1.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true }, onUpdate: function () { el.textContent = Math.round(o.v); } });
    });
    $('.moitie__barre i:last-child').forEach(function (el) {
      gsap.from(el, { scaleX: 0, duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });

    // -- bandeau en boucle, sensible à la vitesse de défilement --------------
    $('[data-defilant]').forEach(function (b) {
      var rangs = b.querySelector('.rangs'); if (!rangs) return;
      var boucle = gsap.to(rangs, { xPercent: -50, ease: 'none', duration: grand ? 38 : 26, repeat: -1 });
      if (grand) ScrollTrigger.create({ trigger: b, start: 'top bottom', end: 'bottom top', onUpdate: function (s) {
        var v = s.getVelocity() / 260;
        gsap.to(boucle, { timeScale: (s.direction < 0 ? -1 : 1) * Math.min(5, 1 + Math.abs(v)), duration: .25, overwrite: true });
        gsap.to(boucle, { timeScale: s.direction < 0 ? -1 : 1, duration: 1.2, delay: .25, overwrite: 'auto' });
      } });
    });

    // -- boutons magnétiques (souris seulement) ------------------------------
    if (grand) $('.btn').forEach(function (b) {
      var x = gsap.quickTo(b, 'x', { duration: .5, ease: 'power3' }), y = gsap.quickTo(b, 'y', { duration: .5, ease: 'power3' });
      b.addEventListener('mousemove', function (e) { var r = b.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * .22); y((e.clientY - r.top - r.height / 2) * .32); });
      b.addEventListener('mouseleave', function () { x(0); y(0); });
    });

    // -- signature géante du pied de page ------------------------------------
    $('.signature span').forEach(function (s) {
      if (!window.SplitText) return;
      var p = SplitText.create(s, { type: 'chars', mask: 'chars' });
      var suite = p.chars.slice(), flacon = s.querySelector('.flacon');
      if (flacon) suite.splice(2, 0, flacon);   // le flacon monte à sa place, entre « ou » et « klean! »
      gsap.from(suite, { yPercent: 110, duration: 1.2, ease: E, stagger: .035, scrollTrigger: { trigger: s, start: 'top 96%', once: true } });
    });

    window.addEventListener('load', function () { ScrollTrigger.refresh(); });
  }
  // ── Avant, après : un curseur par pièce, des onglets quand il y en a plusieurs ──
  // Le curseur (input range) sert au clavier ; à la souris et au doigt, on fait glisser n'importe où sur la photo.
  $('[data-avap]').forEach(function (cadre) {
    var curseur = cadre.querySelector('.avap__curseur'), tient = false;
    function placer(v) { v = Math.max(0, Math.min(100, v)); cadre.style.setProperty('--pos', v + '%'); curseur.value = Math.round(v); }
    function suivre(e) { var r = cadre.getBoundingClientRect(); placer((e.clientX - r.left) / r.width * 100); }
    curseur.addEventListener('input', function () { placer(+curseur.value); });
    cadre.addEventListener('pointerdown', function (e) { tient = true; cadre.setPointerCapture(e.pointerId); suivre(e); cadre.classList.add('tient'); });
    cadre.addEventListener('pointermove', function (e) { if (tient) suivre(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { cadre.addEventListener(t, function () { tient = false; cadre.classList.remove('tient'); }); });
    // Un petit aller-retour du trait, la première fois que la photo arrive à l'écran, pour montrer qu'il bouge.
    if (!reduit && 'IntersectionObserver' in window) {
      var vu = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return; vu.disconnect();
        var t0 = null;
        (function pas(t) {
          if (tient) return; if (t0 === null) t0 = t;
          var k = Math.min(1, (t - t0) / 1400);
          placer(50 + Math.sin(k * Math.PI * 2) * 14 * (1 - k));
          if (k < 1) requestAnimationFrame(pas);
        })(performance.now());
      }, { threshold: .6 });
      vu.observe(cadre);
    }
  });
  $('.avap--onglets').forEach(function (bloc) {
    var onglets = $('[role="tab"]', bloc);
    function choisir(o, focus) {
      onglets.forEach(function (x) {
        var oui = x === o; x.setAttribute('aria-selected', oui ? 'true' : 'false'); x.tabIndex = oui ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !oui;
      });
      if (focus) o.focus();
    }
    onglets.forEach(function (o, i) {
      o.addEventListener('click', function () { choisir(o); });
      o.addEventListener('keydown', function (e) {
        var j = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: onglets.length - 1 }[e.key];
        if (j === undefined) return; e.preventDefault(); choisir(onglets[(j + onglets.length) % onglets.length], true);
      });
    });
  });
})();
