// What moves on the home, and what the reader does there. Without scripts the page shows each scene finished.
import { all, one } from "@mrbogomips/components/line/dom";
import { animate, travel } from "@mrbogomips/components/line/travel";
import { blend, lineOf, nameAt, NOTATIONS, type Notation, type Pose, TALL, WIDE } from "./scene";

const MORPH_MS = 1100;
const TRAVEL_MS = 2800;
const REST_MS = 6200;
const RACE_MS = 5200;
const DAY_MS = 86_400_000;

const isShown = (element: Element): boolean => element.getBoundingClientRect().width > 0;
const press = (buttons: readonly HTMLElement[], isOn: (button: HTMLElement) => boolean): void => buttons.forEach((button) => button.setAttribute("aria-pressed", String(isOn(button))));

/** Calls `seen` when at least `share` of the element comes into view, and `gone` when it leaves. */
function watch(element: Element, share: number, seen: () => void, gone?: () => void): void {
  new IntersectionObserver((entries) => entries.forEach((entry) => (entry.isIntersecting ? seen() : gone?.())), { threshold: share }).observe(element);
}

/* ---------- the opening: one drawing in five notations ---------- */
function initScene(): void {
  const host = one("[data-scene]");
  if (!host) return;
  const buttons = all("[data-notation]", host);
  const drawings = all<SVGSVGElement>("[data-stage]", host).map((svg) => {
    const stage = svg.dataset.stage === "wide" ? WIDE : TALL;
    return { svg, stage, now: stage.poses.erd as Pose, stop: () => {} };
  });
  type Drawing = (typeof drawings)[number];
  let current: Notation = "erd";
  let timer = 0;

  const draw = ({ svg, stage }: Drawing, pose: Pose, names: readonly (readonly [number, number])[]): void => {
    one<SVGPathElement>("[data-line]", svg)!.setAttribute("d", lineOf(pose.line, stage.radius));
    all<SVGGElement>("[data-box]", svg).forEach((group, i) => {
      const [x, y, width, height] = pose.boxes[i]!;
      for (const [name, value] of Object.entries({ x, y, width, height })) group.firstElementChild!.setAttribute(name, value.toFixed(1));
      const label = group.lastElementChild!;
      label.setAttribute("x", names[i]![0].toFixed(1));
      label.setAttribute("y", names[i]![1].toFixed(1));
    });
  };

  /** The dot runs from where the line enters the drawing to where it leaves. */
  const run = (drawing: Drawing): void => {
    const line = one<SVGPathElement>("[data-line]", drawing.svg)!;
    const total = line.getTotalLength();
    const first = drawing.now.line[0]![0];
    const last = drawing.now.line[drawing.now.line.length - 1]![0];
    travel(one("[data-dot]", drawing.svg)!, line, -first - 40, total - (last - drawing.stage.width) + 40, TRAVEL_MS);
  };

  const show = (notation: Notation): void => {
    current = notation;
    press(buttons, (button) => button.dataset.notation === notation);
    for (const drawing of drawings) {
      const { svg, stage } = drawing;
      drawing.stop();
      const [from, to] = [drawing.now, stage.poses[notation]];
      const [fromNames, toNames] = [from.boxes.map(nameAt), to.boxes.map(nameAt)];
      all("[data-around]", svg).forEach((group) => group.classList.toggle("is-on", group.dataset.around === notation));
      one("[data-dot]", svg)!.classList.add("is-away");
      const step = (share: number): void => {
        drawing.now = blend(from, to, share);
        draw(drawing, drawing.now, fromNames.map(([x, y], i) => [x + (toNames[i]![0] - x) * share, y + (toNames[i]![1] - y) * share]));
      };
      if (!isShown(svg)) {
        step(1);
        continue;
      }
      drawing.stop = animate(MORPH_MS, step, () => {
        one("[data-dot]", svg)!.classList.remove("is-away");
        run(drawing);
      });
    }
  };

  const pause = (): void => window.clearInterval(timer);
  const turn = (): void => {
    pause();
    timer = window.setInterval(() => show(NOTATIONS[(NOTATIONS.indexOf(current) + 1) % NOTATIONS.length]!), REST_MS);
  };
  let chosen = false;
  buttons.forEach((button) => button.addEventListener("click", () => {
    chosen = true;
    pause();
    show(button.dataset.notation as Notation);
  }));
  watch(one(".open__stage", host)!, 0.3, () => {
    if (chosen) return;
    drawings.filter(({ svg }) => isShown(svg)).forEach(run);
    turn();
  }, pause);
}

