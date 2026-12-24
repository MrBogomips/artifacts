// The documentation of the artifacts plugin on the MrBogomips site harness. The URL, base path, languages, colour and texts
// come from the site's entry ("artifacts") in the governed-site registry of @mrbogomips/seo.
import { defineSiteConfig } from "@mrbogomips/theme";

const page = (label, it, slug) => ({ label, translations: { it }, slug });
const group = (label, it, items) => ({ label, translations: { it }, items });

export default defineSiteConfig("artifacts", {
  valueProposition: {
    en: "diagrams and plans that match, every time",
    it: "diagrammi e piani coerenti, ogni volta",
  },
  zoomImages: true,
  starlight: {
    title: "artifacts",
    sidebar: [
      page("Overview", "Panoramica", ""),
      group("Get started", "Per iniziare", [
        page("Install", "Installazione", "install"),
        page("The first artifact", "Il primo artifact", "first-artifact"),
      ]),
      group("Diagrams", "Diagrammi", [
        page("ERD", "ERD", "erd"),
        page("UML: structure", "UML: struttura", "uml-structure"),
        page("UML: behaviour", "UML: comportamento", "uml-behaviour"),
      ]),
      group("Plans and reports", "Piani e report", [
        page("Agile board", "Agile board", "agile-board"),
        page("Roadmap", "Roadmap", "roadmap"),
        page("Schedule", "Schedule", "schedule"),
        page("Risk board", "Risk board", "risk-board"),
        page("Status report", "Status report", "status-report"),
      ]),
      group("Using the pages", "Usare le pagine", [
        page("Reading a page", "Leggere una pagina", "reading"),
        page("Review and correct", "Rivedere e correggere", "review"),
        page("Themes", "Temi", "themes"),
      ]),
      group("Reference", "Riferimento", [
        page("Models and command line", "Modelli e riga di comando", "models"),
        page("Measurements", "Misure", "measurements"),
      ]),
    ],
  },
});
