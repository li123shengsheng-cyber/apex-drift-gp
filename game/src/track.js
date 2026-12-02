// The circuit: a closed Catmull-Rom loop through hand-placed control points, sampled densely.
// The shape is deliberate — a fast top straight, a hairpin at the left, a sweeping S on the right
// and a dip at the bottom — so one screenshot is enough to recognise Apex Drift GP's track.
import { ROAD_WIDTH } from './config.js';

const CONTROL = [
  [300, 505], [165, 430], [150, 265], [235, 140], [415, 105], [565, 165],
  [705, 110], [845, 205], [825, 385], [665, 465], [530, 385], [405, 470],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export class Track {
  constructor() {
    this.points = []; // {x, y, tx, ty, curve} sampled centreline, closed loop
    const per = 26;
    for (let i = 0; i < CONTROL.length; i++) {
      const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
      const p1 = CONTROL[i];
      const p2 = CONTROL[(i + 1) % CONTROL.length];
      const p3 = CONTROL[(i + 2) % CONTROL.length];
      for (let j = 0; j < per; j++) {
        const [x, y] = catmullRom(p0, p1, p2, p3, j / per);
        this.points.push({ x, y, tx: 0, ty: 0, curve: 0 });
      }
    }
    const n = this.points.length;
    this.lengths = new Array(n);
    this.totalLength = 0;
    for (let i = 0; i < n; i++) {
      const a = this.points[i], b = this.points[(i + 1) % n];
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      a.tx = dx / len; a.ty = dy / len;
      this.lengths[i] = len; this.totalLength += len;
    }
    // Curvature estimate per sample (angle change), smoothed — AI slows for corners with it.
    for (let i = 0; i < n; i++) {
      const a = this.points[(i - 2 + n) % n], b = this.points[(i + 2) % n];
      const cross = a.tx * b.ty - a.ty * b.tx;
      const dot = a.tx * b.tx + a.ty * b.ty;
      this.points[i].curve = Math.atan2(cross, dot);
    }
    this.halfRoad = ROAD_WIDTH / 2;
  }
  pointAt(index) { return this.points[((index % this.points.length) + this.points.length) % this.points.length]; }
  /** Nearest centreline sample to (x,y); searches near a hint index first for speed. */
  nearest(x, y, hint) {
    const n = this.points.length;
    let best = -1, bestD = Infinity;
    const scan = (from, to) => {
      for (let i = from; i < to; i++) {
        const p = this.points[((i % n) + n) % n];
        const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d < bestD) { bestD = d; best = ((i % n) + n) % n; }
      }
    };
    if (hint !== undefined) { scan(hint - 30, hint + 31); if (bestD < 130 * 130) return { index: best, dist: Math.sqrt(bestD) }; }
    scan(0, n);
    return { index: best, dist: Math.sqrt(bestD) };
  }
  /** Signed lateral offset of (x,y) from the centreline at sample index (+ = right of travel). */
  lateral(x, y, index) {
    const p = this.pointAt(index);
    return (x - p.x) * -p.ty + (y - p.y) * p.tx;
  }
  onRoad(x, y, index) {
    const p = this.pointAt(index);
    return Math.abs(this.lateral(x, y, index)) <= this.halfRoad && Math.hypot(x - p.x, y - p.y) < this.halfRoad + 26;
  }
}
