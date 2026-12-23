/* agile-board-i18n.js: the agile board's labels, Italian and English, by key (the shared words of the page
   are in shared/page/lang-it.js). */
(function () {
  "use strict";
  window.Artifact.dict({
    it: { info: "Info", source: "Fonte", search: "Cerca", hint: "Trascina una storia su un altro sprint o cambia un valore nel pannello: il piano si ricalcola. Clicca un elemento per vederne la scheda e commentarlo.", vSprint: "Sprint", vRoadmap: "Roadmap", vProgress: "Avanzamento", decide: "Da decidere", assume: "Ipotesi", whole: "{n} elementi · {est} {u} · {pct}% completato", outN: "{n} fuori dagli sprint", riskN: "{n} a rischio o bloccati", nothing: "Nessun punto aperto.", vPeople: "Allocazioni",
      
      people: "persone", allReleases: "Tutte le release", allPeople: "Tutte le persone", unassigned: "Non assegnato",
      today: "Oggi", backlog: "Fuori dagli sprint", backlogSub: "Da pianificare", emptyCol: "Nessun elemento.",
      emptyBacklog: "Tutto è pianificato.", days: "gg lav.", title: "Titolo", type: "Tipo", status: "Stato", sprint: "Sprint", assignee: "Assegnatario",
      release: "Release", estimate: "Stima", epic: "Epica", area: "Area", reqs: "Requisiti", deps: "Dipende da", dependents: "Richiesto da",
      notPlanned: "non pianificata", unplannedShort: "fuori sprint",
      burnup: "Burn-up", scope: "Perimetro totale", capCum: "Capacità cumulata", planCum: "Pianificato cumulato", doneCum: "Completato",
      fits: "Ci sta", notFits: "Non ci sta", whyCap: "{est} {u} pianificati per {cap} {u} di capacità negli sprint entro la data",
      whyLate: "In sprint che finiscono dopo la data: {n}", whyUnplanned: "Fuori dagli sprint: {n}", whyBeyond: "Non finiti entro l'ultimo sprint: {n}",
      whyMissing: "Senza stima: {n}, il conto è parziale", itemsDone: "elementi completati", 
      person: "Persona", allocNote: "Il carico conta le stime degli elementi negli sprint. Elementi fuori dagli sprint: {n}.",
      progress: "Avanzamento", none: "nessuno", 
      fOver: "{who} è sovrallocato in {sprint}: {load} pianificati per {cap} disponibili",
      fDepLate: "{a} dipende da {b}, pianificato in uno sprint successivo", fDepNone: "{a} dipende da {b}, che non è pianificato",
      fSlip: "In {sprint}, che finisce dopo la data della release {rel}: {ids}", fEst: "Senza stima ({n}): {ids}",
      fBeyond: "Release {rel}, non finiti entro l'ultimo sprint: {ids}",
      k_over: "Sovrallocazioni", k_dep: "Dipendenze", k_slip: "Fuori dalla data di release", k_est: "Stime mancanti",
      ty_story: "Storia", ty_task: "Attività", ty_bug: "Bug", ty_spike: "Spike",
      st_todo: "Da fare", st_active: "In corso", st_done: "Fatto", st_risk: "A rischio", st_blocked: "Bloccato", u_gg: "gg", u_pt: "pt",
      estTitle: "Ipotesi di stima", perSize: "per {what}", perItem: "per elemento", sizeDefault: "unità di dimensione",
      modelValue: "nel piano: {v}", freeze: "Fissa la pianificazione",
      freezeHint: "Fissa ogni elemento pianificato nello sprint dove ora inizia; la pianificazione resta automatica",
      autoNote: "Pianificazione automatica: ogni elemento va in coda alla persona assegnata, dopo il suo elemento precedente e le sue dipendenze, sulla capacità degli sprint; fatti, in corso e fissati restano dove sono.",
      manualNote: "Pianificazione manuale: gli sprint sono quelli scritti nel piano; le ipotesi cambiano le stime e quindi carichi e verdetti.",
      
      
      estUsed: "Stima usata", estExplicit: "scritta nel piano", estRule: "regola «{rule}»", estRuleSize: "regola «{rule}»: {size} × {v}",
      estNone: "manca: nessuna stima né regola applicabile", size: "Dimensione", kind: "Regola di stima", planning: "Pianificazione",
      plAuto: "automatica", plPinned: "fissata", beyond: "oltre l'ultimo sprint", backlogAuto: "Oltre l'ultimo sprint o senza assegnatario",
      teamLoad: "Carico del team" },
    en: { info: "Info", source: "Source", search: "Search", hint: "Drag a story to another sprint or change a value in the panel: the plan is computed again. Click an element to see its card and comment on it.", vSprint: "Sprints", vRoadmap: "Roadmap", vProgress: "Progress", decide: "To decide", assume: "Assumptions", whole: "{n} items · {est} {u} · {pct}% completed", outN: "{n} outside sprints", riskN: "{n} at risk or blocked", nothing: "Nothing open.", vPeople: "Allocation",
      
      people: "people", allReleases: "All releases", allPeople: "All people", unassigned: "Unassigned",
      today: "Today", backlog: "Outside sprints", backlogSub: "To be planned", emptyCol: "No items.",
      emptyBacklog: "Everything is planned.", days: "work days", title: "Title", type: "Type", status: "Status", sprint: "Sprint", assignee: "Assignee",
      release: "Release", estimate: "Estimate", epic: "Epic", area: "Area", reqs: "Requirements", deps: "Depends on", dependents: "Needed by",
      notPlanned: "not planned", unplannedShort: "outside sprints",
      burnup: "Burn-up", scope: "Total scope", capCum: "Cumulative capacity", planCum: "Cumulative plan", doneCum: "Completed",
      fits: "Fits", notFits: "Does not fit", whyCap: "{est} {u} planned for {cap} {u} of capacity in the sprints up to the date",
      whyLate: "In sprints that end after the date: {n}", whyUnplanned: "Outside sprints: {n}", whyBeyond: "Not finished by the last sprint: {n}",
      whyMissing: "Without an estimate: {n}, the count is partial", itemsDone: "items completed", 
      person: "Person", allocNote: "Load counts the estimates of the items in sprints. Items outside sprints: {n}.",
      progress: "Progress", none: "none", 
      fOver: "{who} is over capacity in {sprint}: {load} planned for {cap} available",
      fDepLate: "{a} depends on {b}, planned in a later sprint", fDepNone: "{a} depends on {b}, which is not planned",
      fSlip: "In {sprint}, which ends after the date of release {rel}: {ids}", fEst: "Without an estimate ({n}): {ids}",
      fBeyond: "Release {rel}, not finished by the last sprint: {ids}",
      k_over: "Over capacity", k_dep: "Dependencies", k_slip: "Past the release date", k_est: "Missing estimates",
      ty_story: "Story", ty_task: "Task", ty_bug: "Bug", ty_spike: "Spike",
      st_todo: "To do", st_active: "In progress", st_done: "Done", st_risk: "At risk", st_blocked: "Blocked", u_gg: "d", u_pt: "pt",
      estTitle: "Estimation assumptions", perSize: "per {what}", perItem: "per item", sizeDefault: "size unit",
      modelValue: "in the plan: {v}", freeze: "Freeze the plan",
      freezeHint: "Pins every planned item to the sprint where it now starts; planning stays automatic",
      autoNote: "Automatic planning: each item queues on its assignee's sprint capacity, after the previous item and its dependencies; done, in-progress and pinned items stay where they are.",
      manualNote: "Manual planning: sprints are the ones written in the plan; the assumptions change estimates, hence loads and verdicts.",
      
      
      estUsed: "Estimate used", estExplicit: "written in the plan", estRule: "rule “{rule}”", estRuleSize: "rule “{rule}”: {size} × {v}",
      estNone: "missing: no estimate and no rule applies", size: "Size", kind: "Estimation rule", planning: "Planning",
      plAuto: "automatic", plPinned: "pinned", beyond: "beyond the last sprint", backlogAuto: "Beyond the last sprint or unassigned",
      teamLoad: "Team load" },
  });

})();
