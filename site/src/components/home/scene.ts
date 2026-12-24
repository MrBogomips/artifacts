// The opening: four things and the line that joins them, always in the same order, drawn in five notations. The page moves from
// one to the next; the server draws the first. Everything here is geometry, shared by both.
export type Box = readonly [x: number, y: number, width: number, height: number];
export type Spot = readonly [x: number, y: number];
export const NOTATIONS = ["erd", "sequence", "board", "roadmap", "risks"] as const;
export type Notation = (typeof NOTATIONS)[number];

export interface Pose {
  readonly boxes: readonly Box[];
  /** Eight points in every pose, so that one line can become another. */
  readonly line: readonly Spot[];
}
export interface Stage {
  readonly width: number;
  readonly height: number;
  readonly weight: number;
  readonly radius: number;
  readonly poses: Readonly<Record<Notation, Pose>>;
}

const FAR = 3000;
const middle = ([, y, , height]: Box): number => y + height / 2;

/** The line enters, passes through each box at its middle and changes height in the gaps between them. */
function through(boxes: readonly Box[], gaps: readonly number[]): Spot[] {
  const line: Spot[] = [[-FAR, middle(boxes[0]!)]];
  gaps.forEach((x, i) => line.push([x, middle(boxes[i]!)], [x, middle(boxes[i + 1]!)]));
  return [...line, [FAR * 2, middle(boxes[3]!)]];
}
const pose = (boxes: readonly Box[], gaps: readonly number[]): Pose => ({ boxes, line: through(boxes, gaps) });

export const WIDE: Stage = {
  width: 1320, height: 400, weight: 9, radius: 26,
  poses: {
    erd: pose([[40, 110, 220, 168], [380, 24, 220, 168], [720, 200, 220, 168], [1060, 110, 220, 168]], [320, 660, 1000]),
    sequence: {
      boxes: [[50, 14, 200, 56], [390, 14, 200, 56], [730, 14, 200, 56], [1070, 14, 200, 56]],
      line: [[-FAR, 130], [490, 130], [490, 210], [830, 210], [830, 290], [1170, 290], [1170, 362], [FAR * 2, 362]],
    },
    board: pose([[34, 90, 268, 72], [370, 250, 268, 72], [706, 90, 268, 72], [1042, 170, 268, 72]], [336, 672, 1008]),
    roadmap: pose([[40, 52, 330, 50], [430, 138, 280, 50], [770, 224, 200, 50], [1030, 310, 250, 50]], [400, 740, 1000]),
    risks: pose([[300, 243, 130, 44], [450, 171, 130, 44], [750, 27, 130, 44], [900, 99, 130, 44]], [440, 665, 890]),
  },
};

export const TALL: Stage = {
  width: 360, height: 392, weight: 7, radius: 18,
  poses: {
    erd: {
      boxes: [[6, 20, 142, 118], [212, 20, 142, 118], [212, 206, 142, 118], [6, 206, 142, 118]],
      line: [[-FAR, 79], [180, 79], [283, 79], [283, 172], [283, 265], [77, 265], [77, 366], [FAR, 366]],
    },
    sequence: {
      boxes: [[2, 12, 84, 42], [92, 12, 84, 42], [182, 12, 84, 42], [272, 12, 84, 42]],
      line: [[-FAR, 104], [134, 104], [134, 184], [224, 184], [224, 264], [314, 264], [314, 344], [FAR, 344]],
    },
    board: {
      boxes: [[14, 58, 148, 54], [14, 212, 148, 54], [198, 130, 148, 54], [198, 284, 148, 54]],
      line: [[-FAR, 85], [88, 85], [88, 239], [180, 239], [180, 157], [272, 157], [272, 311], [FAR, 311]],
    },
    roadmap: pose([[4, 44, 112, 44], [84, 128, 112, 44], [164, 212, 112, 44], [244, 296, 112, 44]], [100, 180, 260]),
    risks: pose([[14, 251, 80, 34], [98, 175, 80, 34], [182, 23, 80, 34], [266, 99, 80, 34]], [96, 180, 264]),
  },
};

/** Where the line leaves a table and enters the next, and the way it goes: one row there, many here. */
type Join = readonly [out: Spot, into: Spot, way: Spot];
const WIDE_JOINS: readonly Join[] = [[[260, 194], [380, 108], [1, 0]], [[600, 108], [720, 284], [1, 0]], [[940, 284], [1060, 194], [1, 0]]];
const TALL_JOINS: readonly Join[] = [[[148, 79], [212, 79], [1, 0]], [[283, 138], [283, 206], [0, 1]], [[212, 265], [148, 265], [-1, 0]]];
const crow = ([[ox, oy], [ix, iy], [dx, dy]]: Join): string => {
  const bar = (far: number): string => `M${ox + dx * far - dy * 11} ${oy + dy * far - dx * 11} l${dy * 22} ${dx * 22}`;
  const toe = (side: number): string => `M${ix - dx * 22} ${iy - dy * 22} L${ix + dy * 12 * side} ${iy + dx * 12 * side}`;
  return `<path class="crow" d="${bar(12)} ${bar(20)} ${toe(1)} ${toe(-1)}"/>`;
};

