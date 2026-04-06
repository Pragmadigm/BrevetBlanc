/**
 * app.js — Contrôleur principal de l'application Brevet
 * Gère : navigation entre écrans, chargement des données JSON,
 *        rendu du dashboard, des cours, et orchestration des quiz.
 */

/* =====================================================
   ÉTAT GLOBAL
   ===================================================== */
const App = (() => {

  let pseudo        = '';       // pseudo de l'apprenant
  let dataCours     = [];       // contenu de cours.json
  let dataQuizzes   = {};       // contenu de quizzes.json
  let chapitreActif = null;     // chapitre ouvert (objet)
  let jeuActif      = null;     // jeu en cours (clé string)
  let contexteQuiz  = null;     // 'chapitre' | 'jeu'

  /* Couleurs attribuées aux jeux transversaux */
  const COULEURS_JEUX = {
    qui_suis_je:          '#e17055',
    chronologie:          '#0984e3',
    definitions:          '#00b894',
    flash:                '#fdcb6e',
    vrai_faux_transversal: '#6C5CE7'
  };

  /* ===================================================
     CHARGEMENT DES DONNÉES JSON
     =================================================== */

  /**
   * Charge un fichier JSON et retourne une Promise.
   * En cas d'erreur réseau, affiche un message.
   */
  async function chargerJSON(url) {
    try {
      const rep = await fetch(url);
      if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
      return await rep.json();
    } catch (e) {
      console.error('Erreur de chargement JSON:', url, e);
      afficherToast('⚠️ Impossible de charger les données. Vérifie que le site est ouvert depuis un serveur local.');
      return null;
    }
  }

  /**
   * Initialise l'application : charge les JSON, branche les événements.
   */
  async function init() {
    /* Charge les deux fichiers de données en parallèle */
    const [cours, quizzes] = await Promise.all([
      chargerJSON('data/cours.json'),
      chargerJSON('data/quizzes.json')
    ]);

    if (!cours || !quizzes) return; // erreur de chargement

    dataCours   = cours;
    dataQuizzes = quizzes;

    /* Branchement des événements une seule fois */
    brancherEvenements();

    /* Affiche l'écran d'accueil */
    afficherEcran('ecran-accueil');
  }

  /* ===================================================
     BRANCHEMENT DES ÉVÉNEMENTS
     =================================================== */

  function brancherEvenements() {
    /* Écran accueil */
    document.getElementById('btn-commencer').addEventListener('click', validerPseudo);
    document.getElementById('pseudo-input').addEventListener('keydown', e => {
      if (e.key === 'Enter') validerPseudo();
    });

    /* Dashboard */
    document.getElementById('btn-changer-pseudo').addEventListener('click', () => {
      afficherEcran('ecran-accueil');
    });

    /* Cours */
    document.getElementById('btn-retour-cours').addEventListener('click', () => {
      afficherEcran('ecran-dashboard');
      renderDashboard();
    });
    document.getElementById('btn-lancer-quiz').addEventListener('click', lancerQuizChapitre);

    /* Quiz */
    document.getElementById('btn-retour-quiz').addEventListener('click', confirmerQuitterQuiz);
    document.getElementById('btn-suivant').addEventListener('click', () => Quiz.questionSuivante());

    /* Résultats */
    document.getElementById('btn-rejouer').addEventListener('click', rejouerQuiz);
    document.getElementById('btn-retour-home').addEventListener('click', () => {
      afficherEcran('ecran-dashboard');
      renderDashboard();
    });
  }

  /* ===================================================
     NAVIGATION ENTRE ÉCRANS
     =================================================== */

  /**
   * Affiche un écran et masque les autres.
   * @param {string} id  ex: 'ecran-dashboard'
   */
  function afficherEcran(id) {
    document.querySelectorAll('.ecran').forEach(e => e.classList.remove('actif'));
    document.getElementById(id).classList.add('actif');
    window.scrollTo(0, 0);
  }

  /* ===================================================
     ÉCRAN 1 : ACCUEIL
     =================================================== */

  function validerPseudo() {
    const input = document.getElementById('pseudo-input');
    const valeur = input.value.trim();

    if (!valeur) {
      input.focus();
      input.style.borderColor = 'var(--couleur-erreur)';
      setTimeout(() => { input.style.borderColor = ''; }, 1500);
      return;
    }

    pseudo = valeur;
    document.getElementById('header-pseudo').textContent = '👤 ' + pseudo;

    afficherEcran('ecran-dashboard');
    renderDashboard();
  }

  /* ===================================================
     ÉCRAN 2 : DASHBOARD
     =================================================== */

  function renderDashboard() {
    renderProgressionGlobale();
    renderCartesChapitre();
    renderCartesJeux();
  }

  /* Barre de progression globale : % de chapitres avec ≥1 étoile */
  function renderProgressionGlobale() {
    let completes = 0;
    dataCours.forEach(ch => {
      const prog = Storage.getProgressionChapitre(pseudo, ch.id);
      if (prog && prog.etoiles > 0) completes++;
    });

    const pct = Math.round((completes / dataCours.length) * 100);
    document.getElementById('barre-progression-globale').style.width = pct + '%';
    document.getElementById('progression-pct').textContent = pct + '%';
  }

  /* Rend les cartes de chapitre */
  function renderCartesChapitre() {
    const grille = document.getElementById('grille-chapitres');
    grille.innerHTML = '';

    dataCours.forEach(ch => {
      const prog = Storage.getProgressionChapitre(pseudo, ch.id);
      const etoiles = prog ? prog.etoiles : 0;
      const score   = prog ? prog.meilleurScore : 0;
      const total   = prog ? prog.totalQuestions : 0;
      const pct     = (total > 0) ? Math.round((score / total) * 100) : 0;

      const carte = document.createElement('div');
      carte.className = 'carte-chapitre';
      carte.style.setProperty('--couleur-chapitre', ch.couleur);

      carte.innerHTML = `
        <div class="carte-chapitre-header">
          <span class="carte-emoji">${ch.emoji}</span>
          <div class="carte-info">
            <div class="carte-numero">Chapitre ${ch.numero}</div>
            <div class="carte-titre">${echapper(ch.titre)}</div>
            <div class="carte-sous-titre">${echapper(ch.sous_titre)}</div>
          </div>
        </div>
        <div class="carte-etoiles">${Storage.afficherEtoiles(etoiles)}</div>
        <div class="carte-barre">
          <div class="carte-barre-remplissage" style="width:${pct}%"></div>
        </div>
        ${etoiles === 3 ? '<div class="badge-termine">✓ Maîtrisé</div>' : ''}
      `;

      carte.addEventListener('click', () => afficherCours(ch));
      grille.appendChild(carte);
    });
  }

  /* Rend les cartes de jeux */
  function renderCartesJeux() {
    const grille = document.getElementById('grille-jeux');
    grille.innerHTML = '';

    const jeux = [
      { id: 'qui_suis_je',          titre: 'Qui suis-je ?',       emoji: '🕵️', desc: 'Retrouve les personnages historiques' },
      { id: 'chronologie',           titre: 'La Frise du Temps',   emoji: '📅', desc: 'Remets les événements dans l\'ordre' },
      { id: 'definitions',           titre: 'Le Dictionnaire',     emoji: '📖', desc: 'Associe chaque mot à sa définition' },
      { id: 'flash',                 titre: 'Questions Flash',      emoji: '⚡', desc: 'Des questions rapides sur tout le programme' },
      { id: 'vrai_faux_transversal', titre: 'Vrai ou Faux ?',      emoji: '✅', desc: 'Teste tes connaissances sur tous les chapitres' }
    ];

    jeux.forEach(jeu => {
      const prog = Storage.getProgressionJeu(pseudo, jeu.id);
      const etoiles = prog ? prog.etoiles : 0;
      const couleur = COULEURS_JEUX[jeu.id] || '#6C5CE7';

      const carte = document.createElement('div');
      carte.className = 'carte-jeu';
      carte.style.setProperty('--couleur-jeu', couleur);

      let scoreTexte = '';
      if (prog) {
        scoreTexte = `<div class="carte-jeu-score">${Storage.afficherEtoiles(etoiles)} — Record : ${prog.meilleurScore}/${prog.totalQuestions}</div>`;
      }

      carte.innerHTML = `
        <span class="carte-jeu-emoji">${jeu.emoji}</span>
        <div class="carte-jeu-titre">${echapper(jeu.titre)}</div>
        <div class="carte-jeu-desc">${echapper(jeu.desc)}</div>
        ${scoreTexte}
      `;

      carte.addEventListener('click', () => lancerJeu(jeu.id));
      grille.appendChild(carte);
    });
  }

  /* ===================================================
     ÉCRAN 3 : COURS
     =================================================== */

  function afficherCours(chapitre) {
    chapitreActif = chapitre;

    document.getElementById('cours-emoji').textContent = chapitre.emoji;
    document.getElementById('cours-titre').textContent = chapitre.titre;

    const conteneur = document.getElementById('cours-contenu');
    conteneur.innerHTML = '';

    /* ----- Sections de contenu ----- */
    chapitre.contenu.forEach(section => {
      const bloc = document.createElement('div');
      bloc.className = 'cours-section';
      bloc.innerHTML = `
        <div class="cours-section-titre">📌 ${echapper(section.titre)}</div>
        <ul>
          ${section.points.map(p => `<li>${echapper(p)}</li>`).join('')}
        </ul>
      `;
      conteneur.appendChild(bloc);
    });

    /* ----- Vocabulaire ----- */
    if (chapitre.vocabulaire && chapitre.vocabulaire.length > 0) {
      const vocaBloc = document.createElement('div');
      vocaBloc.className = 'cours-vocabulaire';
      vocaBloc.innerHTML = `
        <div class="cours-voca-titre">📝 Vocabulaire à connaître</div>
        <div class="voca-grille">
          ${chapitre.vocabulaire.map(v => `
            <div class="voca-carte">
              <div class="voca-mot">${echapper(v.mot)}</div>
              <div class="voca-definition">${echapper(v.definition)}</div>
            </div>
          `).join('')}
        </div>
      `;
      conteneur.appendChild(vocaBloc);
    }

    /* ----- Dates clés ----- */
    if (chapitre.dates_cles && chapitre.dates_cles.length > 0) {
      const datesBloc = document.createElement('div');
      datesBloc.className = 'cours-dates';
      datesBloc.innerHTML = `
        <div class="dates-titre">📅 Dates à retenir</div>
        <div class="dates-liste">
          ${chapitre.dates_cles.map(d => `
            <div class="date-item">
              <div class="date-annee">${echapper(d.date)}</div>
              <div class="date-evenement">${echapper(d.evenement)}</div>
            </div>
          `).join('')}
        </div>
      `;
      conteneur.appendChild(datesBloc);
    }

    afficherEcran('ecran-cours');
  }

  /* ===================================================
     QUIZ DE CHAPITRE
     =================================================== */

  function lancerQuizChapitre() {
    if (!chapitreActif) return;
    const donneesQuiz = dataQuizzes.chapitres[chapitreActif.id];
    if (!donneesQuiz) {
      afficherToast('Pas de quiz disponible pour ce chapitre.');
      return;
    }

    contexteQuiz = 'chapitre';
    afficherEcran('ecran-quiz');

    Quiz.lancerQuizChapitre(donneesQuiz, chapitreActif.id, resultat => {
      afficherResultats(resultat);
    });
  }

  /* ===================================================
     JEUX TRANSVERSAUX
     =================================================== */

  function lancerJeu(jeuId) {
    const donneesJeu = dataQuizzes.jeux[jeuId];
    if (!donneesJeu) {
      afficherToast('Jeu non disponible.');
      return;
    }

    jeuActif     = jeuId;
    contexteQuiz = 'jeu';
    afficherEcran('ecran-quiz');

    Quiz.lancerJeu(donneesJeu, jeuId, resultat => {
      afficherResultats(resultat);
    });
  }

  /* ===================================================
     QUITTER LE QUIZ
     =================================================== */

  function confirmerQuitterQuiz() {
    /* Retourne au cours si on était en quiz de chapitre, sinon au dashboard */
    if (contexteQuiz === 'chapitre' && chapitreActif) {
      afficherEcran('ecran-cours');
    } else {
      afficherEcran('ecran-dashboard');
      renderDashboard();
    }
  }

  /* ===================================================
     ÉCRAN 5 : RÉSULTATS
     =================================================== */

  function afficherResultats(resultat) {
    const { score, total, chapitreId, jeuId } = resultat;

    /* Sauvegarde le score */
    if (chapitreId) {
      Storage.sauvegarderQuizChapitre(pseudo, chapitreId, score, total);
    } else if (jeuId) {
      Storage.sauvegarderJeu(pseudo, jeuId, score, total);
    }

    const etoiles = Storage.calculerEtoiles(score, total);
    const pct     = total > 0 ? Math.round((score / total) * 100) : 0;

    /* Étoiles */
    document.getElementById('resultats-etoiles').textContent = Storage.afficherEtoiles(etoiles);

    /* Titre contextuel */
    let titre;
    if (pct >= 90)      titre = '🎉 Excellent !';
    else if (pct >= 70) titre = '👍 Bien joué !';
    else if (pct >= 50) titre = '🙂 Pas mal !';
    else                titre = '💪 Continue !';
    document.getElementById('resultats-titre').textContent = titre;

    /* Score */
    document.getElementById('resultats-score').textContent = `${score} / ${total}`;

    /* Message */
    const msgs = {
      90: ['Parfait, tu maîtrises !', 'C\'est du très haut niveau !', 'Chapeau l\'artiste 🎩'],
      70: ['Très bien, encore un petit effort !', 'Tu y es presque !', 'Beau travail !'],
      50: ['C\'est un début, continue !', 'Relis le cours et réessaie !', 'Tu progresses !'],
      0:  ['Ne lâche pas !', 'Relis bien la fiche de cours.', 'Tout le monde commence quelque part !']
    };
    const seuil = pct >= 90 ? 90 : pct >= 70 ? 70 : pct >= 50 ? 50 : 0;
    const listeMsg = msgs[seuil];
    document.getElementById('resultats-message').textContent = listeMsg[Math.floor(Math.random() * listeMsg.length)];

    /* Détail (record éventuel) */
    const detail = document.getElementById('resultats-detail');
    if (chapitreId) {
      const ancien = Storage.getProgressionChapitre(pseudo, chapitreId);
      detail.textContent = `Ton record pour ce chapitre : ${ancien ? ancien.meilleurScore + '/' + ancien.totalQuestions : score + '/' + total}`;
    } else if (jeuId) {
      const ancien = Storage.getProgressionJeu(pseudo, jeuId);
      detail.textContent = `Ton record pour ce jeu : ${ancien ? ancien.meilleurScore + '/' + ancien.totalQuestions : score + '/' + total}`;
    } else {
      detail.textContent = '';
    }

    afficherEcran('ecran-resultats');
  }

  /* Rejouer le même quiz / jeu */
  function rejouerQuiz() {
    if (contexteQuiz === 'chapitre' && chapitreActif) {
      lancerQuizChapitre();
    } else if (contexteQuiz === 'jeu' && jeuActif) {
      lancerJeu(jeuActif);
    }
  }

  /* ===================================================
     UTILITAIRES
     =================================================== */

  /* Échappe le HTML */
  function echapper(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str || ''));
    return div.innerHTML;
  }

  /* Affiche une notification temporaire */
  function afficherToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  }

  /* API publique */
  return { init };

})();

/* =====================================================
   POINT D'ENTRÉE
   ===================================================== */
document.addEventListener('DOMContentLoaded', () => App.init());
