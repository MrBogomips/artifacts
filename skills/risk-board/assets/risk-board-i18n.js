/* risk-board-i18n.js: the risk board's labels, Italian and English, by key (the shared words of the page
   are in shared/page/lang-it.js). */
(function () {
  "use strict";
  window.Artifact.dict({
    it: {
      vMatrix: "Matrice", vRegister: "Registro", vReviews: "Revisioni", decide: "Da decidere", info: "Info", nothing: "Nessun punto aperto.",
      hint: "Clicca un rischio per vederne la scheda, cambiare la valutazione e la risposta, e commentarlo.",
      threats: "Minacce", opps: "Opportunità", ty_threat: "Minaccia", ty_opportunity: "Opportunità",
      probability: "Probabilità", impact: "Impatto", score: "Punteggio", level: "Livello",
      lv_low: "Basso", lv_medium: "Medio", lv_high: "Alto",
      st_open: "Aperto", st_occurred: "Verificato", st_closed: "Chiuso",
      sg_avoid: "Evitare", sg_mitigate: "Mitigare", sg_transfer: "Trasferire", sg_accept: "Accettare", sg_escalate: "Portare a livello superiore",
      sg_exploit: "Sfruttare", sg_enhance: "Rafforzare", sg_share: "Condividere",
      id: "ID", risk: "Rischio", category: "Categoria", assessment: "Valutazione", target: "Obiettivo", strategy: "Strategia",
      response: "Risposta", owner: "Responsabile", status: "Stato", review: "Revisione", raised: "Rilevato",
      targetProbability: "Probabilità obiettivo", targetImpact: "Impatto obiettivo",
      nOpen: "Aperti: {n}", nHigh: "Minacce alte: {n}", nOccurred: "Verificati: {n}", nClosed: "Chiusi: {n}", nOverdue: "Revisioni scadute: {n}",
      allCats: "Tutte le categorie", allOwners: "Tutti i responsabili", noOwner: "Senza responsabile", allStatus: "Tutti gli stati",
      search: "Cerca", none: "Nessun rischio con questi filtri.", byScore: "Per punteggio", levelsNote: "Livelli per punteggio",
      occurredKey: "Bordo tratteggiato: verificato", targets: "Obiettivi", targetKey: "obiettivo, collegato dal suo rischio", closedOff: "I rischi chiusi non stanno sulla matrice.",
      overdue: "Scadute", soon: "Entro 30 giorni", later: "Più avanti", undated: "Senza data", dated: "Per data", today: "Situazione al {d}",
      lateMark: "scaduta", badText: "Testo non accettato: niente marcatori e al massimo {n} caratteri.",
      f_noresponse: "Minacce alte senza risposta", f_noowner: "Minacce alte senza responsabile", f_overdue: "Revisioni scadute",
      f_nostrategy: "Rischi aperti senza strategia", f_target: "Obiettivi che non migliorano la valutazione",
      f_accept: "Minacce alte accettate", f_occurred: "Verificati senza risposta" },
    en: {
      vMatrix: "Matrix", vRegister: "Register", vReviews: "Reviews", decide: "To decide", info: "Info", nothing: "Nothing open.",
      hint: "Click a risk to see its card, change the assessment and the response, and comment on it.",
      threats: "Threats", opps: "Opportunities", ty_threat: "Threat", ty_opportunity: "Opportunity",
      probability: "Probability", impact: "Impact", score: "Score", level: "Level",
      lv_low: "Low", lv_medium: "Medium", lv_high: "High",
      st_open: "Open", st_occurred: "Occurred", st_closed: "Closed",
      sg_avoid: "Avoid", sg_mitigate: "Mitigate", sg_transfer: "Transfer", sg_accept: "Accept", sg_escalate: "Escalate",
      sg_exploit: "Exploit", sg_enhance: "Enhance", sg_share: "Share",
      id: "ID", risk: "Risk", category: "Category", assessment: "Assessment", target: "Target", strategy: "Strategy",
      response: "Response", owner: "Owner", status: "Status", review: "Review", raised: "Raised",
      targetProbability: "Target probability", targetImpact: "Target impact",
      nOpen: "Open: {n}", nHigh: "High threats: {n}", nOccurred: "Occurred: {n}", nClosed: "Closed: {n}", nOverdue: "Overdue reviews: {n}",
      allCats: "All categories", allOwners: "All owners", noOwner: "No owner", allStatus: "All statuses",
      search: "Search", none: "No risk matches these filters.", byScore: "By score", levelsNote: "Levels by score",
      occurredKey: "Dashed outline: occurred", targets: "Targets", targetKey: "target, joined from its risk", closedOff: "Closed risks are not on the matrix.",
      overdue: "Overdue", soon: "Next 30 days", later: "Later", undated: "No date", dated: "By date", today: "As of {d}",
      lateMark: "overdue", badText: "Text not accepted: no markup and at most {n} characters.",
      f_noresponse: "High threats with no response", f_noowner: "High threats with no owner", f_overdue: "Overdue reviews",
      f_nostrategy: "Open risks with no strategy", f_target: "Targets that do not improve the assessment",
      f_accept: "High threats accepted", f_occurred: "Occurred with no response" },
  });
})();
