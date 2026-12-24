/* The words of the shared page in Italian (a type lists shared/page/lang-it.js in its "shared" list and
   "it" in its "languages"). The key is the English text of the shell, board.js, chrome.js, views.js, edit.js
   and save.js; {name} is replaced from the call's values. A word missing here shows in English. */
(function () {
  'use strict';
  window.Artifact.dict({ it: {
    /* the bar and the panel */
    'Panel': 'Pannello', 'View options': 'Opzioni di vista', 'Views': 'Viste', 'Legend': 'Legenda', 'Table': 'Tabella', 'Help': 'Aiuto',
    'Comments': 'Commenti', 'Details': 'Dettagli', 'Close the panel': 'Chiudi il pannello', 'Close the panel (Esc)': 'Chiudi il pannello (Esc)',
    'Zoom': 'Zoom', 'Zoom out': 'Riduci', 'Actual size': 'Dimensione reale', 'Zoom in': 'Ingrandisci', 'Fit': 'Adatta',
    'Fit the whole drawing to the frame': 'Adatta tutto il disegno alla finestra',
    'Dark mode': 'Scuro', 'Switch between light and dark mode': 'Passa dal tema chiaro a quello scuro',
    'Pin an element to comment on it. Your comments go with the decision.': 'Fissa un elemento per commentarlo. I commenti vanno con la decisione.',
    'Comment on this element': 'Commento su questo elemento', 'What should change here?': 'Che cosa deve cambiare?',
    'No comments yet. Pin an element to write one.': 'Nessun commento. Fissa un elemento per scriverne uno.',
    'Keys: ': 'Tasti: ', 'zoom in': 'ingrandisci', 'zoom out': 'riduci', 'fit': 'adatta', '1:1': '1:1', 'dark mode': 'tema scuro',
    'close the panel, release the highlight': 'chiudi il pannello, togli l\u2019evidenziazione',
    'This diagram could not be drawn: ': 'Non \u00e8 stato possibile disegnare la pagina: ',
    /* the decision and the comments */
    'Approve': 'Approva', 'Ask for changes': 'Chiedi modifiche', 'Approved': 'Approvato', 'Changes requested': 'Modifiche richieste',
    '1 comment': '1 commento', '{n} comments': '{n} commenti', '1 edit': '1 modifica', '{n} edits': '{n} modifiche',
    'Comments ({n})': 'Commenti ({n})', 'Show': 'Mostra', 'Remove': 'Rimuovi', 'Not drawn in this view.': 'Non mostrato in questa vista.',
    'At most {n} comments: remove one to add another.': 'Al massimo {n} commenti: rimuovine uno per aggiungerne un altro.',
    'This session is closed. Nothing can be changed.': 'La sessione \u00e8 chiusa. Non si pu\u00f2 pi\u00f9 cambiare nulla.',
    'Sent. The answer is final.': 'Inviato: la risposta \u00e8 definitiva.', 'Declined.': 'Rifiutato.',
    'Too many changes for one answer ({n} characters of {max}): undo some.': 'Troppe modifiche per una sola risposta ({n} caratteri su {max}): annullane alcune.',
    '{counts} not confirmed yet: press your decision (just after a decision, wait a few seconds first).': '{counts}: non ancora confermati. Premi la tua decisione (subito dopo una decisione, attendi qualche secondo).',
    'Not confirmed yet: press your decision (just after a decision, wait a few seconds first).': 'Non ancora confermato: premi la tua decisione (subito dopo una decisione, attendi qualche secondo).',
    'Confirmed: {decision}, {counts}. Press a decision again to change it.': 'Confermato: {decision}, {counts}. Premi di nuovo una decisione per cambiarla.',
    '{keys} asks for changes with your comments and goes back to the board.': '{keys} chiede modifiche con i tuoi commenti e torna alla board.',
    'Pin an element to comment on it, then decide.': 'Fissa un elemento per commentarlo, poi decidi.',
    'Change what is wrong, then approve or ask for changes.': 'Modifica ci\u00f2 che non va, poi approva o chiedi modifiche.',
    /* editing and saving */
    'Changes': 'Modifiche', 'Added': 'Aggiunto', 'Removed': 'Rimosso', 'Undo': 'Annulla', 'Copy the changes': 'Copia le modifiche', 'Copied: paste them in the chat.': 'Copiate: incollale nella chat.',
    'No changes yet: what you change is listed here, each with its Undo.': 'Nessuna modifica: ci\u00f2 che cambi compare qui, ognuna con il suo Annulla.',
    '1 edit not saved': '1 modifica non salvata', '{n} edits not saved': '{n} modifiche non salvate',
    '1 edit: not saved here, this is a simulation': '1 modifica: qui non si salva, \u00e8 una simulazione',
    '{n} edits: not saved here, this is a simulation': '{n} modifiche: qui non si salva, \u00e8 una simulazione',
    'Save': 'Salva', 'Saving\u2026': 'Salvataggio\u2026', 'Saved': 'Salvato',
    'Someone else saved first: reload the page to see their version.': 'Qualcun altro ha salvato prima: ricarica la pagina per vedere la sua versione.',
    'Save failed: {msg}': 'Salvataggio non riuscito: {msg}'
  } });
})();
