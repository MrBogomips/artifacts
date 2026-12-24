// The words of the home, in both languages. Every claim holds for the version named here; the figures are those of the README.
import type { Notation } from "./scene";
import type { Group, Lang } from "../../data/artifacts";

export const VERSION = "1.5.1";
export const INSTALL = ["/plugin marketplace add MrBogomips/claude-plugins", "/plugin install artifacts@mrbogomips"] as const;

/** Seconds and tokens for the test cases of each measured type, without the plugin and with it. */
export const MEASURES = [
  { id: "erd", without: 676.4, with: 82, time: "−87.9%", tokens: "−46.9%" },
  { id: "uml-class-diagram", without: 1490.9, with: 152.3, time: "−89.8%", tokens: "−85.5%" },
  { id: "uml-sequence-diagram", without: 1529.8, with: 210.5, time: "−86.2%", tokens: "−86.3%" },
] as const;

export type ChangeId = "refund" | "gift" | "areas";

interface Words {
  opening: { headline: readonly [string, string]; lead: string; install: string; see: string; meta: string; pick: string; describe: string; notations: Record<Notation, string>; things: readonly [string, string, string, string]; words: Record<string, string> };
  change: { title: string; lead: string; ask: string; asks: Record<ChangeId, string>; model: string; drawing: string; describe: string; note: string };
  race: { title: string; lead: string; without: string; with: string; time: string; tokens: string; again: string; note: string; more: string; minutes: (seconds: number) => string };
  wall: { title: string; lead: string; mode: string; light: string; dark: string; groups: Record<Group, string>; more: string };
  correct: { title: string; lead: string; bar: string; hint: string; move: string; back: string; months: readonly string[]; lanes: readonly string[]; idle: string; ways: readonly { name: string; text: string; link?: { text: string; page: string } }[] };
  start: { title: string; text: string; steps: readonly { title: string; note?: string }[]; prompt: string; needs: string; first: string; install: string };
}

