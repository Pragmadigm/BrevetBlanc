/**
 * quiz.js — Moteur de quiz
 * Gère l'affichage et la logique de tous les types de questions :
 *  - QCM (choix multiple)
 *  - Vrai / Faux
 *  - Qui suis-je ?
 *  - Chronologie
 *  - Définitions
 *  - Flash cards
 */

const Quiz = (() => {

  /* --- État interne du quiz en cours --- */
  let etat = {
    questions:       [],   // liste des questions mélangées
    indexCourant:    0,    // index de la question actuelle
    score:           0,    // nombre de bonnes réponses
    type:            '',   // "chapitre" | "qui_suis_je" | "chronologie" | "definitions" | "flash" | "vrai_faux_transversal"
    chapitreId:      null, // ex: "ch1" pour un quiz de chapitre
    jeuId:           null, // ex: "chronologie" pour un jeu
    onFin:           null, // callback appelé à la fin

    /* Spécifique à la chronologie */
    ordreJoueur:     [],   // indices sélectionnés par l'utilisateur
    chronoValide:    false, // correction déjà affichée ?

    /* Spécifique au flash */
    flashRetournee:  false  // carte retournée ?
  };

  /* --- Éléments DOM fréquemment utilisés --- */
  const $ = id => document.getElementById(id);

  /* ===================================================
     INITIALISATION
     =================================================== */

  /**
   * Lance un quiz de chapitre (QCM + Vrai/Faux mélangés).
   * @param {Object} donneesQuiz  objet chapitres[chapitreId]
   * @param {string} chapitreId
   * @param {Function} onFin
   */
  function lancerQuizChapitre(donneesQuiz, chapitreId, onFin) {
    const { qcm = [], vrai_faux = [] } = donneesQuiz;

    /* Sélection aléatoire : 6 QCM + 4 Vrai/Faux = 10 questions max */
    const qcmChoisis = melanger([...qcm]).slice(0, 6).map(q => ({ ...q, typeQ: 'qcm' }));
    const vfChoisis  = melanger([...vrai_faux]).slice(0, 4).map(q => ({ ...q, typeQ: 'vrai_faux' }));

    etat = {
      questions:      melanger([...qcmChoisis, ...vfChoisis]),
      indexCourant:   0,
      score:          0,
      type:           'chapitre',
      chapitreId,
      jeuId:          null,
      onFin,
      ordreJoueur:    [],
      chronoValide:   false,
      flashRetournee: false
    };

    afficherQuestion();
  }

  /**
   * Lance un jeu transversal (Qui suis-je, Chronologie, Définitions, Flash, Vrai/Faux).
   * @param {Object} donneesJeu  objet jeux[jeuId]
   * @param {string} jeuId
   * @param {Function} onFin
   */
  function lancerJeu(donneesJeu, jeuId, onFin) {
    let questions = [];

    if (jeuId === 'chronologie') {
      /* La chronologie est un jeu spécial à question unique */
      questions = [...donneesJeu.questions];
    } else if (jeuId === 'flash') {
      questions = melanger([...donneesJeu.questions]).map(q => ({ ...q, typeQ: 'flash' }));
    } else if (jeuId === 'qui_suis_je') {
      questions = melanger([...donneesJeu.questions]).map(q => ({ ...q, typeQ: 'qui_suis_je' }));
    } else if (jeuId === 'definitions') {
      questions = melanger([...donneesJeu.questions]).map(q => ({ ...q, typeQ: 'definitions' }));
    } else if (jeuId === 'vrai_faux_transversal') {
      questions = melanger([...donneesJeu.questions]).map(q => ({ ...q, typeQ: 'vrai_faux' }));
    }

    etat = {
      questions,
      indexCourant:   0,
      score:          0,
      type:           jeuId,
      chapitreId:     null,
      jeuId,
      onFin,
      ordreJoueur:    [],
      chronoValide:   false,
      flashRetournee: false
    };

    afficherQuestion();
  }

  /* ===================================================
     AFFICHAGE D'UNE QUESTION
     =================================================== */

  function afficherQuestion() {
    const q = etat.questions[etat.indexCourant];
    if (!q) { terminer(); return; }

    /* Réinitialise l'interface */
    $('quiz-feedback').style.display = 'none';
    $('btn-suivant').style.display   = 'none';
    $('btn-verifier').style.display  = 'none';
    $('quiz-zone-reponse').innerHTML = '';
    $('quiz-question-texte').innerHTML = '';
    etat.flashRetournee = false;

    /* Mise à jour de la barre de progression et du score */
    const total = etat.questions.length;
    const pct   = Math.round((etat.indexCourant / total) * 100);
    $('barre-quiz').style.width         = pct + '%';
    $('quiz-numero-question').textContent = `${etat.indexCourant + 1} / ${total}`;
    $('quiz-score-live').textContent      = etat.score + ' ✓';

    /* Choisit le rendu selon le type de question */
    const typeQ = q.typeQ || etat.type;
    switch (typeQ) {
      case 'qcm':
        afficherBadge('📝 QCM');
        afficherQCM(q);
        break;
      case 'vrai_faux':
        afficherBadge('✅ Vrai ou Faux');
        afficherVraiFaux(q);
        break;
      case 'qui_suis_je':
        afficherBadge('🕵️ Qui suis-je ?');
        afficherQuiSuisJe(q);
        break;
      case 'definitions':
        afficherBadge('📖 Définitions');
        afficherDefinition(q);
        break;
      case 'flash':
        afficherBadge('⚡ Question Flash');
        afficherFlash(q);
        break;
      case 'chronologie':
        afficherBadge('📅 Chronologie');
        afficherChronologie(q);
        break;
    }
  }

  /* ===================================================
     TYPES DE QUESTIONS
     =================================================== */

  /* ----- QCM ----- */
  function afficherQCM(q) {
    $('quiz-question-texte').textContent = q.question;
    const zone = $('quiz-zone-reponse');
    const lettres = ['A', 'B', 'C', 'D'];

    q.choix.forEach((choix, i) => {
      const btn = creerBoutonReponse(lettres[i], choix);
      btn.addEventListener('click', () => validerQCM(btn, i, q.bonne_reponse, null));
      zone.appendChild(btn);
    });
  }

  /* ----- Vrai / Faux ----- */
  function afficherVraiFaux(q) {
    $('quiz-question-texte').textContent = q.affirmation;
    const zone = $('quiz-zone-reponse');
    zone.classList.add('vrai-faux-conteneur');

    ['Vrai ✓', 'Faux ✗'].forEach((label, i) => {
      const reponse = (i === 0); // true = Vrai
      const btn = document.createElement('button');
      btn.className = 'btn-reponse btn-vf';
      btn.textContent = label;
      btn.addEventListener('click', () => validerVraiFaux(btn, reponse, q.reponse, q.explication));
      zone.appendChild(btn);
    });
  }

  /* ----- Qui suis-je ? ----- */
  function afficherQuiSuisJe(q) {
    /* Affiche les indices */
    const indicesHtml = q.indices.map(ind =>
      `<div class="indice-item">💬 ${echapper(ind)}</div>`
    ).join('');

    $('quiz-question-texte').innerHTML = `
      <div style="font-size:0.85rem;color:var(--couleur-texte-clair);margin-bottom:0.8rem;font-weight:600;">Qui suis-je ?</div>
      <div class="indices-liste">${indicesHtml}</div>
    `;

    const zone = $('quiz-zone-reponse');
    const lettres = ['A', 'B', 'C', 'D'];

    q.choix.forEach((choix, i) => {
      const btn = creerBoutonReponse(lettres[i], choix);
      btn.addEventListener('click', () => validerQCM(btn, i, q.bonne_reponse, null));
      zone.appendChild(btn);
    });
  }

  /* ----- Définitions ----- */
  function afficherDefinition(q) {
    $('quiz-question-texte').innerHTML = `
      <div style="font-size:0.85rem;color:var(--couleur-texte-clair);margin-bottom:0.5rem;">Quelle est la bonne définition de&nbsp;:</div>
      <div style="font-size:1.2rem;font-weight:800;color:var(--couleur-primaire);">${echapper(q.mot)}</div>
    `;

    const zone = $('quiz-zone-reponse');
    const lettres = ['A', 'B', 'C', 'D'];

    q.choix.forEach((choix, i) => {
      const btn = creerBoutonReponse(lettres[i], choix);
      btn.addEventListener('click', () => validerQCM(btn, i, q.bonne_reponse, null));
      zone.appendChild(btn);
    });
  }

  /* ----- Flash card ----- */
  function afficherFlash(q) {
    $('quiz-question-texte').textContent = '';
    const zone = $('quiz-zone-reponse');

    /* Carte cliquable pour retourner */
    const carte = document.createElement('div');
    carte.className = 'flash-carte';
    carte.innerHTML = `
      <div class="flash-question">${echapper(q.question)}</div>
      <div class="flash-indice">👆 Clique pour voir la réponse</div>
      <div class="flash-reponse">${echapper(q.reponse)}</div>
    `;
    carte.addEventListener('click', () => {
      if (!etat.flashRetournee) {
        carte.classList.add('retournee');
        etat.flashRetournee = true;
        actionsDiv.style.display = 'flex';
      }
    });
    zone.appendChild(carte);

    /* Boutons "Je savais / Je ne savais pas" */
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'flash-actions';
    actionsDiv.style.display = 'none';

    const btnOui = document.createElement('button');
    btnOui.className = 'btn-flash-oui';
    btnOui.textContent = '✓ Je savais !';
    btnOui.addEventListener('click', () => {
      etat.score++;
      $('quiz-score-live').textContent = etat.score + ' ✓';
      questionSuivante();
    });

    const btnNon = document.createElement('button');
    btnNon.className = 'btn-flash-non';
    btnNon.textContent = '✗ À revoir';
    btnNon.addEventListener('click', () => questionSuivante());

    actionsDiv.appendChild(btnOui);
    actionsDiv.appendChild(btnNon);
    zone.appendChild(actionsDiv);
  }

  /* ----- Chronologie ----- */
  function afficherChronologie(q) {
    $('quiz-question-texte').innerHTML = `
      <div style="font-weight:600;">${echapper(q.consigne)}</div>
    `;

    /* Mélange les événements */
    const evenementsMelanges = melanger([...q.evenements]);
    etat.ordreJoueur = new Array(evenementsMelanges.length).fill(null);
    /* Mémorise l'ordre mélangé pour pouvoir relier aux DOM items */
    etat._chronoItems = evenementsMelanges;

    const zone = $('quiz-zone-reponse');
    zone.classList.add('chrono-evenements');

    evenementsMelanges.forEach((evt, i) => {
      const item = document.createElement('div');
      item.className = 'chrono-item';
      item.dataset.index = i;
      item.dataset.ordreCorrect = evt.ordre;

      const num = document.createElement('div');
      num.className = 'chrono-num';
      num.textContent = '?';

      const texte = document.createElement('span');
      texte.textContent = evt.texte;

      item.appendChild(num);
      item.appendChild(texte);
      item.addEventListener('click', () => clicChronologie(item, i));
      zone.appendChild(item);
    });

    /* Affiche le bouton "Vérifier" (visible quand tous cliqués) */
    $('btn-verifier').style.display = 'none';
    $('btn-verifier').onclick = () => verifierChronologie();
  }

  /* Gestion du clic sur un item de chronologie */
  function clicChronologie(item, index) {
    if (etat.chronoValide) return;

    const numEl = item.querySelector('.chrono-num');
    const compteCourant = etat.ordreJoueur.filter(v => v !== null).length;

    if (item.classList.contains('selectionne')) {
      /* Désélectionner : retire le numéro et libère la position */
      const numOccupe = parseInt(numEl.textContent);
      etat.ordreJoueur[index] = null;
      numEl.textContent = '?';
      item.classList.remove('selectionne');

      /* Réorganise les numéros pour ne pas avoir de trous */
      reordonnerNumeros();
    } else {
      /* Sélectionner : attribue le prochain numéro */
      const prochain = etat.ordreJoueur.filter(v => v !== null).length + 1;
      etat.ordreJoueur[index] = prochain;
      numEl.textContent = prochain;
      item.classList.add('selectionne');
    }

    /* Affiche "Vérifier" quand tous les items sont numérotés */
    const tousSelectionnes = etat.ordreJoueur.every(v => v !== null);
    $('btn-verifier').style.display = tousSelectionnes ? 'block' : 'none';
  }

  /* Réorganise les numéros après désélection */
  function reordonnerNumeros() {
    const items = document.querySelectorAll('.chrono-item');
    /* Collecte les items sélectionnés dans leur ordre actuel */
    const selectionnes = [];
    items.forEach((item, i) => {
      if (item.classList.contains('selectionne')) {
        selectionnes.push(i);
      }
    });

    /* Réattribue les numéros 1, 2, 3... */
    selectionnes.forEach((domIndex, pos) => {
      etat.ordreJoueur[domIndex] = pos + 1;
      items[domIndex].querySelector('.chrono-num').textContent = pos + 1;
    });
  }

  /* Vérifie l'ordre de la chronologie */
  function verifierChronologie() {
    if (etat.chronoValide) return;
    etat.chronoValide = true;
    $('btn-verifier').style.display = 'none';

    const items = document.querySelectorAll('.chrono-item');
    let bonnes = 0;

    items.forEach((item, i) => {
      const ordreCorrect = parseInt(item.dataset.ordreCorrect);
      const ordreJoueur  = etat.ordreJoueur[i];
      const numEl        = item.querySelector('.chrono-num');

      if (ordreJoueur === ordreCorrect) {
        item.classList.add('correct');
        bonnes++;
      } else {
        item.classList.add('incorrect');
        numEl.textContent = ordreCorrect; /* Affiche la bonne position */
      }
    });

    etat.score = bonnes;
    const total = etat.questions[0].evenements.length;

    /* Feedback global */
    const feedback = $('quiz-feedback');
    const bon = bonnes === total;
    feedback.className = 'quiz-feedback ' + (bon ? 'correct-bg' : 'incorrect-bg');
    $('quiz-feedback-icone').textContent = bon ? '🎉' : '💡';
    $('quiz-feedback-texte').textContent =
      `${bonnes} / ${total} bons placements. ${bon ? 'Parfait !' : 'Les corrections sont affichées en rouge.'}`;
    feedback.style.display = 'flex';

    $('btn-suivant').style.display = 'block';
  }

  /* ===================================================
     VALIDATION DES RÉPONSES
     =================================================== */

  /* Valide un QCM ou "Qui suis-je" ou Définition */
  function validerQCM(btnClique, indexChoisi, indexCorrect, explication) {
    /* Désactive tous les boutons */
    const tousLesBoutons = $('quiz-zone-reponse').querySelectorAll('.btn-reponse');
    tousLesBoutons.forEach(btn => { btn.disabled = true; });

    const correct = (indexChoisi === indexCorrect);

    /* Marque le bouton cliqué */
    btnClique.classList.add(correct ? 'correct' : 'incorrect');
    /* Montre toujours la bonne réponse */
    if (!correct) {
      tousLesBoutons[indexCorrect].classList.add('correct');
    }

    /* Feedback */
    if (correct) {
      etat.score++;
      $('quiz-score-live').textContent = etat.score + ' ✓';
    }
    afficherFeedback(correct, explication);
    $('btn-suivant').style.display = 'block';
  }

  /* Valide un Vrai/Faux */
  function validerVraiFaux(btnClique, reponseJoueur, reponseCorrecte, explication) {
    const tousLesBoutons = $('quiz-zone-reponse').querySelectorAll('.btn-reponse');
    tousLesBoutons.forEach(btn => { btn.disabled = true; });

    const correct = (reponseJoueur === reponseCorrecte);

    btnClique.classList.add(correct ? 'correct' : 'incorrect');

    /* Marque le bon bouton si mauvaise réponse */
    if (!correct) {
      const indexCorrect = reponseCorrecte ? 0 : 1;
      tousLesBoutons[indexCorrect].classList.add('correct');
    }

    if (correct) {
      etat.score++;
      $('quiz-score-live').textContent = etat.score + ' ✓';
    }
    afficherFeedback(correct, explication);
    $('btn-suivant').style.display = 'block';
  }

  /* Affiche le feedback (bonne/mauvaise réponse + explication) */
  function afficherFeedback(correct, explication) {
    const feedback = $('quiz-feedback');
    feedback.className = 'quiz-feedback ' + (correct ? 'correct-bg' : 'incorrect-bg');
    $('quiz-feedback-icone').textContent = correct ? '✅' : '❌';

    let texte = correct ? 'Bonne réponse !' : 'Mauvaise réponse.';
    if (explication) texte += ' ' + explication;
    $('quiz-feedback-texte').textContent = texte;
    feedback.style.display = 'flex';
  }

  /* ===================================================
     NAVIGATION ENTRE QUESTIONS
     =================================================== */

  function questionSuivante() {
    etat.indexCourant++;

    /* Réinitialise les classes de la zone vrai/faux */
    const zone = $('quiz-zone-reponse');
    zone.classList.remove('vrai-faux-conteneur', 'chrono-evenements');

    if (etat.indexCourant >= etat.questions.length) {
      terminer();
    } else {
      afficherQuestion();
    }
  }

  /* ===================================================
     FIN DU QUIZ
     =================================================== */

  function terminer() {
    const total = etat.questions.length;
    const score = etat.score;

    /* Appelle le callback de l'app avec les résultats */
    if (typeof etat.onFin === 'function') {
      etat.onFin({
        score,
        total,
        type:       etat.type,
        chapitreId: etat.chapitreId,
        jeuId:      etat.jeuId
      });
    }
  }

  /* ===================================================
     UTILITAIRES
     =================================================== */

  /* Crée un bouton de réponse (QCM) */
  function creerBoutonReponse(lettre, texte) {
    const btn = document.createElement('button');
    btn.className = 'btn-reponse';
    btn.innerHTML = `<span class="lettre">${lettre}</span><span>${echapper(texte)}</span>`;
    return btn;
  }

  /* Affiche le badge de type de question */
  function afficherBadge(texte) {
    $('quiz-type-badge').textContent = texte;
  }

  /* Mélange un tableau (Fisher-Yates) */
  function melanger(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /* Échappe le HTML pour éviter les injections */
  function echapper(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str || ''));
    return div.innerHTML;
  }

  /* API publique */
  return {
    lancerQuizChapitre,
    lancerJeu,
    questionSuivante,
    getEtat: () => ({ ...etat })
  };

})();
