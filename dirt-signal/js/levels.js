export const CHAPTERS = [
  {
    name: 'Dirt Trails',
    landscape: 'Red Mesa',
    palette: ['#f3c49a', '#96bfc0', '#cad7bb', '#835039'],
    seed: 73,
  },
  {
    name: 'Forest Ridge',
    landscape: 'North Range',
    palette: ['#dcc6a4', '#80abb9', '#b8c9b1', '#594b37'],
    seed: 191,
  },
];

// Distances and heights are metres. A gap removes both the riding surface and the visible track.
const courses = [
  [
    'first-light',
    'First Light',
    0,
    150,
    'Easy',
    'A rolling warm-up. Hop the first crest and try a barspin.',
    [
      [0, 0],
      [9, 0],
      [19, 1.6],
      [26, 0.2],
      [37, 3.4],
      [45, 0.5],
      [55, 1],
      [64, 3.6],
      [73, 0.2],
      [86, 2.8],
      [95, 0.6],
      [107, 3.9],
      [118, 0.4],
      [132, 0],
    ],
    [],
  ],
  [
    'pump-line',
    'Pump Line',
    0,
    320,
    'Flow',
    'Find a rhythm through the rollers, then carry speed over the wash.',
    [
      [0, 0],
      [8, 0],
      [18, 2.5],
      [24, 0.4],
      [31, 2.7],
      [39, 0.2],
      [48, 3.8],
      [58, 0.4],
      [68, 1.1],
      [75, 3.7],
      [80, 5.2],
      [87, 3.1],
      [96, 0.4],
      [107, 3.1],
      [117, 0.7],
      [130, 4.4],
      [139, 1.2],
      [150, 2.5],
      [161, 0],
    ],
    [[78, 81]],
  ],
  [
    'split-rock',
    'Split Rock',
    0,
    490,
    'Sport',
    'Two cuts split the red rock. Set your pitch before the far lip.',
    [
      [0, 0],
      [10, 0],
      [22, 3.1],
      [30, 0.2],
      [43, 1.2],
      [50, 4.3],
      [54, 5.6],
      [63, 3.1],
      [72, 0.8],
      [80, 3.7],
      [93, 0.2],
      [104, 1.1],
      [112, 5.1],
      [116, 6.4],
      [127, 3.7],
      [137, 1],
      [152, 4.6],
      [163, 0.5],
      [177, 3.6],
      [190, 0.5],
    ],
    [
      [52, 56],
      [114, 119],
    ],
  ],
  [
    'dust-devil',
    'Dust Devil',
    0,
    680,
    'Expert',
    'A steep quarry line with tight landings and three broken ledges.',
    [
      [0, 0],
      [11, 0],
      [24, 3.7],
      [33, 0.2],
      [43, 1.2],
      [50, 4.7],
      [55, 6.5],
      [67, 3],
      [77, -0.4],
      [90, 4.4],
      [99, 0.4],
      [108, 1.1],
      [116, 5.6],
      [121, 7.1],
      [132, 3.4],
      [144, -0.4],
      [155, 3.7],
      [165, 0.3],
      [175, 1.4],
      [183, 5.7],
      [189, 7.4],
      [200, 3.6],
      [215, 0.5],
    ],
    [
      [53, 57.4],
      [118, 123],
      [186, 191.3],
    ],
  ],
  [
    'mesa-crown',
    'Mesa Crown',
    0,
    900,
    'Pro',
    'Long takeoffs and deep ravines. Link two tricks in a single flight.',
    [
      [0, 0],
      [10, 0],
      [23, 3.3],
      [32, 0.2],
      [45, 1.2],
      [52, 5],
      [58, 7.6],
      [72, 3.1],
      [84, -1],
      [98, 4.9],
      [106, 0.4],
      [117, 1.4],
      [124, 5.5],
      [130, 8],
      [143, 3.2],
      [155, -0.6],
      [165, 3.9],
      [175, 0],
      [185, 1.2],
      [194, 6],
      [201, 8.6],
      [215, 2.9],
      [228, 0.2],
      [241, 3.5],
      [253, 0],
    ],
    [
      [55, 60.5],
      [127, 132.8],
      [197.5, 204],
    ],
  ],
  [
    'cedar-pass',
    'Cedar Pass',
    1,
    650,
    'Expert',
    'The treeline opens onto a fast ridge with two creek crossings.',
    [
      [0, 0],
      [12, 0],
      [24, 3.8],
      [37, 0.1],
      [48, 2],
      [56, 6],
      [61, 7.2],
      [74, 3.2],
      [87, 0.2],
      [101, 4.7],
      [113, 0.3],
      [127, 2],
      [136, 6.1],
      [143, 8],
      [156, 3.1],
      [171, 0.2],
      [187, 4.1],
      [202, 0.5],
    ],
    [
      [58.5, 63.6],
      [139.5, 145.5],
    ],
  ],
  [
    'timber-fall',
    'Timber Fall',
    1,
    840,
    'Pro',
    'Drop through cedar gullies and match the angle of the downslope.',
    [
      [0, 0],
      [10, 0],
      [24, 2.9],
      [35, -1],
      [45, 0],
      [55, 5.5],
      [62, 7.4],
      [76, 2],
      [89, -1.6],
      [101, 4.8],
      [113, -0.3],
      [126, 1],
      [135, 6],
      [142, 8.6],
      [157, 2],
      [173, -0.8],
      [186, 3.3],
      [198, 0],
      [213, 4.8],
      [229, 0.5],
    ],
    [
      [59, 65],
      [139, 145.4],
    ],
  ],
  [
    'north-face',
    'North Face',
    1,
    1100,
    'Elite',
    'Three exposed gaps lead to the last ridge. Save your longest combo for the summit.',
    [
      [0, 0],
      [10, 0],
      [23, 3.9],
      [34, 0.5],
      [46, 1.6],
      [55, 6.5],
      [62, 8.9],
      [77, 3.3],
      [90, -1],
      [103, 4.9],
      [114, 0],
      [124, 1],
      [133, 6.1],
      [140, 9],
      [155, 3.2],
      [168, -1.5],
      [181, 4],
      [192, -0.1],
      [204, 1.1],
      [214, 6.7],
      [222, 9.7],
      [239, 2.8],
      [251, -0.5],
      [264, 3.8],
      [277, 0],
    ],
    [
      [59, 65.3],
      [137.2, 144],
      [218.5, 225.5],
    ],
  ],
];