export const HOME: Readonly<Record<Lang, Words>> = {
  en: {
    opening: {
      headline: ["Diagrams and plans", "that match, every time"],
      lead: "A database schema today, a Gantt in March. They share one visual language, so nobody has to learn how to read the next one. Ask in plain words and get a page to open, review and correct.",
      install: "Install artifacts", see: "See all nineteen", meta: `Claude Code plugin · version ${VERSION} · MIT licence`,
      pick: "Draw the same shop as", describe: "Customer, order, payment and parcel joined by one line. The same four things become an ERD, a sequence, a sprint board, a roadmap and a risk matrix, always drawn the same way.",
      notations: { erd: "ERD", sequence: "Sequence", board: "Sprint board", roadmap: "Roadmap", risks: "Risk matrix" },
      things: ["Customer", "Order", "Payment", "Parcel"], words: { sprint: "Sprint", months: "Jan Feb Mar Apr May Jun", probability: "Probability", impact: "Impact" },
    },
    change: {
      title: "Ask for a change without losing the drawing",
      lead: "A diagram generated twice can come back in two styles. Here the agent only edits a few lines of data. Shapes, colours and notation belong to the plugin, so the content changes and the look does not.",
      ask: "Ask for a change", asks: { refund: "Add refunds, linked to the payment", gift: "An order can be a gift", areas: "Separate sales from billing" },
      model: "What the agent edits, in brief", drawing: "What comes out", describe: "Three tables, customer, order and payment, joined by a line. The changes add a refund table, a column and two areas.",
      note: "The data is checked before a page is written: a link to a table that does not exist stops with a message, not with a wrong drawing.",
    },
    race: {
      title: "Less waiting, fewer tokens", lead: "Writing a page of HTML from scratch takes minutes at every request. A short data file takes seconds. The same prompts were run with the plugin and without it.",
      without: "Without the plugin", with: "With the plugin", time: "time", tokens: "tokens", again: "Run it again",
      note: "Time for the test cases of each type: medians of three runs, added up. Three types are measured so far; the other sixteen are not.", more: "How it was measured",
      minutes: (seconds) => `${Math.floor(seconds / 60)} min ${String(Math.round(seconds % 60)).padStart(2, "0")} s`,
    },
    wall: {
      title: "Nineteen artifacts, one hand", lead: "One made-up shop, told by every type the plugin draws. These are its real pages, from its real output. Switch the light: every one of them follows.",
      mode: "Light or dark", light: "Light", dark: "Dark", groups: { structure: "Data and structure", behaviour: "Behaviour", plans: "Plans and reports" }, more: "Your own colours, in one theme file",
    },
    correct: {
      title: "Correct it by hand, then hand it back", lead: "Moving a bar is quicker than describing where it should go. On a roadmap, a sprint board, a schedule or a risk board the page itself takes the correction, and the agent reads it back into the data.",
      bar: "Pay in three parts", hint: "Drag the bar, or use the arrow keys", move: "Move", back: "What the agent gets", months: ["Mar", "Apr", "May", "Jun"], lanes: ["Storefront", "Payments", "Warehouse"], idle: "Nothing changed yet",
      ways: [
        { name: "On its own", text: "A single HTML file, to open and to share. Pan, zoom, click an element to see what it touches." },
        { name: "On an AskStage board", text: "The same page takes a comment on any element, then one decision: approve, or ask for changes.", link: { text: "Review a page", page: "review/" } },
        { name: "With what needs a decision", text: "Someone over capacity, a missed deadline, a high risk with no response: the boards list them beside the plan.", link: { text: "Agile board", page: "agile-board/" } },
      ],
    },
    start: {
      title: "Ask for the first one", text: "Two commands in Claude Code, then a sentence.",
      steps: [{ title: "Install the plugin" }, { title: "Say what to draw", note: "The page is written next to its data file, in the project." }],
      prompt: "Draw an ERD of customers, orders, order lines, products and payments.",
      needs: "Needs Claude Code with plugin support and Python 3.8 or later. Nothing else to install.", first: "The first artifact", install: "Installation in full",
    },
  },
  it: {
    opening: {
      headline: ["Diagrammi e piani", "coerenti, ogni volta"],
      lead: "Oggi uno schema del database, a marzo un Gantt. Il linguaggio visivo è lo stesso e nessuno deve imparare di nuovo a leggerlo. Basta chiedere a parole per avere una pagina da aprire, rivedere e correggere.",
      install: "Installa artifacts", see: "Tutti e diciannove", meta: `Plugin per Claude Code · versione ${VERSION} · licenza MIT`,
      pick: "Lo stesso negozio come", describe: "Cliente, ordine, pagamento e pacco uniti da una linea. Le stesse quattro cose diventano un ERD, una sequenza, una sprint board, una roadmap e una matrice dei rischi, disegnate sempre allo stesso modo.",
      notations: { erd: "ERD", sequence: "Sequenza", board: "Sprint board", roadmap: "Roadmap", risks: "Matrice dei rischi" },
      things: ["Cliente", "Ordine", "Pagamento", "Pacco"], words: { sprint: "Sprint", months: "gen feb mar apr mag giu", probability: "Probabilità", impact: "Impatto" },
    },
    change: {
      title: "Chiedere una modifica senza perdere il disegno",
      lead: "Un diagramma generato due volte può uscire in due stili diversi. Qui l’agente modifica solo poche righe di dati. Forme, colori e notazione sono del plugin: cambia il contenuto, non l’aspetto.",
      ask: "Chiedi una modifica", asks: { refund: "Aggiungi i rimborsi, legati al pagamento", gift: "Un ordine può essere un regalo", areas: "Separa vendite e fatturazione" },
      model: "Che cosa modifica l’agente, in breve", drawing: "Che cosa ne esce", describe: "Tre tabelle, customer, order e payment, unite da una linea. Le modifiche aggiungono la tabella refund, una colonna e due aree.",
      note: "I dati vengono controllati prima di scrivere la pagina: un collegamento a una tabella inesistente ferma la generazione con un messaggio, invece di produrre un disegno sbagliato.",
    },
    race: {
      title: "Meno attesa, meno token", lead: "Per scrivere da zero una pagina HTML servono minuti a ogni richiesta. Per un breve file di dati bastano secondi. Le stesse richieste sono state eseguite con il plugin e senza.",
      without: "Senza il plugin", with: "Con il plugin", time: "tempo", tokens: "token", again: "Ripeti",
      note: "Tempo per i casi di prova di ogni tipo: mediane di tre esecuzioni, sommate. Finora sono stati misurati tre tipi; gli altri sedici no.", more: "Come è stato misurato",
      minutes: (seconds) => `${Math.floor(seconds / 60)} min ${String(Math.round(seconds % 60)).padStart(2, "0")} s`,
    },
    wall: {
      title: "Diciannove artifact, una sola mano", lead: "Un negozio inventato, raccontato con ogni tipo di artifact che il plugin disegna. Sono le sue pagine vere, così come escono. Basta cambiare la luce: la seguono tutte.",
      mode: "Chiaro o scuro", light: "Chiaro", dark: "Scuro", groups: { structure: "Dati e struttura", behaviour: "Comportamento", plans: "Piani e report" }, more: "Colori propri, in un solo file di tema",
    },
    correct: {
      title: "Correggere a mano, poi restituire", lead: "Spostare una barra è più rapido che spiegare dove metterla. Su una roadmap, una sprint board, uno schedule o una risk board è la pagina stessa ad accettare la correzione, e l’agente la riporta nei dati.",
      bar: "Pagamento in tre rate", hint: "Trascina la barra o usa le frecce", move: "Sposta", back: "Che cosa riceve l’agente", months: ["mar", "apr", "mag", "giu"], lanes: ["Vetrina", "Pagamenti", "Magazzino"], idle: "Ancora nessuna modifica",
      ways: [
        { name: "Da sola", text: "Un unico file HTML, da aprire e condividere. Si sposta e si ingrandisce; un clic su un elemento mostra a che cosa è collegato." },
        { name: "Su una board di AskStage", text: "La stessa pagina accetta un commento su ogni elemento, poi una sola decisione: approvare o chiedere modifiche.", link: { text: "Rivedere una pagina", page: "review/" } },
        { name: "Con quello che c’è da decidere", text: "Una persona oltre la capacità, una scadenza mancata, un rischio alto senza risposta: le board li elencano accanto al piano.", link: { text: "Agile board", page: "agile-board/" } },
      ],
    },
    start: {
      title: "Chiedere il primo", text: "Due comandi in Claude Code, poi una frase.",
      steps: [{ title: "Installare il plugin" }, { title: "Dire che cosa disegnare", note: "La pagina viene scritta accanto al suo file di dati, nel progetto." }],
      prompt: "Disegna l’ERD di clienti, ordini, righe d’ordine, prodotti e pagamenti.",
      needs: "Servono Claude Code con il supporto ai plugin e Python 3.8 o successivo. Nient’altro da installare.", first: "Il primo artifact", install: "Installazione completa",
    },
  },
};
