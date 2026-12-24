// The nineteen artifacts of the plugin: the name and the purpose of each, the picture of its example and the page about it.
export type Lang = "en" | "it";
export type Group = "structure" | "behaviour" | "plans";
type Both = Readonly<Record<Lang, string>>;

export interface Artifact {
  /** The type as the plugin names it. */
  readonly id: string;
  /** The picture's name in assets/shots; a board has one for each language. */
  readonly shot: string;
  readonly perLanguage?: boolean;
  readonly group: Group;
  readonly name: Both;
  readonly shows: Both;
  readonly alt: Both;
  /** Its place in the documentation. */
  readonly page: string;
}

const uml = (id: string, shot: string, group: "structure" | "behaviour", name: Both, shows: Both, alt: Both): Artifact => ({
  id: `uml-${id}-diagram`, shot, group, name, shows, alt, page: `${group === "structure" ? "uml-structure" : "uml-behaviour"}/#${id}`,
});
const board = (id: string, shot: string, name: Both, shows: Both, alt: Both): Artifact => ({ id, shot, perLanguage: true, group: "plans", name, shows, alt, page: `${id}/` });

export const ARTIFACTS: readonly Artifact[] = [
  { id: "erd", shot: "shop-erd", group: "structure", page: "erd/", name: { en: "ERD", it: "ERD" }, shows: { en: "Tables, keys and cardinalities", it: "Tabelle, chiavi e cardinalità" },
    alt: { en: "An entity relationship diagram of a shop: customers, orders, order lines and payments in the Sales area, products in the Catalog area", it: "Diagramma entità-relazione di un negozio: clienti, ordini, righe e pagamenti nell’area Sales, prodotti nell’area Catalog" } },
  uml("class", "shop-uml", "structure", { en: "Class diagram", it: "Diagramma delle classi" }, { en: "Classes, members and relationships", it: "Classi, membri e relazioni" },
    { en: "A class diagram: Order with its lines and its status in the package ordering, a payment method realized by Card and GiftCard in billing", it: "Diagramma delle classi: Order con righe e stato nel package ordering, il metodo di pagamento realizzato da Card e GiftCard in billing" }),
  uml("object", "shop-object-uml", "structure", { en: "Object diagram", it: "Diagramma degli oggetti" }, { en: "One situation, with its real values", it: "Una situazione, con i suoi valori" },
    { en: "An object diagram: order 1042 of Alice with two lines, paid with a gift card and a card", it: "Diagramma degli oggetti: l’ordine 1042 di Alice con due righe, pagato con una carta regalo e una carta" }),
  uml("package", "shop-package-uml", "structure", { en: "Package diagram", it: "Diagramma dei package" }, { en: "Which module depends on which", it: "Quale modulo dipende da quale" },
    { en: "A package diagram: web imports application, application imports domain, which holds billing and ordering", it: "Diagramma dei package: web importa application, che importa domain, dove si trovano billing e ordering" }),
  uml("component", "shop-component-uml", "structure", { en: "Component diagram", it: "Diagramma dei componenti" }, { en: "What each service offers and needs", it: "Che cosa offre e richiede ogni servizio" },
    { en: "A component diagram: the web shop uses the order service, which needs a payment gateway and the warehouse", it: "Diagramma dei componenti: il web shop usa il servizio ordini, che richiede un gateway di pagamento e il magazzino" }),
  uml("composite-structure", "order-composite-uml", "structure", { en: "Composite structure", it: "Struttura composita" }, { en: "The inside of one class or service", it: "L’interno di una classe o di un servizio" },
    { en: "A composite structure diagram: handler, cashier and repository wired inside the order service, with its two ports", it: "Struttura composita: handler, cashier e repository collegati dentro il servizio ordini, con le sue due porte" }),
  uml("deployment", "shop-deployment-uml", "structure", { en: "Deployment diagram", it: "Diagramma di deployment" }, { en: "What runs where, over which protocol", it: "Che cosa gira dove, e con quale protocollo" },
    { en: "A deployment diagram: a browser reaches a web server in a cloud region, which calls a container cluster and a database server", it: "Diagramma di deployment: un browser raggiunge un web server in una regione cloud, che chiama un cluster di container e un database" }),
  uml("use-case", "shop-usecase-uml", "behaviour", { en: "Use case diagram", it: "Diagramma dei casi d’uso" }, { en: "Who does what with the system", it: "Chi fa che cosa con il sistema" },
    { en: "A use case diagram: a customer places an order and tracks a parcel, a clerk ships, a payment provider takes part in Pay", it: "Diagramma dei casi d’uso: il cliente ordina e segue il pacco, l’addetto spedisce, il fornitore dei pagamenti partecipa a Pay" }),
  uml("sequence", "checkout-sequence-uml", "behaviour", { en: "Sequence diagram", it: "Diagramma di sequenza" }, { en: "Who calls whom, in which order", it: "Chi chiama chi, e in quale ordine" },
    { en: "A sequence diagram of a checkout: the shop places the order, charges the payment, then marks it paid or holds it", it: "Diagramma di sequenza di un acquisto: il negozio registra l’ordine, addebita il pagamento, poi segna l’ordine come pagato o lo sospende" }),
  uml("communication", "checkout-communication-uml", "behaviour", { en: "Communication diagram", it: "Diagramma di comunicazione" }, { en: "The same calls, along the links", it: "Le stesse chiamate, lungo i collegamenti" },
    { en: "A communication diagram: numbered messages between customer, shop, orders, payments and mail", it: "Diagramma di comunicazione: messaggi numerati tra cliente, negozio, ordini, pagamenti ed e-mail" }),
  uml("interaction-overview", "checkout-overview-uml", "behaviour", { en: "Interaction overview", it: "Panoramica delle interazioni" }, { en: "How whole scenarios follow one another", it: "Come si susseguono interi scenari" },
    { en: "An interaction overview: review the basket, pay, then ship when approved or choose another method when declined", it: "Panoramica delle interazioni: rivedere il carrello, pagare, poi spedire se approvato o scegliere un altro metodo se rifiutato" }),
  uml("timing", "checkout-timing-uml", "behaviour", { en: "Timing diagram", it: "Diagramma temporale" }, { en: "States against the clock", it: "Gli stati, con l’orologio accanto" },
    { en: "A timing diagram: the states of page, order and payments over 1,200 milliseconds, with a limit of 700 on the charge", it: "Diagramma temporale: gli stati di pagina, ordine e pagamenti in 1.200 millisecondi, con un limite di 700 per l’addebito" }),
  uml("activity", "fulfilment-activity-uml", "behaviour", { en: "Activity diagram", it: "Diagramma di attività" }, { en: "The steps of a process, by who does them", it: "I passi di un processo, e chi li svolge" },
    { en: "An activity diagram with two lanes: the shop checks the payment, the warehouse picks, packs and ships", it: "Diagramma di attività con due corsie: il negozio verifica il pagamento, il magazzino preleva, imballa e spedisce" }),
  uml("state-machine", "order-state-uml", "behaviour", { en: "State machine", it: "Macchina a stati" }, { en: "Every state, and what moves it on", it: "Ogni stato, e che cosa lo fa cambiare" },
    { en: "A state machine: an order goes from placed to paid, shipped and delivered, or to cancelled", it: "Macchina a stati: un ordine passa da placed a paid, shipped e delivered, oppure a cancelled" }),
  board("agile-board", "shop-board", { en: "Agile board", it: "Agile board" }, { en: "Sprints with load against capacity", it: "Sprint con carico e capacità" },
    { en: "An agile board with three sprints; the panel says that Alice is over capacity in the second", it: "Agile board con tre sprint; il pannello segnala che nel secondo Alice supera la capacità" }),
  board("roadmap", "shop-roadmap", { en: "Roadmap", it: "Roadmap" }, { en: "Initiatives as bars to move by hand", it: "Iniziative come barre da spostare a mano" },
    { en: "A roadmap of six months: eight initiatives on three lanes, two milestones and the line of today", it: "Roadmap di sei mesi: otto iniziative su tre corsie, due milestone e la linea di oggi" }),
  board("schedule", "giftcards-schedule", { en: "Schedule", it: "Schedule" }, { en: "A Gantt that computes the critical path", it: "Un Gantt che calcola il percorso critico" },
    { en: "A Gantt chart with the baseline under each bar and the critical path outlined in red, ending two working days late", it: "Gantt con la baseline sotto ogni barra e il percorso critico in rosso, in ritardo di due giorni lavorativi" }),
  board("risk-board", "shop-risks", { en: "Risk board", it: "Risk board" }, { en: "Threats and opportunities on a matrix", it: "Minacce e opportunità su una matrice" },
    { en: "A risk board: a matrix for threats and one for opportunities, and the list of risks by score", it: "Risk board: una matrice per le minacce, una per le opportunità e l’elenco dei rischi per punteggio" }),
  board("status-report", "shop-status", { en: "Status report", it: "Status report" }, { en: "Health, reasons and decisions needed", it: "Salute, motivi e decisioni da prendere" },
    { en: "A status report: overall health amber with its reason, one decision needed, and a card for schedule, scope, budget and risks", it: "Status report: stato generale ambra con il motivo, una decisione da prendere e una scheda per tempi, ambito, budget e rischi" }),
];

export const artifactOf = (id: string): Artifact => {
  const found = ARTIFACTS.find((artifact) => artifact.id === id);
  if (!found) throw new Error(`No artifact is called "${id}"`);
  return found;
};

export const urlOf = (lang: Lang, page: string): string => `/artifacts/${lang === "it" ? "it/" : ""}${page}`;

const FILES = import.meta.glob<{ default: ImageMetadata }>("../assets/shots/**/*.webp", { eager: true });

/** The picture of an artifact: the whole page or the part a small screen shows, in one of the two modes. */
export function shotOf(artifact: Artifact, lang: Lang, mode: "light" | "dark", detail = false): ImageMetadata {
  const file = `../assets/shots/${artifact.perLanguage ? `${lang}/` : ""}${artifact.shot}${detail ? "-detail" : ""}-${mode}.webp`;
  const found = FILES[file];
  if (!found) throw new Error(`${file} is missing: run scripts/shots.mjs`);
  return found.default;
}
