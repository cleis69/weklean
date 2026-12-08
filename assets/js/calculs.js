/* We Klean — le calcul des trois simulateurs.
   Un seul fichier pour deux usages : le site (estimation à l'écran, message WhatsApp)
   et le service d'envoi (envoi/), qui refait le calcul avant d'envoyer un devis par e-mail.
   Les prix ne sont pas ici : ils viennent de TARIFS, en haut de outils/build.py. */
(function (g) {
  var SEMAINES = 52 / 12;
  var euros = function (n) { return Math.round(n).toLocaleString('fr-FR').replace(/\s/g, ' '); };
  var duree = function (h) { var hh = Math.floor(h), mm = Math.round((h - hh) * 60); return hh + ' h' + (mm ? ' ' + (mm < 10 ? '0' : '') + mm : ''); };
  var pluriel = function (n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); };
  // Le rythme des particuliers : 0,5 ménage par semaine, c'est un ménage tous les quinze jours.
  var rythme = function (f) { return f === .5 ? '1 ménage tous les quinze jours' : pluriel(f, 'ménage') + ' par semaine'; };

  // Les choix possibles de chaque simulateur, avec le texte des puces de la page.
  // Une puce ajoutée dans la page doit l'être ici aussi.
  var CHOIX = {
    conciergerie: {
      taille: { studio: 'Studio', t2: '2 pièces', t3: '3 pièces', t4: '4 pièces et plus' },
      linge: { fourni: 'Fourni et lavé par nous', 'sur-place': 'Le vôtre, déjà sur place' },
      option: { reassort: 'Réassort des consommables', photos: 'Compte rendu photo' }
    },
    bureaux: {
      local: { bureaux: 'Bureaux', commerce: 'Commerce ou boutique', sante: 'Cabinet médical ou paramédical' },
      creneau: { tot: 'Tôt le matin', journee: 'En journée', soir: 'Le soir' },
      option: { vitres: 'Vitres intérieures, une fois par mois', consommables: 'Papier, savon et sacs fournis' }
    },
    particuliers: {
      option: { repassage: 'Repassage, 1 heure de plus' }
    }
  };
  // Les nombres : [minimum, maximum, valeur par défaut, valeurs permises (des entiers si absent)], comme dans la page.
  var NOMBRES = {
    conciergerie: { logements: [1, 200, 1], rotations: [1, 31, 8] },
    bureaux: { surface: [20, 1500, 150], passages: [1, 5, 3], sanitaires: [0, 20, 1] },
    particuliers: { frequence: [.5, 3, 1, [.5, 1, 2, 3]], duree: [2, 4, 3] }
  };
  var NOMS = { conciergerie: 'Locations saisonnières', bureaux: 'Bureaux et commerces', particuliers: 'Forfait ménage à domicile' };

  // Ne garde que des valeurs connues : un choix de la liste, un nombre dans ses bornes.
  function normaliser(type, brut) {
    var c = CHOIX[type], n = NOMBRES[type]; if (!c || !n) return null;
    brut = brut || {};
    var v = { option: [] };
    Object.keys(n).forEach(function (k) {
      var x = +brut[k], permis = n[k][3];
      if (permis) x = isNaN(x) ? NaN : permis.reduce(function (a, b) { return Math.abs(b - x) < Math.abs(a - x) ? b : a; });
      else x = Math.round(x);
      v[k] = isNaN(x) ? n[k][2] : Math.min(n[k][1], Math.max(n[k][0], x));
    });
    Object.keys(c).forEach(function (k) {
      if (k === 'option') {
        v.option = (Array.isArray(brut.option) ? brut.option : []).filter(function (o, i, t) { return c.option[o] && t.indexOf(o) === i; });
      } else {
        v[k] = c[k][brut[k]] ? brut[k] : Object.keys(c[k])[0];
      }
    });
    return v;
  }
  function libelle(type, cle, v) {
    var l = CHOIX[type][cle];
    return cle === 'option' ? v.option.map(function (o) { return l[o]; }).join(' ; ') : l[v[cle]];
  }

  // Chaque simulateur rend : le grand prix, le détail, la ligne surlignée,
  // le résumé des choix (e-mail) et le message WhatsApp.
  var CALCULS = {
    conciergerie: function (T, v, lib) {
      var t = T.conciergerie, lits = t.lits[v.taille], prix = t.menage[v.taille];
      var lignes = [['Ménage complet, lits faits', prix]];
      if (v.linge === 'fourni') { prix += lits * t.linge; lignes.push(['Linge pour ' + pluriel(lits, 'lit'), lits * t.linge]); }
      if (v.option.indexOf('reassort') > -1) { prix += t.reassort; lignes.push(['Réassort des consommables', t.reassort]); }
      if (v.option.indexOf('photos') > -1) { prix += t.photos; lignes.push(['Compte rendu photo', t.photos]); }
      var nb = v.logements * v.rotations, remise = 0;
      t.remises.forEach(function (r) { if (nb >= r[0]) remise = r[1]; });
      if (remise) { lignes.push(['Remise, ' + nb + ' ménages par mois', '−' + remise + ' %']); prix *= 1 - remise / 100; }
      // Un propriétaire ne récupère en général pas la TVA : on lui montre aussi le prix TTC.
      if (t.tva) lignes.push(['Soit, TVA comprise', prix * (1 + t.tva / 100)]);
      var mois = prix * nb;
      var resume = [
        ['Logements', v.logements + ' (' + lib('taille') + ')'],
        ['Ménages', v.rotations + ' par mois et par logement'],
        ['Linge', v.linge === 'fourni' ? 'fourni et lavé par We Klean' : 'le vôtre, déjà sur place']
      ];
      if (v.option.length) resume.push(['En plus', lib('option').toLowerCase()]);
      return {
        prix: prix, unite: 'HT par ménage', lignes: lignes,
        bas: ['Par mois, pour ' + pluriel(nb, 'ménage'), euros(mois) + ' € HT'],
        annonce: euros(prix) + ' euros hors taxes par ménage, ' + euros(mois) + ' euros par mois.',
        resume: resume,
        estimation: euros(prix) + ' € HT par ménage, soit ' + euros(mois) + ' € HT par mois',
        message: ['Bonjour We Klean, je souhaite un devis pour le ménage de mes locations saisonnières.', '']
          .concat(resume.map(function (r) { return r[0] + ' : ' + r[1]; }))
          .concat(['', 'Estimation du simulateur : ' + euros(prix) + ' € HT par ménage, soit ' + euros(mois) + ' € HT par mois.'])
      };
    },
    bureaux: function (T, v, lib) {
      var t = T.bureaux;
      // Un seul passage par semaine : la durée minimum est plus longue (t.minimum_hebdo).
      var minimum = v.passages === 1 && t.minimum_hebdo ? t.minimum_hebdo : t.minimum;
      var heures = Math.ceil(Math.max(minimum, v.surface / t.cadence[v.local] + v.sanitaires * t.sanitaire + (t.fixe || 0)) * 4) / 4;
      var passages = v.passages * SEMAINES, entretien = heures * t.taux * passages;
      var lignes = [['Entretien mensuel (' + duree(heures) + ' par passage)', entretien], ['Passages par mois', '≈ ' + Math.round(passages)]];
      var mois = entretien;
      if (v.option.indexOf('vitres') > -1) { var vi = Math.max(t.vitres_min, v.surface * t.vitres); mois += vi; lignes.push(['Vitres intérieures, une fois par mois', vi]); }
      if (v.option.indexOf('consommables') > -1 && v.sanitaires) { var co = v.sanitaires * t.consommables * passages; mois += co; lignes.push(['Papier, savon et sacs', co]); }
      var resume = [
        ['Locaux', lib('local') + ', ' + v.surface + (v.surface >= 1500 ? ' m² et plus' : ' m²')],
        ['Blocs sanitaires', String(v.sanitaires)],
        ['Passages', v.passages + ' par semaine, ' + lib('creneau').toLowerCase()]
      ];
      if (v.option.length) resume.push(['En plus', lib('option').toLowerCase()]);
      return {
        prix: mois, unite: 'HT par mois', lignes: lignes,
        bas: ['Par passage, en moyenne', euros(mois / passages) + ' € HT'],
        annonce: euros(mois) + ' euros hors taxes par mois.',
        resume: resume,
        estimation: euros(mois) + ' € HT par mois',
        message: ['Bonjour We Klean, je souhaite un devis pour l’entretien de mes locaux.', '']
          .concat(resume.map(function (r) { return r[0] + ' : ' + r[1]; }))
          .concat(['', 'Estimation du simulateur : ' + euros(mois) + ' € HT par mois.'])
      };
    },
    particuliers: function (T, v) {
      var t = T.particuliers, h = v.duree + (v.option.indexOf('repassage') > -1 ? t.repassage : 0);
      var heures = h * v.frequence * SEMAINES, mois = heures * t.taux, net = mois * (1 - t.credit / 100);
      var resume = [
        ['Rythme', rythme(v.frequence)],
        ['Durée', h + ' heures par ménage' + (v.option.length ? ', repassage compris' : '')]
      ];
      return {
        prix: mois, unite: 'TTC par mois',
        lignes: [[v.frequence === .5 ? '1 ménage de ' + duree(h) + ' tous les quinze jours' : pluriel(v.frequence, 'ménage') + ' de ' + duree(h) + ' par semaine', '≈ ' + Math.round(heures) + ' h par mois'],
                 ['Prix de l’heure', t.taux + ' € TTC'],
                 ['Crédit d’impôt de ' + t.credit + ' %', '−' + euros(mois - net) + ' €']],
        bas: ['Après crédit d’impôt', euros(net) + ' € par mois'],
        annonce: euros(mois) + ' euros par mois, ' + euros(net) + ' euros après crédit d’impôt.',
        resume: resume,
        estimation: euros(mois) + ' € TTC par mois, ' + euros(net) + ' € après crédit d’impôt',
        message: ['Bonjour We Klean, je souhaite un forfait de ménage à domicile.', '']
          .concat(resume.map(function (r) { return r[0] + ' : ' + r[1]; }))
          .concat(['', 'Estimation du simulateur : ' + euros(mois) + ' € TTC par mois, ' + euros(net) + ' € après crédit d’impôt.'])
      };
    }
  };

  function calculer(type, T, brut) {
    var v = normaliser(type, brut); if (!v || !T || !T[type]) return null;
    var r = CALCULS[type](T, v, function (cle) { return libelle(type, cle, v); });
    r.type = type; r.nom = NOMS[type]; r.valeurs = v;
    return r;
  }

  g.OK_CALCULS = { calculer: calculer, normaliser: normaliser, euros: euros, CHOIX: CHOIX, NOMS: NOMS };
})(typeof window !== 'undefined' ? window : globalThis);