function tangents(points) {
  const secants = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  return points.map((_, i) => {
    if (i === 0 || i === points.length - 1) return 0;
    const a = secants[i - 1],
      b = secants[i];
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
}
export const LEVELS = courses.map(([id, name, chapter, target, grade, tip, points, gaps], index) => ({
  id,
  name,
  chapter,
  target,
  grade,
  tip,
  points,
  gaps,
  index,
  tangents: tangents(points),
  length: points.at(-1)[0],
  number: courses.slice(0, index + 1).filter((row) => row[2] === chapter).length,
}));
export const byId = (id) => LEVELS.find((level) => level.id === id);
export const chapterLevels = (chapter) => LEVELS.filter((level) => level.chapter === chapter);
export const chapterOpen = (chapter, cleared) =>
  chapter === 0 || chapterLevels(0).every((level) => cleared.includes(level.id));
export const inGap = (level, x) => level.gaps.some(([a, b]) => x > a && x < b);

export function height(level, x) {
  const p = level.points;
  if (x <= 0) return p[0][1];
  if (x >= level.length) return p.at(-1)[1];
  let lo = 0,
    hi = p.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (p[mid][0] <= x) lo = mid;
    else hi = mid;
  }
  const dx = p[hi][0] - p[lo][0],
    t = (x - p[lo][0]) / dx;
  const t2 = t * t,
    t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * p[lo][1] +
    (t3 - 2 * t2 + t) * dx * level.tangents[lo] +
    (3 * t2 - 2 * t3) * p[hi][1] +
    (t3 - t2) * dx * level.tangents[hi]
  );
}
export const slope = (level, x) => (height(level, x + 0.06) - height(level, x - 0.06)) / 0.12;
export function spans(level) {
  const segments = [];
  let start = -16;
  for (const [a, b] of level.gaps) {
    segments.push([start, a]);
    start = b;
  }
  segments.push([start, level.length + 16]);
  return segments;
}
export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
