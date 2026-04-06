/**
 * storage.js — Gestion de la persistance locale (localStorage)
 * Toutes les données sont sauvegardées sous une clé propre au pseudo.
 */

const Storage = (() => {

  /* Clé racine dans localStorage */
  const CLE_RACINE = 'brevet_';

  /* Récupère la clé complète pour un pseudo */
  function cleUtilisateur(pseudo) {
    return CLE_RACINE + pseudo.toLowerCase().trim();
  }

  /**
   * Sauvegarde les données d'un utilisateur.
   * @param {string} pseudo
   * @param {Object} donnees
   */
  function sauvegarder(pseudo, donnees) {
    try {
      localStorage.setItem(cleUtilisateur(pseudo), JSON.stringify(donnees));
    } catch (e) {
      console.warn('Impossible de sauvegarder (localStorage plein ?):', e);
    }
  }

  /**
   * Charge les données d'un utilisateur.
   * Retourne un objet vide si aucune donnée n'existe.
   * @param {string} pseudo
   * @returns {Object}
   */
  function charger(pseudo) {
    try {
      const json = localStorage.getItem(cleUtilisateur(pseudo));
      return json ? JSON.parse(json) : {};
    } catch (e) {
      console.warn('Impossible de charger les données:', e);
      return {};
    }
  }

  /**
   * Vérifie si un pseudo existe déjà dans localStorage.
   * @param {string} pseudo
   * @returns {boolean}
   */
  function pseudoExiste(pseudo) {
    return localStorage.getItem(cleUtilisateur(pseudo)) !== null;
  }

  /**
   * Retourne les données de progression d'un chapitre.
   * @param {string} pseudo
   * @param {string} chapitreId  ex: "ch1"
   * @returns {{ meilleurScore: number, totalQuestions: number, etoiles: number } | null}
   */
  function getProgressionChapitre(pseudo, chapitreId) {
    const d = charger(pseudo);
    return (d.chapitres && d.chapitres[chapitreId]) ? d.chapitres[chapitreId] : null;
  }

  /**
   * Enregistre le résultat d'un quiz de chapitre.
   * Ne met à jour le meilleur score que si le nouveau est plus élevé.
   * @param {string} pseudo
   * @param {string} chapitreId
   * @param {number} score        nombre de bonnes réponses
   * @param {number} total        nombre total de questions
   */
  function sauvegarderQuizChapitre(pseudo, chapitreId, score, total) {
    const d = charger(pseudo);
    if (!d.chapitres) d.chapitres = {};

    const precedent = d.chapitres[chapitreId];
    const meilleurScore = precedent ? Math.max(precedent.meilleurScore, score) : score;

    d.chapitres[chapitreId] = {
      meilleurScore,
      totalQuestions: total,
      etoiles: calculerEtoiles(score, total),
      dateModif: new Date().toISOString()
    };

    sauvegarder(pseudo, d);
  }

  /**
   * Retourne les données de progression d'un jeu.
   * @param {string} pseudo
   * @param {string} jeuId  ex: "qui_suis_je"
   * @returns {Object | null}
   */
  function getProgressionJeu(pseudo, jeuId) {
    const d = charger(pseudo);
    return (d.jeux && d.jeux[jeuId]) ? d.jeux[jeuId] : null;
  }

  /**
   * Enregistre le résultat d'un jeu transversal.
   * @param {string} pseudo
   * @param {string} jeuId
   * @param {number} score
   * @param {number} total
   */
  function sauvegarderJeu(pseudo, jeuId, score, total) {
    const d = charger(pseudo);
    if (!d.jeux) d.jeux = {};

    const precedent = d.jeux[jeuId];
    const meilleurScore = precedent ? Math.max(precedent.meilleurScore, score) : score;

    d.jeux[jeuId] = {
      meilleurScore,
      totalQuestions: total,
      etoiles: calculerEtoiles(score, total),
      dateModif: new Date().toISOString()
    };

    sauvegarder(pseudo, d);
  }

  /**
   * Calcule le nombre d'étoiles (0-3) en fonction du pourcentage.
   * @param {number} score
   * @param {number} total
   * @returns {number}
   */
  function calculerEtoiles(score, total) {
    if (total === 0) return 0;
    const pct = (score / total) * 100;
    if (pct >= 90) return 3;
    if (pct >= 70) return 2;
    if (pct >= 50) return 1;
    return 0;
  }

  /**
   * Renvoie la chaîne d'étoiles affichables.
   * @param {number} etoiles  0, 1, 2 ou 3
   * @returns {string}
   */
  function afficherEtoiles(etoiles) {
    return '⭐'.repeat(etoiles) + '☆'.repeat(3 - etoiles);
  }

  /**
   * Supprime toutes les données d'un utilisateur.
   * @param {string} pseudo
   */
  function reinitialiser(pseudo) {
    localStorage.removeItem(cleUtilisateur(pseudo));
  }

  /* API publique */
  return {
    sauvegarder,
    charger,
    pseudoExiste,
    getProgressionChapitre,
    sauvegarderQuizChapitre,
    getProgressionJeu,
    sauvegarderJeu,
    calculerEtoiles,
    afficherEtoiles,
    reinitialiser
  };

})();