/* ---------- a change: the lines of data and their part of the drawing ---------- */
function initChange(): void {
  const host = one("[data-change]");
  if (!host) return;
  const asks = all("[data-ask]", host);
  const parts = all("[data-of]", host);
  const set = (id: string, isOn: boolean): void => parts.filter((part) => part.dataset.of === id).forEach((part) => part.classList.toggle("is-on", isOn));
  asks.forEach((button) => {
    set(button.dataset.ask!, false);
    button.addEventListener("click", () => {
      const isOn = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(isOn));
      set(button.dataset.ask!, isOn);
    });
  });
}

/* ---------- the race: every dot leaves together and moves at its own time ---------- */
function initRace(): void {
  const host = one("[data-race]");
  if (!host) return;
  const lanes = all("[data-lane]", host);
  const longest = Math.max(...lanes.map((lane) => Number(lane.dataset.lane)));
  let stop = (): void => {};
  const run = (): void => {
    stop();
    const began = performance.now();
    let frame = 0;
    const step = (now: number): void => {
      const share = Math.min(1, (now - began) / RACE_MS);
      lanes.forEach((lane) => lane.style.setProperty("--done", String(Math.min(1, (share * longest) / Number(lane.dataset.lane)))));
      if (share < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    stop = () => cancelAnimationFrame(frame);
  };
  let hasRun = false;
  watch(one(".race__list", host)!, 0.35, () => {
    if (!hasRun) run();
    hasRun = true;
  });
  one("[data-again]", host)!.addEventListener("click", run);
}

/* ---------- the wall: its own light ---------- */
function initWall(): void {
  const host = one("[data-wall]");
  if (!host) return;
  const buttons = all("[data-light]", host);
  const page = (): string => document.documentElement.dataset.theme ?? "dark";
  const mark = (): void => press(buttons, (button) => button.dataset.light === (host.dataset.shown ?? page()));
  buttons.forEach((button) => button.addEventListener("click", () => {
    host.dataset.shown = button.dataset.light;
    mark();
  }));
  new MutationObserver(() => {
    delete host.dataset.shown;
    mark();
  }).observe(document.documentElement, { attributeFilter: ["data-theme"] });
  mark();
}

/* ---------- the correction: a bar to move, week by week ---------- */
function initCorrect(): void {
  const host = one("[data-correct]");
  if (!host) return;
  const bar = one("[data-bar]", host)!;
  const row = bar.parentElement!;
  const edit = one("[data-edit]", host)!;
  const idle = one("[data-edit-idle]", host)!;
  const showEdit = (isEdited: boolean): void => {
    edit.hidden = !isEdited;
    idle.hidden = isEdited;
  };
  // The row shows the 122 days from 1 March to 30 June 2027; the bar lasts nine weeks and moves by whole weeks.
  const [SHOWN, LASTS, FIRST] = [122, 63, 2];
  const zero = Date.UTC(2027, 2, 1);
  const MOST = Math.floor((SHOWN - LASTS) / 7);
  const day = (days: number): string => new Date(zero + days * DAY_MS).toISOString().slice(0, 10);
  let week = FIRST;
  let told = FIRST;

  const place = (at: number): void => {
    week = Math.max(0, Math.min(MOST, at));
    bar.style.setProperty("--at", String((week * 7) / SHOWN));
  };
  const tell = (): void => {
    if (told === week) return;
    told = week;
    const dot = one("[data-fix-dot]", host)!;
    edit.classList.remove("is-new");
    showEdit(week !== FIRST);
    if (week !== FIRST) edit.firstElementChild!.textContent = `{ "edits": { "item:R-05": {\n  "start": "${day(week * 7)}",\n  "end": "${day(week * 7 + LASTS - 1)}"\n} } }`;
    requestAnimationFrame(() => edit.classList.add("is-new"));
    animate(700, (share) => dot.setAttribute("cx", String(24 + share * 130)), () => dot.setAttribute("cx", "24"));
  };

  showEdit(false);
  bar.addEventListener("pointerdown", (down) => {
    const start = week;
    bar.setPointerCapture(down.pointerId);
    bar.classList.add("is-held");
    const move = (event: PointerEvent): void => place(start + Math.round(((event.clientX - down.clientX) / row.clientWidth) * SHOWN / 7));
    const end = (): void => {
      bar.removeEventListener("pointermove", move);
      bar.classList.remove("is-held");
      tell();
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("lostpointercapture", end, { once: true });
  });
  bar.addEventListener("keydown", (event) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    place(week + by);
    tell();
  });
}

export function initHome(): void {
  initScene();
  initChange();
  initRace();
  initWall();
  initCorrect();
}