const round = (n: number): number => Math.round(n * 10) / 10;
const between = (a: number, b: number, share: number): number => a + (b - a) * share;

/** The pose `share` of the way from one to another. */
export const blend = (from: Pose, to: Pose, share: number): Pose => ({
  boxes: from.boxes.map((box, i) => box.map((n, j) => between(n, to.boxes[i]![j]!, share)) as unknown as Box),
  line: from.line.map(([x, y], i) => [between(x, to.line[i]![0], share), between(y, to.line[i]![1], share)]),
});

/** Where the name of a box stands: in its head when it is a table, in its middle otherwise. */
export const nameAt = ([x, y, width, height]: Box): Spot => [x + width / 2, height > 100 ? y + (height > 130 ? 34 : 26) : y + height / 2 + 6];

/** The line as path data, its corners rounded, whatever the angle while it is on the move. */
export function lineOf(points: readonly Spot[], radius: number): string {
  let d = `M${round(points[0]![0])} ${round(points[0]![1])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i]!;
    const near = ([px, py]: Spot): Spot => {
      const length = Math.hypot(px - x, py - y) || 1;
      const cut = Math.min(radius, length / 2) / length;
      return [round(x + (px - x) * cut), round(y + (py - y) * cut)];
    };
    const [a, b] = [near(points[i - 1]!), near(points[i + 1]!)];
    d += ` L${a[0]} ${a[1]} Q${round(x)} ${round(y)} ${b[0]} ${b[1]}`;
  }
  const [x, y] = points[points.length - 1]!;
  return `${d} L${round(x)} ${round(y)}`;
}

/** What a notation adds around the four things, as SVG text. */
export function around(stage: Stage, notation: Notation, words: Readonly<Record<string, string>>): string {
  const { width, height, poses } = stage;
  const wide = width > 600;
  const { boxes } = poses[notation];
  const hair = (d: string, cls = ""): string => `<path class="hair ${cls}" d="${d}"/>`;
  const word = (x: number, y: number, text: string, anchor = "start"): string => `<text class="fig__t" x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`;
  switch (notation) {
    case "erd":
      return boxes.map(([x, y, w, h], i) => {
        const head = y + (wide ? 52 : 40);
        const rows = [0, 1, 2].map((n) => {
          const at = head + (h - (head - y)) * ((n + 0.5) / 3);
          return `<path class="row${n === 0 ? " row--key" : ""}" d="M${x + 16} ${at} h${wide ? 26 : 16}"/><path class="row" d="M${x + (wide ? 56 : 42)} ${at} h${(w - (wide ? 84 : 62)) * [0.8, 1, 0.6][(n + i) % 3]!}"/>`;
        }).join("");
        return hair(`M${x} ${head} h${w}`, "hair--box") + rows;
      }).join("") + (wide ? WIDE_JOINS : TALL_JOINS).map(crow).join("");
    case "sequence":
      return boxes.map(([x, y, w, h]) => `<path class="life" d="M${x + w / 2} ${y + h} V${height}"/>`).join("");
    case "board": {
      const columns = wide ? 4 : 2;
      const step = wide ? 336 : 184;
      const w = wide ? 292 : 172;
      return Array.from({ length: columns }, (_, i) => {
        const x = (wide ? 22 : 2) + i * step;
        const load = [0.9, 0.7, 0.8, 0.4][i]!;
        return `<rect class="cell" x="${x}" y="2" width="${w}" height="${height - 4}"/>${word(x + 14, wide ? 34 : 28, `${words.sprint} ${i + 1}`)}<path class="row" d="M${x + 14} ${wide ? 54 : 42} h${w - 28}"/><path class="row row--key" d="M${x + 14} ${wide ? 54 : 42} h${(w - 28) * load}"/>`;
      }).join("");
    }
    case "roadmap": {
      const months = wide ? 6 : 4;
      const step = width / months;
      return Array.from({ length: months }, (_, i) => hair(`M${step * i} 0 V${height}`) + word(step * i + 8, wide ? 24 : 18, words.months!.split(" ")[i]!)).join("");
    }
    case "risks": {
      const [columns, rows] = wide ? [5, 5] : [4, 4];
      const [x0, y0, w, h] = wide ? [290, 13, 150, 72] : [12, 2, 84, 76];
      let cells = "";
      for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
        const score = (rows - row) * (column + 1) / (rows * columns);
        cells += `<rect class="cell${score >= 0.6 ? " cell--high" : score >= 0.3 ? " cell--mid" : ""}" x="${x0! + column * w!}" y="${y0! + row * h!}" width="${w! - 4}" height="${h! - 4}"/>`;
      }
      return cells + (wide
        ? word(276, 34, words.probability!, "end") + word(1052, 368, words.impact!)
        : word(12, 330, words.probability!) + word(344, 330, words.impact!, "end"));
    }
  }
}
