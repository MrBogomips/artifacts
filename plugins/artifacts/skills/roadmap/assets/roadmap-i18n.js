/* roadmap-i18n.js: the roadmap's labels, Italian and English, by key (the shared words of the page are in
   shared/page/lang-it.js). */
(function () {
  "use strict";
  window.Artifact.dict({
    it: { vRoadmap: "Roadmap", vList: "Elenco", decide: "Da decidere", info: "Info", nothing: "Nessun punto aperto.",
      initiative: "Iniziativa", milestone: "Milestone", milestones: "Milestone", initiativesN: "iniziative", milestonesN: "milestone", lane: "Corsia",
      name: "Nome", start: "Inizio", end: "Fine", date: "Data", status: "Stato", owner: "Responsabile", length: "Durata", weeks: "Settimane",
      wk: "{n} sett.", today: "Oggi", wholePlan: "Tutto il piano", savedSaid: "Salvato: Annulla riparte da qui", zoomAllShort: "Tutto", short_day: "Giorno", short_week: "Sett.", short_month: "Mese", add: "Aggiungi", remove: "Rimuovi", newItem: "Nuova iniziativa", newMilestone: "Nuova milestone", addedSaid: "{name}: aggiunta", removedSaid: "{name}: rimossa", empty: "Ancora nessuna iniziativa: usa + Iniziativa, o fai doppio clic su una corsia.", howDrag: "Trascina una barra per spostarla, i bordi per allungarla o accorciarla", howTouch: "Tocca una barra, poi trascinala", q: "T",
      zoom: "Ingrandimento", zoomAll: "Tutto il periodo", year: "Anno", quarter: "Trimestre", month: "Mese",
      snap: "Aggancio", snap_day: "Al giorno", snap_week: "Alla settimana", snap_month: "Al mese",
      st_planned: "Pianificata", st_active: "In corso", st_done: "Fatta", st_risk: "A rischio", st_late: "In ritardo",
      k_ended: "Terminate e non fatte", k_unstarted: "Non ancora iniziate",
      f_ended: "{name}: la fine è passata e non è fatta", f_unstarted: "{name}: l'inizio è passato ed è ancora pianificata",
      how: "Trascina una barra per spostarla o su un'altra corsia, un bordo per allungarla o accorciarla (con Alt al giorno, Esc annulla). Da tastiera: frecce, Maiusc per la fine, Alt per l'inizio, Canc per rimuovere. Doppio clic su una corsia per aggiungere.",
      endBeforeStart: "La fine non può precedere l'inizio.", badValue: "{field}: valore non valido." },
    en: { vRoadmap: "Roadmap", vList: "List", decide: "To decide", info: "Info", nothing: "Nothing to decide.",
      initiative: "Initiative", milestone: "Milestone", milestones: "Milestones", initiativesN: "initiatives", milestonesN: "milestones", lane: "Lane",
      name: "Name", start: "Start", end: "End", date: "Date", status: "Status", owner: "Owner", length: "Length", weeks: "Weeks",
      wk: "{n} wk", today: "Today", wholePlan: "Whole plan", savedSaid: "Saved: Undo starts again from here", zoomAllShort: "All", short_day: "Day", short_week: "Week", short_month: "Month", add: "Add", remove: "Remove", newItem: "New initiative", newMilestone: "New milestone", addedSaid: "{name} added", removedSaid: "{name} removed", empty: "No initiatives yet: use + Initiative, or double click a lane.", howDrag: "Drag a bar to move it, its edges to change its length", howTouch: "Tap a bar, then drag it", q: "Q",
      zoom: "Zoom", zoomAll: "Whole period", year: "Year", quarter: "Quarter", month: "Month",
      snap: "Snap", snap_day: "Snap to days", snap_week: "Snap to weeks", snap_month: "Snap to months",
      st_planned: "Planned", st_active: "In progress", st_done: "Done", st_risk: "At risk", st_late: "Late",
      k_ended: "Ended and not done", k_unstarted: "Not started yet",
      f_ended: "{name}: its end has passed and it is not done", f_unstarted: "{name}: its start has passed and it is still planned",
      how: "Drag a bar to move it, also onto another lane, and an edge to lengthen or shorten it (Alt moves by the day, Esc cancels). From the keyboard: arrows, Shift for the end, Alt for the start, Delete to remove. Double click a lane to add.",
      endBeforeStart: "The end cannot be before the start.", badValue: "{field}: not a valid value." }
  });
})();
